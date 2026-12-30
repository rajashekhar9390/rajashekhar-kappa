import fs from 'node:fs';
import assert from 'node:assert/strict';
const src=fs.readFileSync('worker/index.js');
const app=(await import('data:text/javascript;base64,'+src.toString('base64'))).default;
const m=new Map();
const env={BUCKET:{get:async k=>m.get(k),put:async(k,v,o)=>{const etag=crypto.randomUUID();m.set(k,{etag,json:async()=>JSON.parse(v)});return {etag}}}};
const request=(key,obj)=>app.fetch(new Request('https://test.local/api/'+key,obj?{method:'POST',body:JSON.stringify(obj),headers:{'X-HirePilot':'1'}}:{}),env);
const at=Math.floor(Date.now()/1000);
const job={company:'Sample',req:'R-42',url:'https://example.org/42',title:'Azure Data Engineer',posted:at-60,seen:at,stage:'reserved'};
assert.equal((await request('applications',{...job,posted:at-86401})).status,400);
const ticket=await (await request('applications',job)).json();
assert.ok(ticket.reservation);
assert.equal((await request('applications',job)).status,409);
const done={...ticket,stage:'confirmed',submitted:at};
assert.equal((await request('applications',done)).status,400);
assert.equal((await request('applications',{...done,evidence:'test acknowledgement'})).status,200);
assert.equal((await request('applications',job)).status,409);
assert.equal((await (await request('applications')).json()).length,1);
global.fetch=async()=>Response.json({jobs:[{...job,id:'R-42',location:{name:'Hyderabad'},absolute_url:job.url,first_published:new Date(job.posted*1000).toISOString(),descriptionPlain:'Azure ADF SQL Python 0-2 years'}]});
const result=await (await request('scan',{})).json();
assert.equal(result.jobs.length,13);
assert.ok(result.jobs.every(j=>j.state==='FAST'));
console.log('Passed: simulated feed, freshness, ledger, reservation, deduplication and confirmation checks.');
const extra={...job,req:'R-43',url:'https://example.org/43'};
const locked=await (await request('applications',extra)).json();
assert.equal((await request('applications',{...locked,stage:'uncertain'})).status,200);
assert.equal((await request('applications',{...locked,stage:'blocked'})).status,409);
assert.equal((await request('applications',{...locked,stage:'confirmed',evidence:'Example',submitted:at,posted:at-12})).status,409);
assert.equal((await request('answers',{question:'Password',answer:'x'})).status,400);
assert.equal((await request('answers',{question:'Example answer',answer:'yes'})).status,200);
const jd='Azure Data Engineer with Python SQL Synapse Airflow';
const pack=await (await request('packet',{jd,questions:['Example answer?','Unverified salary question']})).json();
assert.equal(pack.responses[0].answer,'yes');
assert.equal(pack.unanswered,1);
assert.ok(!pack.body.includes('Airflow'));
const word=await request('packet',{jd,format:'docx'});
const bytes=Buffer.from(await word.arrayBuffer());
assert.equal(bytes.readUInt32LE(0),0x04034b50);
if(process.env.TEST_DOCX)fs.writeFileSync(process.env.TEST_DOCX,bytes);
console.log('Passed: uncertain delivery lock, immutable timestamps, screening answers and Word output.');
const mail={...job,req:'R-44',url:'https://example.org/44',recipient:'apply@example.org',officialDomain:'example.org',eligible:true,verifiedRoute:true,required:['Azure','Python','SQL'],jd:'Azure Python SQL. To apply email your CV to apply@example.org.'};
assert.equal((await request('prepare-email',{...mail,recipient:'help@example.org'})).status,422);
assert.equal((await request('prepare-email',{...mail,questions:['Unknown question']})).status,422);
assert.equal((await request('prepare-email',{...mail,eligible:false})).status,422);
assert.equal((await request('prepare-email',{...mail,required:['Azure','Java','Airflow'],jd:mail.jd+' Java Airflow'})).status,422);
const prepared=await (await request('prepare-email',mail)).json();
assert.equal(prepared.coverage,100);
assert.ok(prepared.ticket.reservation);
assert.equal((await request('prepare-email',mail)).status,409);
const sent={...prepared.ticket,stage:'email_sent',submitted:at,evidence:'simulated send ID'};
assert.equal((await request('applications',sent)).status,200);
assert.equal((await request('prepare-email',mail)).status,409);
assert.equal((await request('applications',{...sent,stage:'confirmed'})).status,409);
assert.equal((await request('applications',{...sent,stage:'confirmed',evidence:'simulated employer receipt'})).status,200);
assert.equal((await request('prepare-email',mail)).status,409);
console.log('Passed: email handoff, unknown answers, recipient, threshold, sent vs confirmed, retries.');

m.delete('scan.json');
global.fetch=async url=>{
 if(!url.includes('api.smartrecruiters.com'))return Response.json({jobs:[]});
 if(url.includes('?country='))return Response.json({content:[
  {name:'Azure Data Engineer',location:{city:'Hyderabad',country:'in'},id:'14123',releasedDate:new Date((at-130)*1000).toISOString()},
  {name:'Azure Data Engineer',location:{city:'Pune',country:'in'},id:'14124',releasedDate:new Date((at-185)*1000).toISOString()},
  {name:'Azure Data Engineer',location:{city:'Delhi',country:'in'},id:'14125',releasedDate:new Date((at-105)*1000).toISOString()},
  {name:'Analyst',id:'200'}
 ]});
 if(url.endsWith('/14125'))return new Response('Missing',{status:404});
 return Response.json({id:url.split('/').pop(),jobAd:{sections:{jobDescription:{text:'Build Azure Data Factory pipelines'},qualifications:{text:'Python SQL 0-2 years'}}}});
};
const india=await (await request('scan',{})).json();
assert.equal(india.jobs.filter(j=>j.state==='FAST').length,18);
assert.equal(india.jobs.filter(j=>j.state==='NEED_FULL_JD').length,9);
assert.equal(india.jobs[0].req,'14124');
assert.equal(india.sources['smart:Experian'],4);
console.log('Passed: India boards, complete descriptions, missing details and earliest deadline.');
