const boards=['ashby:openai','ashby:ramp',...['stripe','twilio','databricks','airbnb','reddit','groww','cloudflare','okta','mongodb','rubrik','zscaler'].map(x=>'greenhouse:'+x)];
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
const json=(obj,status=200)=>Response.json(obj,{status,headers});
async function stored(bucket,key,fallback){const r=await bucket.get(key);return r?await r.json():fallback}
async function scan(bucket){
 const prev=await stored(bucket,'scan.json',{jobs:[],at:0}),at=Date.now()/1000;
 if(at-prev.at<60)return json(prev);
 const sources={},jobs=new Map(),old=new Map(prev.jobs.map(j=>[refKey(j),j]));
 const pending=[...boards];
 async function next(){
  while(pending.length){
   const src=pending.shift(),[kind,company]=src.split(':');
   sources[src]=null;
   try{
    const url=kind==='ashby'?'https://api.ashbyhq.com/posting-api/job-board/'+company:'https://boards-api.greenhouse.io/v1/boards/'+company+'/jobs?content=true';
    const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(14000)});
    if(!response.ok)continue;
    const rows=(await response.json()).jobs;
    if(!Array.isArray(rows))continue;
    for(const row of rows){
     const title=row.title||'',url=row.jobUrl||row.absolute_url||'';
     if(!roleTitle(title)||row.isListed===false||!URL.canParse(url)||new URL(url).protocol!=='https:')continue;
     const location=row.location?.name||String(row.location||''),posted=Date.parse(row.publishedAt||row.first_published||'')/1000||null;
     const job={title,url,company,source:src,req:row.id||null,location,posted};
     const key=refKey(job),age=at-posted;
     const jd=(row.descriptionPlain||row.content||'').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/<[^>]*>/g,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
     const {hit,score}=review(title+' '+jd);
     const state=!posted||age<0?'TIME_UNKNOWN':age>86400?'EXPIRED':!jd?'NEED_FULL_JD':!(/\b(india|hyderabad|bengaluru|bangalore|pune|chennai|gurugram|noida|mumbai|delhi|kolkata|gurgaon|kochi|ahmedabad)\b/i.test(location))?'LOCATION_REVIEW':experienceReview(title,jd)?'EXPERIENCE_REVIEW':score<70||hit.length<3||!hit.some(x=>['Azure','ADF','Azure Data Factory','Synapse','ADLS'].includes(x))?'LOW_MATCH':age<=600?'FAST':'BACKLOG';
     jobs.set(key,{...job,state,skills:hit.join(', '),coverage:score,seen:old.get(key)?.seen||at,jd:age<=86400?jd:''});
    }
    sources[src]=rows.length;
   }catch{}
  }
 }
 await Promise.all([next(),next(),next()]);
 if(!Object.values(sources).some(x=>x!==null))return json({error:'No feeds responded. Last scan preserved.'},503);
 const result={at,sources,jobs:[...jobs.values()].sort((a,b)=>b.posted-a.posted),snapshot:false,cloud:true};
 await bucket.put('scan.json',JSON.stringify(result));
 return json(result)
}
async function ledger(req,bucket){
 const file='applications.json', record=await bucket.get(file);
 const log=record?await record.json():{};
 if(req.method==='GET')return json(Object.values(log));
 const item=await req.json();
 if(!['reserved','confirmed','blocked','uncertain'].includes(item.stage)||!['company','title','req','url'].every(k=>typeof item[k]==='string'&&item[k].trim()&&item[k].length<1500)||!URL.canParse(item.url)||new URL(item.url).protocol!=='https:')return json({error:'Invalid job'},400);
 const id=refKey(item);
 if(log[id]&&item.stage!=='reserved'&&['posted','seen','url','title'].some(k=>item[k]!==log[id][k]))return json({error:'Use original reservation details'},409);
 if(log[id]?.stage==='uncertain'&&item.stage!=='confirmed')return json({error:'Verify delivery before resolving'},409);
 if(item.stage==='reserved'&&Object.values(log).some(x=>x.url.split('#')[0]===item.url.split('#')[0]&&x.stage!=='blocked'))return json({error:'Listing already recorded'},409);
 if(!id||!item.req.trim()||!Number.isFinite(item.posted)||!Number.isFinite(item.seen)||item.seen<item.posted||item.seen>Date.now()/1000+60)return json({error:'Missing timestamps'},400);
 if(item.stage==='reserved'&&(Date.now()/1000-item.posted>86400||item.posted>Date.now()/1000))return json({error:'Outside 24h window'},400);
 if(log[id]?.stage==='confirmed'||(item.stage==='reserved'&&log[id]&&log[id].stage!=='blocked'))return json({error:'Already recorded'},409);
 if(item.stage!=='reserved'&&(!log[id]||log[id].reservation!==item.reservation))return json({error:'Reservation required'},409);
 if(item.stage==='confirmed'&&(!Number.isFinite(item.submitted)||item.submitted<item.seen||item.submitted>Date.now()/1000+60||typeof item.evidence!=='string'||!item.evidence.trim()))return json({error:'Confirmation required'},400);
 const {company,title,url,req:ref,posted,seen,stage}=item;
 log[id]={company,title,url,req:ref,posted,seen,stage,reservation:stage==='reserved'?crypto.randomUUID():item.reservation,submitted:stage==='confirmed'?item.submitted:null,evidence:String(item.evidence||'').slice(0,240)};
 const saved=await bucket.put(file,JSON.stringify(log),{onlyIf:record?{etagMatches:record.etag}:{etagDoesNotMatch:'*'}});
 return saved?json(log[id]):json({error:'Another update occurred. Recheck before submitting.'},409)
}
export default {async fetch(request,env){
 const u=new URL(request.url),p=u.pathname;
 if(request.method==='POST'&&(request.headers.get('X-HirePilot')!=='1'||(request.headers.get('Origin')&&request.headers.get('Origin')!==u.origin)))return json({error:'Forbidden'},403);
 if(p==='/api/packet'&&request.method==='POST')return packet(request,env.BUCKET);
 if(p==='/api/answers'&&['GET','POST'].includes(request.method))return memory(request,env.BUCKET);
 if(p==='/api/scan'&&request.method==='POST')return scan(env.BUCKET);
 if(p==='/api/latest'&&request.method==='GET')return json(await stored(env.BUCKET,'scan.json',null));
 if(p==='/api/applications'&&['POST','GET'].includes(request.method))return ledger(request,env.BUCKET);
 const asset=assets[p==='/'?'/index.html':p];
 if(!Array.isArray(asset)||request.method!=='GET')return new Response('Not found',{status:404});
 return new Response(Uint8Array.from(atob(asset[1]),x=>x.charCodeAt(0)),{headers:{...headers,'Content-Type':asset[0]}});
}};
