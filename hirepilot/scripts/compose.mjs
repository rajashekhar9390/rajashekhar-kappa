import fs from 'node:fs';
const assets={};
for(const name of fs.readdirSync('web')){
 let type={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',png:'image/png',webmanifest:'application/manifest+json',svg:'image/svg+xml'}[name.split('.').pop()];
 if(type)assets['/'+name]=[type,fs.readFileSync('web/'+name).toString('base64')];
}
const js=fs.readFileSync('web/workspace.js','utf8');
const common=js.slice(js.indexOf('const vocabulary'),js.indexOf('function setupWorkspace'))+js.slice(js.indexOf('function roleTitle'),js.indexOf('function actionable'));
const profile=fs.readFileSync('web/profile.js','utf8').split('window.candidate=')[1].split(';\nwindow.verified')[0];
const initial=fs.readFileSync('web/profile.js','utf8').split('window.verified=')[1];
fs.writeFileSync('worker/index.js','const assets='+JSON.stringify(assets)+';\nconst profile='+profile+';\n'+common+'\nconst initialAnswers='+initial+'\n'+fs.readFileSync('worker/packet.mjs','utf8')+fs.readFileSync('worker/service.mjs','utf8'));
