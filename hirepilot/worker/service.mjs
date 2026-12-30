const boards=['ashby:openai','ashby:ramp',...['stripe','twilio','databricks','airbnb','reddit','groww','cloudflare','okta','mongodb','rubrik','zscaler'].map(x=>'greenhouse:'+x)];
const indiaBoards=['BoschGroup','Freshworks','Cielo2','WesternDigital','NielsenIQ','Experian','HitachiSolutions','Endava','Version1'];
boards.push(...indiaBoards.map(name=>'smart:'+name));
async function smartRows(company,at){
 const root='https://api.smartrecruiters.com/v1/companies/'+company+'/postings';
 const options={redirect:'error',signal:AbortSignal.timeout(14000)};
 const listing=await fetch(root+'?country=in&limit=100',options);
 if(!listing.ok)throw new Error('Feed unavailable');
 const {content}=await listing.json();
 if(!Array.isArray(content))throw new Error('Invalid feed');
 const rows=[];
 for(const entry of content){
  const id=String(entry.id||''),title=entry.name||'';
  const location=entry.location?.fullLocation||[entry.location?.city,entry.location?.country==='in'?'India':entry.location?.country].filter(Boolean).join(', ');
  if(!roleTitle(title)||!/^\d+$/.test(id))continue;
  const job={id,title,location,jobUrl:'https://jobs.smartrecruiters.com/'+company+'/'+id,publishedAt:entry.releasedDate};
  const age=at-Date.parse(entry.releasedDate)/1000;
  if(age>=0&&age<=86400){
   try{
    const response=await fetch(root+'/'+id,{redirect:'error',signal:AbortSignal.timeout(9000)});
    if(response.ok){
     const detail=await response.json();
     const sections=detail.jobAd?.sections;
     if(String(detail.id)===id&&sections?.jobDescription?.text&&sections?.qualifications?.text){
      job.descriptionPlain=Object.values(sections).map(s=>s?.text||'').join(' ');
      if(detail.postingUrl&&new URL(detail.postingUrl).origin==='https://jobs.smartrecruiters.com')job.jobUrl=detail.postingUrl;
     }
    }
   }catch{}
  }
  rows.push(job);
 }
 return {rows,count:content.length};
}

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
    let rows,count;
    if(kind==='smart'){
     ({rows,count}=await smartRows(company,at));
    }else{
    const url=kind==='ashby'?'https://api.ashbyhq.com/posting-api/job-board/'+company:'https://boards-api.greenhouse.io/v1/boards/'+company+'/jobs?content=true';
    const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(14000)});
    if(!response.ok)continue;
    rows=(await response.json()).jobs;
    }
    if(!Array.isArray(rows))continue;
    for(const row of rows){
     const title=row.title||'',url=row.jobUrl||row.absolute_url||'';
     if(!roleTitle(title)||row.isListed===false||!URL.canParse(url)||new URL(url).protocol!=='https:')continue;
     const location=row.location?.name||String(row.location||''),posted=Date.parse(row.publishedAt||row.first_published||'')/1000||null;
     const job={title,url,company,source:src,req:row.id?String(row.id):null,location,posted};
     const key=refKey(job),detected=Date.now()/1000,age=detected-posted;
     const jd=(row.descriptionPlain||row.content||'').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/<[^>]*>/g,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
     const {hit,score}=review(title+' '+jd);
     const state=!posted||age<0?'TIME_UNKNOWN':age>86400?'EXPIRED':!jd?'NEED_FULL_JD':!(/\b(india|hyderabad|bengaluru|bangalore|pune|chennai|gurugram|noida|mumbai|delhi|kolkata|gurgaon|kochi|ahmedabad)\b/i.test(location))?'LOCATION_REVIEW':experienceReview(title,jd)?'EXPERIENCE_REVIEW':score<70||hit.length<3||!hit.some(x=>['Azure','ADF','Azure Data Factory','Synapse','ADLS'].includes(x))?'LOW_MATCH':age<=600?'FAST':'BACKLOG';
     jobs.set(key,{...job,state,skills:hit.join(', '),coverage:score,seen:old.get(key)?.posted===posted?old.get(key).seen:detected,jd:age<=86400?jd:''});
    }
    sources[src]=count??rows.length;
   }catch{}
  }
 }
 await Promise.all([next(),next(),next()]);
 if(!Object.values(sources).some(x=>x!==null))return json({error:'No feeds responded. Last scan preserved.'},503);
 const completed=Date.now()/1000;
 const priority={FAST:0,BACKLOG:1};
 const hits=[...jobs.values()];
 for(const j of hits){
  if(j.state==='FAST'&&completed-j.posted>600)j.state='BACKLOG';
  if(j.posted&&completed-j.posted>86400)j.state='EXPIRED';
 }
 hits.sort((a,b)=>(priority[a.state]??2)-(priority[b.state]??2)||(a.state==='FAST'?a.posted-b.posted:b.posted-a.posted));
 const result={at:completed,sources,jobs:hits,snapshot:false,cloud:true};
 await bucket.put('scan.json',JSON.stringify(result));
 return json(result)
}
async function ledger(req,bucket){
 const file='applications.json', record=await bucket.get(file);
 const log=record?await record.json():{};
 if(req.method==='GET')return json(Object.values(log));
 const item=await req.json();
 if(!['reserved','confirmed','blocked','uncertain','email_sent'].includes(item.stage)||!['company','title','req','url'].every(k=>typeof item[k]==='string'&&item[k].trim()&&item[k].length<1500)||!URL.canParse(item.url)||new URL(item.url).protocol!=='https:')return json({error:'Invalid job'},400);
 const id=refKey(item);
 if(log[id]&&item.stage!=='reserved'&&['posted','seen','url','title'].some(k=>item[k]!==log[id][k]))return json({error:'Use original reservation details'},409);
 if(['uncertain','email_sent'].includes(log[id]?.stage)&&item.stage!=='confirmed')return json({error:'Verify delivery before resolving'},409);
 if(item.stage==='reserved'&&Object.values(log).some(x=>x.url.split('#')[0]===item.url.split('#')[0]&&x.stage!=='blocked'))return json({error:'Listing already recorded'},409);
 if(!id||!item.req.trim()||!Number.isFinite(item.posted)||!Number.isFinite(item.seen)||item.seen<item.posted||item.seen>Date.now()/1000+60)return json({error:'Missing timestamps'},400);
 if(item.stage==='reserved'&&(Date.now()/1000-item.posted>86400||item.posted>Date.now()/1000))return json({error:'Outside 24h window'},400);
 if(log[id]?.stage==='confirmed'||(item.stage==='reserved'&&log[id]&&log[id].stage!=='blocked'))return json({error:'Already recorded'},409);
 if(item.stage!=='reserved'&&(!log[id]||log[id].reservation!==item.reservation))return json({error:'Reservation required'},409);
 if(log[id]?.stage==='email_sent'&&(log[id].submitted!==item.submitted||log[id].evidence===item.evidence))return json({error:'Preserve the send time and supply separate confirmation evidence'},409);
 if(['confirmed','email_sent'].includes(item.stage)&&(!Number.isFinite(item.submitted)||item.submitted<item.seen||item.submitted>Date.now()/1000+60||typeof item.evidence!=='string'||!item.evidence.trim()))return json({error:'Confirmation required'},400);
 const {company,title,url,req:ref,posted,seen,stage}=item;
 log[id]={company,title,url,req:ref,posted,seen,stage,reservation:stage==='reserved'?crypto.randomUUID():item.reservation,submitted:['confirmed','email_sent'].includes(stage)?item.submitted:null,evidence:String(item.evidence||'').slice(0,240)};
 const saved=await bucket.put(file,JSON.stringify(log),{onlyIf:record?{etagMatches:record.etag}:{etagDoesNotMatch:'*'}});
 return saved?json(log[id]):json({error:'Another update occurred. Recheck before submitting.'},409)
}
export default {async fetch(request,env){
 const u=new URL(request.url),p=u.pathname;
 if(request.method==='POST'&&(request.headers.get('X-HirePilot')!=='1'||(request.headers.get('Origin')&&request.headers.get('Origin')!==u.origin)))return json({error:'Forbidden'},403);
 if(p==='/api/prepare-email'&&request.method==='POST')return prepareEmail(request,env.BUCKET);
 if(p==='/api/packet'&&request.method==='POST')return packet(request,env.BUCKET);
 if(p==='/api/answers'&&['GET','POST'].includes(request.method))return memory(request,env.BUCKET);
 if(p==='/api/scan'&&request.method==='POST')return scan(env.BUCKET);
 if(p==='/api/latest'&&request.method==='GET')return json(await stored(env.BUCKET,'scan.json',null));
 if(p==='/api/applications'&&['POST','GET'].includes(request.method))return ledger(request,env.BUCKET);
 const asset=assets[p==='/'?'/index.html':p];
 if(!Array.isArray(asset)||request.method!=='GET')return new Response('Not found',{status:404});
 return new Response(Uint8Array.from(atob(asset[1]),x=>x.charCodeAt(0)),{headers:{...headers,'Content-Type':asset[0]}});
}};
// A dispatch is a reservation for the authorized email client, never a receipt.
async function prepareEmail(request,bucket){
 const item=await request.json();
 const {jd,recipient,officialDomain,questions=[],eligible,required,verifiedRoute}=item;
 if(!eligible||eligible!==true||verifiedRoute!==true||typeof jd!=='string'||!jd.trim()||jd.length>120000||
    !Array.isArray(questions)||questions.length>200||questions.some(q=>typeof q!=='string')||
    typeof item.title!=='string'||typeof item.company!=='string'||typeof item.req!=='string'||
    /[\r\n]/.test(item.title+item.company+item.req)||!roleTitle(item.title)||
    experienceReview(item.title,jd)||!/(azure|\badf\b|synapse|\badls\b)/i.test(item.title+' '+jd))
   return json({error:'Full eligible Azure role and verified application instructions required'},422);
 if(typeof recipient!=='string'||typeof officialDomain!=='string'||!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(recipient)||
    recipient.split('@')[1].toLowerCase()!==officialDomain.toLowerCase()||
    !jd.toLowerCase().split(/[\s,;<>()[\]]+/).some(s=>s.replace(/[.:]+$/,'')===recipient.toLowerCase()))
   return json({error:'Check the exact address against the employer posting'},422);
 if(!Array.isArray(required)||!required.length||required.some(k=>typeof k!=='string'||!k.trim()||!jd.toLowerCase().includes(k.toLowerCase())))
   return json({error:'Provide required skill terms from the full posting'},422);
 const skills=[...new Set(required.map(k=>k.toLowerCase().trim()))];
 const supported=skills.filter(k=>vocabulary.some(word=>word.toLowerCase()===k)&&has(profile,k));
 if(supported.length/skills.length<0.7)return json({error:'Insufficient required skills match'},422);
 const bank=new Map(Object.entries(await stored(bucket,'screening.json',initialAnswers)).map(([q,a])=>[cleanKey(q),a]));
 const answers=questions.map(question=>({question,answer:bank.get(cleanKey(question))||null}));
 if(answers.some(x=>!x.answer))return json({error:'Unresolved screening question'},422);
 const reservation=await ledger({method:'POST',json:async()=>({...item,stage:'reserved'})},bucket);
 if(!reservation.ok)return reservation;
 const ticket=await reservation.json();
 const name=profile.split('\n')[0].trim();
 const subject='Application for '+item.title+' ('+item.req+') — '+name;
 const message='Dear Hiring Team,\n\nI am applying for the '+item.title+' position at '+item.company+'. My relevant skills include '+supported.slice(0,5).join(', ')+'. I have attached my resume for your consideration.\n\nRegards,\n'+name;
 return json({ticket,recipient,subject,message,answers,coverage:Math.floor(100*supported.length/skills.length)});
}
