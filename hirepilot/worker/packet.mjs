// Create an uncompressed Office Open XML package with three UTF-8 entries.
function wordFile(body){
 const enc=new TextEncoder(),out=[],directory=[];
 function emit(bytes){for(const b of bytes)out.push(b)}
 function number(n,len=4){for(let i=0;i<len;i++)out.push((n>>>(i*8))&255)}
 function short(...ns){for(const n of ns)number(n,2)}
 function add(path,text){
  const name=enc.encode(path),data=enc.encode(text),offset=out.length;
  let crc=-1;
  for(const b of data){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}
  const meta=()=>{short(20,0,0,0,33);number(~crc);number(data.length);number(data.length);short(name.length,0)};
  number(0x04034b50);meta();emit(name);emit(data);
  directory.push(()=>{number(0x02014b50);short(20);meta();short(0,0,0);number(0);number(offset);emit(name)});
 }
 add('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
 add('_rels/.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
 const xml=body.replace(/\n[ \t]+/g,' ').split('\n').filter(x=>x.trim()).map((line,i)=>{
  const heading=i===0||/^[A-Z ]+$/.test(line);
  const safe=line.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  return '<w:p><w:pPr>'+(heading?'<w:keepNext/>':'')+'<w:spacing w:before="'+(heading?80:0)+'" w:after="45"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/>'+(heading?'<w:b/>':'')+'<w:sz w:val="'+(i===0?32:heading?24:22)+'"/></w:rPr><w:t xml:space="preserve">'+safe+'</w:t></w:r></w:p>';
 }).join('');
 add('word/document.xml','<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+xml+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="720" w:bottom="720" w:left="900" w:right="900"/></w:sectPr></w:body></w:document>');
 const start=out.length;directory.forEach(write=>write());const length=out.length-start;
 number(0x06054b50);short(0,0,directory.length,directory.length);number(length);number(start);short(0);
 return Uint8Array.from(out)
}
const cleanKey=q=>q.trim().toLowerCase().replace(/[?\s]+$/,'').replace(/\s+/g,' ');
async function memory(req,bucket){
 const file='screening.json',record=await bucket.get(file);
 const values=new Map(Object.entries(record?await record.json():initialAnswers));
 if(req.method==='GET')return json(Object.fromEntries(values));
 const {question,answer}=await req.json();
 if(typeof question!=='string'||!cleanKey(question)||question.length>300||/password|otp|token|passcode|secret/i.test(question)||typeof answer!=='string'||!answer.trim()||answer.length>3000)return json({error:'Use a non-sensitive screening question and a verified answer.'},400);
 const key=[...values.keys()].find(q=>cleanKey(q)===cleanKey(question))||question.trim();
 values.set(key,answer.trim());
 const saved=await bucket.put(file,JSON.stringify(Object.fromEntries(values)),{onlyIf:record?{etagMatches:record.etag}:{etagDoesNotMatch:'*'}});
 return saved?json({saved:true}):json({error:'Reload before saving.'},409)
}
async function packet(req,bucket){
 const {jd,questions=[],format}=await req.json();
 if(typeof jd!=='string'||!jd.trim()||jd.length>120000||!Array.isArray(questions)||questions.length>200||questions.some(q=>typeof q!=='string'||q.length>500))return json({error:'Provide the complete job description and valid screening questions.'},400);
 const body=tailored(jd);
 if(format==='docx')return new Response(wordFile(body),{headers:{...headers,'Content-Disposition':'attachment; filename="Azure_Data_Engineer.docx"','Content-Type':'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}});
 const answers=await stored(bucket,'screening.json',initialAnswers);
 const index=new Map(Object.entries(answers).map(([q,v])=>[cleanKey(q),v]));
 const responses=questions.map(question=>({question,answer:index.get(cleanKey(question))??null}));
 const {hit,missing,score}=review(jd);
 return json({hit,missing,score,responses,unanswered:responses.filter(x=>x.answer===null).length,body})
}
