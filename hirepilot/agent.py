"""Single-user direct job watcher. Python 3.11+. No Gmail inbox access."""
import os,json,time,re,sqlite3,hashlib,html,sys,secrets
from pathlib import Path
from datetime import datetime, timezone
from urllib.request import urlopen, Request
from urllib.parse import urlencode,urlsplit,quote
from concurrent.futures import ThreadPoolExecutor,as_completed
os.chdir(Path(__file__).resolve().parent)
from ats import keywords, write_resume
config=json.loads((Path('settings.json') if Path('settings.json').exists() else Path('settings.example.json')).read_text(encoding='utf8'))
cv=(Path('resume.txt') if Path('resume.txt').exists() else Path('resume.example.txt')).read_text(encoding='utf8')
def iso(t): return datetime.fromtimestamp(t,timezone.utc).isoformat(timespec='seconds')
def stamp(t):
    if not t:return None
    dt=datetime.fromisoformat(t.replace('Z','+00:00'))
    return dt.timestamp() if dt.tzinfo else None
def request(url,data=None):
    req=Request(url,None if data is None else json.dumps(data).encode(),{'Content-Type':'application/json','User-Agent':'HirePilot/0.1'})
    with urlopen(req,timeout=12) as f:return json.load(f)
def feed(source):
    kind,b=source.split(':',1)
    if not re.fullmatch('[a-zA-Z0-9_-]+',b):raise ValueError()
    if kind=='ashby':
        for r in request('https://api.ashbyhq.com/posting-api/job-board/'+b)['jobs']:
            if r.get('isListed',True):
                yield b,r['title'],r['location'],r['descriptionPlain'],r['jobUrl'],r.get('publishedAt')
    elif kind=='greenhouse':
        for r in request('https://boards-api.greenhouse.io/v1/boards/'+b+'/jobs?content=true')['jobs']:
            yield b,r['title'],r['location']['name'],re.sub('<[^>]+>',' ',html.unescape(r['content'])),r['absolute_url'],r.get('first_published')
    elif kind=='lever':
        for r in request('https://api.lever.co/v0/postings/'+b+'?mode=json'):
            yield b,r['text'],r['categories'].get('location',''),r.get('descriptionPlain','')+' '+' '.join(re.sub('<[^>]+>',' ',x['content']) for x in r.get('lists',[])),r['hostedUrl'],None
    elif kind=='adzuna':
        args=dict(app_id=os.environ['ADZUNA_APP_ID'],app_key=os.environ['ADZUNA_APP_KEY'],what='azure data engineer',sort_by='date',max_days_old=1,results_per_page=50)
        for r in request('https://api.adzuna.com/v1/api/jobs/'+b+'/search/1?'+urlencode(args))['results']:
            yield r['company']['display_name'],r['title'],r['location']['display_name'],r['description'],r['redirect_url'],r.get('created')
    else:raise ValueError()
def load(s):return list(feed(s))
def normalize(q):return ' '.join(q.casefold().strip(' ?').split())
def answer(question):
    return {normalize(k):v for k,v in config['answers'].items()}.get(normalize(question))
def status(t,now):
    if t is None or t>now:return 'TIME_UNKNOWN'
    if now-t>86400:return 'EXPIRED'
    return 'FAST' if now-t<=600 else 'BACKLOG'
def db(path):
    d=sqlite3.connect(path)
    d.executescript("""create table if not exists jobs(id text primary key,source,company,title,location,url,posted,seen,state,skills,notified default 0);
    create table if not exists grants(source text primary key,nonce,decision);
    create table if not exists kv(k text primary key,v);""")
    return d
def job_key(company,url):
    from urllib.parse import parse_qs
    u=urlsplit(url)
    identifier=parse_qs(u.query).get('gh_jid',[None])[0]
    if not identifier:
        match=re.search(r'/(\d{5,}|[a-f0-9-]{36})/?$',u.path,re.I)
        identifier=match[1] if match else url.split('#')[0]
    return hashlib.sha256((company.casefold()+'|'+identifier).encode()).hexdigest()[:20]

def senior(title,jd):
    return bool(re.search(r'\b(senior|sr|lead|manager|principal|staff|architect)\b',title,re.I)) or any(
        int(m[1])>2 for m in re.finditer(r'\b(\d+)\s*\+?\s*(?:(?:-|–|to)\s*\d+\s*)?(?:years?|yrs?)\b',jd,re.I))

def record(d,s,row,now):
    company,title,loc,jd,url,date=row
    if not re.search(r'\bdata\s+engineer(?:s|ing)?\b|\bengineer\b.{0,12}\bdata\b',title,re.I):return
    if urlsplit(url).scheme!='https':return
    key=job_key(company,url)
    old=d.execute('select id from jobs where company=? and url=?',(company,url)).fetchone()
    if old:key=old[0]
    try:t=stamp(date)
    except (ValueError,TypeError):t=None
    state=status(t,now)
    skills=keywords(jd+' '+title)
    common=skills&keywords(cv)
    if state in ('FAST','BACKLOG'):
        if s.startswith('adzuna:'):state='CHECK_ORIGINAL_POST'
        elif not re.search(r'\b(india|hyderabad|bengaluru|bangalore|pune|chennai|gurugram|noida|mumbai|delhi|kolkata|gurgaon|kochi|ahmedabad)\b',loc,re.I):state='LOCATION_REVIEW'
        elif senior(title,jd):state='EXPERIENCE_REVIEW'
        elif not skills&{'azure','azure data factory','azure data lake storage','synapse analytics'} or len(common)<3 or len(common)<.7*len(skills):state='LOW_MATCH'
    prev=d.execute('select state,notified from jobs where id=?',(key,)).fetchone()
    d.execute('insert into jobs values(?,?,?,?,?,?,?,?,?,?,0) on conflict(id) do update set state=excluded.state,posted=excluded.posted,skills=excluded.skills',(key,s,company,title,loc,url,t,now,state,', '.join(sorted(common))))
    if state in ('FAST','BACKLOG') and (not prev or not Path('drafts',key+'.docx').exists()):
        Path('drafts').mkdir(exist_ok=True)
        write_resume(cv,jd+' '+title,Path('drafts',key))
    return key
def bot(method,**params):
    data=request('https://api.telegram.org/bot'+os.environ['HP_BOT_TOKEN']+'/'+method,params)
    if not data['ok']:raise RuntimeError()
    return data['result']
def permits(d,sources):
    chat=os.getenv('HP_CHAT_ID','')
    if not (chat.isdigit() and os.getenv('HP_BOT_TOKEN')):
        if chat or os.getenv('HP_BOT_TOKEN') or d.execute('select count(*) from grants').fetchone()[0]:
            raise RuntimeError('Mobile connection missing')
        return sources
    offset=d.execute("select v from kv where k='offset'").fetchone()
    for event in bot('getUpdates',offset=offset[0] if offset else 0,timeout=0,allowed_updates=['callback_query']):
        cb=event.get('callback_query',{})
        if str(cb.get('from',{}).get('id'))==chat==str(cb.get('message',{}).get('chat',{}).get('id')):
            op,_,nonce=cb.get('data','').partition(':')
            if op in ('allow','deny'):
                d.execute("update grants set decision=? where nonce=? and decision='pending'",(op,nonce))
        d.execute("insert or replace into kv values('offset',?)",(event['update_id']+1,))
        d.commit()
    approved=[]
    for s in sources:
        row=d.execute('select decision from grants where source=?',(s,)).fetchone()
        if not row:
            n=secrets.token_hex(12)
            bot('sendMessage',chat_id=chat,text='Allow recurring job search via '+s+'? Read listings only.',reply_markup={'inline_keyboard':[[{'text':op.title(),'callback_data':op+':'+n} for op in ('allow','deny')]]})
            d.execute("insert into grants values(?,?,'pending')",(s,n));d.commit()
        elif row[0]=='allow':approved.append(s)
    return approved
def scan(d):
    sources=[s for s in config['boards'] if not s.startswith('adzuna:') or all(os.getenv(k) for k in ('ADZUNA_APP_ID','ADZUNA_APP_KEY'))]
    sources=permits(d,sources)
    counts=dict.fromkeys(sources)
    with ThreadPoolExecutor(6) as pool:
        runs={pool.submit(load,s):s for s in sources}
        for f in as_completed(runs):
            s=runs[f]
            try:
                rows=f.result()
                for row in rows:record(d,s,row,time.time())
                d.commit();counts[s]=len(rows);print(s,len(rows),'listings')
            except Exception as ex:print(s,type(ex).__name__)
    now=time.time()
    d.execute("update jobs set state='EXPIRED' where posted<?",(now-86400,))
    d.execute("update jobs set state='BACKLOG' where state='FAST' and posted<?",(now-600,))
    d.commit()
    report(d,counts,now)
    for key,title,co,url,t,state in d.execute("select id,title,company,url,posted,state from jobs where state in ('FAST','BACKLOG') and notified=0 order by state desc,posted asc").fetchall():
        msg=f'{state} | {title} at {co}\nPublished {iso(t)}\nDraft ready. Not submitted.\n{url}'
        print(msg)
        if os.getenv('HP_CHAT_ID','').isdigit() and os.getenv('HP_BOT_TOKEN'):
            try:bot('sendMessage',chat_id=os.environ['HP_CHAT_ID'],text=msg)
            except Exception:
                print('Alert pending. Retry on next scan.')
                continue
            d.execute('update jobs set notified=1 where id=?',(key,));d.commit()
    print(iso(now), 'Tracked titles by status:',dict(d.execute('select state,count(*) from jobs group by state')))
    if '--open' in sys.argv:
        import webbrowser
        webbrowser.open(Path('dashboard.html').resolve().as_uri())
        sys.argv.remove('--open')
def report(d,counts=None,now=None,snapshot=False):
    cur=d.execute("select * from jobs order by posted desc")
    jobs=[dict(zip([x[0] for x in cur.description],r)) for r in cur]
    for j in jobs:
        j['draft']=Path('drafts',j['id']+'.docx').exists()
    data=dict(jobs=jobs,sources=counts or {},at=now or time.time(),snapshot=snapshot)
    page=Path(__file__).with_name('panel.html').read_text(encoding='utf8')
    payload=json.dumps(data,ensure_ascii=True).replace('<',r'\u003c')
    Path('dashboard.html').write_text(page.replace('__DATA__',payload),encoding='utf8')
if __name__=='__main__':
    if not all(Path(f).exists() for f in ('settings.json','resume.txt')):
        sys.exit('Create settings.json and resume.txt using the examples. See README.md.')
    if sys.argv[1:2]==['draft']:
        write_resume(cv,Path(sys.argv[2]).read_text(encoding='utf8'),Path('targeted'))
        sys.exit('Saved targeted.docx and targeted.txt')
    d=db('personal.sqlite')
    if sys.argv[1:2]==['remember']:
        q=input('Question (no sensitive secrets): ').strip()
        v=input('Verified answer: ').strip()
        if q and v:
            config['answers'][normalize(q)]=v
            Path('settings.json').write_text(json.dumps(config,indent=2),encoding='utf8')
    elif sys.argv[1:2]==['forget']:
        d.execute('delete from grants where source=?',(sys.argv[2],));d.commit()
    elif sys.argv[1:2]==['answer']:print(answer(' '.join(sys.argv[2:])) or 'UNKNOWN')
    else:
        while True:
            try:scan(d)
            except Exception as ex:print('Scan incomplete. Check connection and bot configuration.',type(ex).__name__)
            if '--watch' not in sys.argv:break
            time.sleep(max(60,config['interval_seconds']))
