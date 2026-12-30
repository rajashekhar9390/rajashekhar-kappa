const get = (key, backup) => JSON.parse(localStorage.getItem(key)||'null') || backup;
const changes=get('hpActivity',{}), remember=()=>localStorage.setItem('hpActivity',JSON.stringify(changes));
const profile=window.candidate;
const vocabulary=['Azure','SQL','Python','ADF','Azure Data Factory','Databricks','PySpark','Synapse','ADLS','Delta Lake','Power BI','Fabric','Kafka','Excel','Snowflake','Scala','Airflow','AWS','GCP','dbt','Java','PostgreSQL','ETL','Git','Spark','Unity Catalog','Azure Functions','Docker','Kubernetes'];
const has=(s,k)=>new RegExp('\\b'+k+'\\b','i').test(s);
function review(text){
 const mentioned=vocabulary.filter(k=>has(text,k));
 const hit=mentioned.filter(k=>has(profile,k)),missing=mentioned.filter(k=>!has(profile,k));
 return {hit,missing,score:mentioned.length?Math.round(hit.length*100/mentioned.length):null};
}
function tailored(text){
 const headings=['PROFESSIONAL SUMMARY','TECHNICAL SKILLS','PROFESSIONAL EXPERIENCE','DATA ENGINEERING PROJECTS','CERTIFICATIONS','EDUCATION'];
 let chunks=profile.split(new RegExp('^('+headings.join('|')+')$','m'));
 const score=s=>review(text).hit.filter(k=>has(s,k)).length;
 const sort=(a,b)=>score(b)-score(a);
 chunks[4]=chunks[4].trim().split('\n').sort(sort).join('\n');
 chunks[8]=chunks[8].trim().split(/\n(?=[^\s•-])/).sort(sort).join('\n\n');
 const skills=review(text).hit.filter(k=>has(chunks[4],k)).slice(0,6);
 chunks[2]=chunks[2].trim().split(/(?<=\.)\s+/)[0]+(skills.length?' Relevant skills include '+skills.join(', ')+'.':'');
 return chunks.map(x=>x.trim()).join('\n\n');
}
function setupWorkspace(){
 answersPanel();
 const toolbar=el('actions');
 node(toolbar,'button','Tailor resume').onclick=()=>draftFor(null);
 node(toolbar,'button','Export tracker').onclick=()=>{
  const blob=new Blob([JSON.stringify(Object.values(changes),null,2)],{type:'application/json'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='HirePilot-tracker.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 };
 const auto=node(toolbar,'button','');
 function label(){auto.textContent='2-min checks · '+(get('hpWatch',false)?'On':'Off')}
 label();auto.onclick=()=>{localStorage.setItem('hpWatch',JSON.stringify(!get('hpWatch',false)));label()};
 setInterval(()=>{if(get('hpWatch',false)&&!document.hidden&&!el('editor').open&&!el('answers').open&&!el('refresh').disabled&&!el('q').value&&!el('search').value)refresh()},120000);
}
function draftFor(job){
 const modal=el('editor'),box=el('jd'),article=el('paper');
 box.value=job?.jd||'';el('role').textContent=job?.title||'Tailor your resume';
 function update(){
  let text=box.value.trim(),{hit,missing,score}=review(text);
  el('coverage').textContent=score===null?'Paste a full job description to compare recognized skills.':score+'% keyword coverage · '+hit.join(', ')+'\nUnverified terms excluded · '+(missing.join(', ')||'None detected');
  article.textContent=tailored(text);el('word').disabled=el('print').disabled=!text;
 }
 el('word').onclick=async()=>{
  const btn=el('word');btn.disabled=true;
  try{
   const r=await fetch('/api/packet',{method:'POST',headers:{'X-HirePilot':'1','Content-Type':'application/json'},body:JSON.stringify({jd:box.value,format:'docx'})});
   if(!r.ok||!r.headers.get('Content-Type')?.includes('wordprocessingml'))throw Error();
   const a=document.createElement('a');a.href=URL.createObjectURL(await r.blob());a.download='Azure_Data_Engineer.docx';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
  }catch{el('coverage').textContent='Word service unavailable. Use Print / PDF or the Python client.'}
  finally{btn.disabled=!box.value.trim()}
 };
 box.oninput=update;update();modal.showModal();
 el('print').onclick=()=>{modal.close();window.print()};
}
function track(article,j){
 const tools=node(article,'nav','');
 node(tools,'button','Resume').onclick=()=>draftFor(j);
 const menu=node(tools,'select','');menu.setAttribute('aria-label','Application status for '+j.title);
 for(let v of ['Untracked','Considering','Applied','Interview','Rejected','Offer'])node(menu,'option',v);
 menu.value=changes[j.url]?.stage||'Untracked';
 menu.onchange=()=>{
  let stage=menu.value,old=changes[j.url];
  if(stage==='Untracked')delete changes[j.url];
  else changes[j.url]={...j,stage,recordedIST:fmt(Date.now()/1000),appliedMarkedIST:old?.appliedMarkedIST||(stage==='Applied'?fmt(Date.now()/1000):null)};
  remember();groups.Tracker=Object.values(changes);groups.Matches=fresh.filter(actionable);
  el('stats').children[3].children[0].textContent=groups.Tracker.length;
  el('stats').children[2].children[0].textContent=groups.Matches.length;show(active);
 };
 if(changes[j.url])node(article,'small','Manually recorded · '+changes[j.url].recordedIST+' IST');
}

function roleTitle(title){
 return /\bdata\s+engineer(?:s|ing)?\b|\bengineer\b.{0,12}\bdata\b/i.test(title);
}
function experienceReview(title,jd){
 return /\b(senior|sr|staff|principal|lead|manager|architect)\b/i.test(title) ||
 [...jd.matchAll(/\b(\d+)\s*\+?\s*(?:(?:-|–|to)\s*\d+\s*)?(years?|yrs?)\b/gi)].some(x=>Number(x[1])>2);
}
function refKey(j){
 const url=new URL(j.url);
 const id=j.req||url.searchParams.get('gh_jid')||url.pathname.match(/\/(?:jobs\/)?(\d{5,}|[0-9a-f-]{36})\/?$/i)?.[1];
 return j.company.toLowerCase()+'|'+(id||url.origin+url.pathname);
}
function actionable(j){
 return ['FAST','BACKLOG'].includes(j.state)&&!Object.values(changes).some(old=>refKey(old)===refKey(j)&&old.stage!=='Considering');
}
function answersPanel(){
 const toolbar=el('actions'),modal=el('answers');
 const answers={...window.verified,...get('hpAnswers',{})};
 const key=s=>s.toLowerCase().replace(/[?\s]+$/,'').trim();
 const q=el('question'),v=el('value'),msg=el('note');
 function list(){
  el('savedQuestions').replaceChildren();
  for(let [question,value] of Object.entries(answers)){
   const item=node(el('savedQuestions'),'article','');
   node(item,'b',question);node(item,'p',value);
   node(item,'button','Edit').onclick=()=>{q.value=question;v.value=value;q.focus()};
  }
 }
 node(toolbar,'button','Screening answers').onclick=()=>{list();modal.showModal()};
 fetch('/api/answers',{cache:'no-store'}).then(r=>r.json()).then(data=>{Object.assign(answers,data);list()}).catch(()=>{msg.textContent='Using device answers.'});
 el('keep').onclick=async()=>{
  if(!key(q.value)||!v.value.trim()||/password|otp|secret|token|passcode/i.test(q.value)){msg.textContent='Use a non-sensitive screening question and answer.';return}
  const name=Object.keys(answers).find(x=>key(x)===key(q.value))||q.value.trim();
  answers[name]=v.value.trim();localStorage.setItem('hpAnswers',JSON.stringify(answers));
  q.value=v.value='';list();msg.textContent='Saving…';
  try{
   const r=await fetch('/api/answers',{method:'POST',headers:{'X-HirePilot':'1','Content-Type':'application/json'},body:JSON.stringify({question:name,answer:answers[name]})});
   if(!r.ok||!(await r.json()).saved)throw Error();
   msg.textContent='Saved to your private account.'
  }catch{msg.textContent='Saved only on this device. Retry to sync.'}
 };
 window.lookup=s=>Object.entries(answers).find(([name])=>key(name)===key(s))?.[1];
}
