import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {classify,gate,draft,demoMail,demoProfile} from './engine.mjs';

const dir=path.dirname(fileURLToPath(import.meta.url));
const local=path.join(dir,'.local');
fs.mkdirSync(local,{recursive:true,mode:0o700});
const read=(p,fallback)=>fs.existsSync(p)?JSON.parse(fs.readFileSync(p,'utf8')):fallback;
const save=(p,obj)=>{const tmp=p+'.tmp';fs.writeFileSync(tmp,JSON.stringify(obj,null,2),{mode:0o600});fs.renameSync(tmp,p);};
const settings=read(path.join(local,'settings.json'),demoProfile);
const profile={...demoProfile,...settings};
if(typeof profile.name!=='string'||!profile.name.trim()||!Array.isArray(profile.roles)||!profile.roles.length||!Array.isArray(profile.skills)||!profile.skills.length||!Array.isArray(profile.trustedSenders)||![...profile.roles,...profile.skills,...profile.trustedSenders].every(x=>typeof x==='string'&&x.trim())||!Number.isInteger(profile.threshold)||profile.threshold<50||profile.threshold>100||!Number.isInteger(profile.dailyLimit)||profile.dailyLimit<1||profile.dailyLimit>3||typeof profile.live!=='boolean'||typeof profile.autoSend!=='boolean') throw Error('Invalid settings.json');
if(profile.live&&(!settings.name||settings.name===demoProfile.name||!Array.isArray(settings.trustedSenders)||!settings.trustedSenders.length||!Array.isArray(settings.roles)||!Array.isArray(settings.skills))) throw Error('Configure your own candidate profile and trusted recipients before live mode.');
const origin='http://localhost:8765';
const redirect=origin+'/oauth/callback';
const csrf=crypto.randomBytes(32).toString('hex');
const stateFile=path.join(local,profile.live?'live-jobs.json':'demo-jobs.json');
const tokenFile=path.join(local,'token.json');
let jobs=read(stateFile,[]);
let oauthState=null,busy=false,lastScan=null,lastError='';
const credentials=()=>{const c=read(path.join(local,'credentials.json'),null)?.web;if(!c?.client_id||!c?.client_secret)throw Error('Add a Google Web OAuth client in .local/credentials.json');return c;};
const scopes=['https://www.googleapis.com/auth/gmail.readonly','https://www.googleapis.com/auth/gmail.send'];
async function tokenRequest(fields){
 const c=credentials();
 const response=await fetch('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({client_id:c.client_id,client_secret:c.client_secret,...fields}),signal:AbortSignal.timeout(20000)});
 if(!response.ok)throw Error('Google token exchange failed: '+response.status);
 return response.json();
}
async function accessToken(){
 const t=read(tokenFile,null);
 if(!t)throw Error('Connect Gmail first');
 if(t.expiry>Date.now()+60000)return t.access_token;
 if(!t.refresh_token)throw Error('Reconnect Gmail to refresh consent');
 const next=await tokenRequest({refresh_token:t.refresh_token,grant_type:'refresh_token'});
 const merged={...t,...next,expiry:Date.now()+next.expires_in*1000};
 save(tokenFile,merged);return merged.access_token;
}
async function gmail(endpoint,options={}){
 const token=await accessToken();
 const r=await fetch('https://gmail.googleapis.com/gmail/v1/users/me/'+endpoint,{...options,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},signal:AbortSignal.timeout(25000)});
 if(!r.ok)throw Error('Gmail API HTTP '+r.status);
 return r.json();
}
function plainText(p){
 if(p?.mimeType==='text/plain'&&p.body?.data)return Buffer.from(p.body.data,'base64url').toString('utf8');
 if(p?.mimeType?.startsWith('multipart/'))return (p.parts||[]).filter(x=>!x.filename).map(plainText).filter(Boolean).join('\n');
 return '';
}
async function loadMail(){
 if(!profile.live)return demoMail();
 const result=await gmail('messages?'+new URLSearchParams({q:'label:ApplyFlow newer_than:7d -in:sent -in:drafts',maxResults:'50'}));
 const mail=[];
 for(const item of result.messages||[]){
  const m=await gmail('messages/'+encodeURIComponent(item.id)+'?format=full');
  if((m.labelIds||[]).some(x=>['SENT','DRAFT','SPAM','TRASH'].includes(x)))continue;
  const h=n=>(m.payload?.headers||[]).find(x=>x.name.toLowerCase()===n.toLowerCase())?.value||'';
  mail.push({id:m.id,thread:m.threadId,from:h('From'),replyTo:h('Reply-To'),subject:h('Subject'),body:plainText(m.payload),received:Number(m.internalDate)});
 }
 return mail;
}
function mime(job){
 const file=path.resolve(local,profile.resumePath||'resume.pdf');
 if(!fs.existsSync(file)||fs.statSync(file).size>5*1024*1024)throw Error('Add a resume PDF of at most 5 MB to .local');
 const pdf=fs.readFileSync(file);if(pdf.subarray(0,5).toString()!=='%PDF-')throw Error('Resume must be a PDF');
 const boundary='applyflow_'+crypto.randomBytes(16).toString('hex');
 const b64=b=>Buffer.from(b).toString('base64').match(/.{1,76}/g).join('\r\n');
 const subject='=?UTF-8?B?'+Buffer.from('Application: '+job.subject.slice(0,100)).toString('base64')+'?=';
 const lines=['To: '+job.sender,'Subject: '+subject,'MIME-Version: 1.0','Content-Type: multipart/mixed; boundary="'+boundary+'"','','--'+boundary,'Content-Type: text/plain; charset=UTF-8','Content-Transfer-Encoding: base64','',b64(draft(job,profile)),'--'+boundary,'Content-Type: application/pdf; name="resume.pdf"','Content-Disposition: attachment; filename="resume.pdf"','Content-Transfer-Encoding: base64','',b64(pdf),'--'+boundary+'--',''];
 return Buffer.from(lines.join('\r\n')).toString('base64url');
}
async function apply(job){
 const why=gate(job,jobs,profile);if(why)throw Error(why);
 const raw=profile.live?mime(job):null;
 // Reserve BEFORE external action. Never retry an ambiguous delivery automatically.
 job.status='uncertain';job.attemptedAt=Date.now();save(stateFile,jobs);
 if(profile.live){
  try{const result=await gmail('messages/send',{method:'POST',body:JSON.stringify({raw})});job.gmailId=result.id;job.status='sent';}
  catch(e){job.reason='Delivery unknown; check Gmail Sent manually. '+e.message;save(stateFile,jobs);throw Error(job.reason);}
 }else job.status='simulated';
 save(stateFile,jobs);
}
async function scan(){
 if(busy)throw Error('Another operation is running');
 busy=true;lastError='';
 try{
  for(const mail of await loadMail()){
   const prior=jobs.find(j=>j.id===String(mail.id));
   if(prior)continue;
   jobs.push(classify(mail,profile));
  }
  save(stateFile,jobs);
  if(profile.autoSend){
   for(const job of jobs.filter(j=>j.status==='review')){
    if(!gate(job,jobs,profile))try{await apply(job);}catch(e){lastError=e.message;break;}
   }
  }
  lastScan=new Date().toISOString();
 }catch(e){lastError=e.message;throw e;}finally{busy=false;}
}
function reply(res,status,data,type='application/json; charset=utf-8'){
 res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'none'; script-src 'nonce-"+csrf+"'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"});
 res.end(type.startsWith('application/json')?JSON.stringify(data):data);
}
async function body(req){
 let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>8192)throw Error('Request too large');}return JSON.parse(raw||'{}');
}
const server=http.createServer(async(req,res)=>{
 try{
  if(req.headers.host!=='localhost:8765')return reply(res,403,{error:'Use localhost:8765'});
  const u=new URL(req.url,origin);
  if(req.method==='POST'&&(req.headers.origin!==origin||req.headers['x-applyflow-csrf']!==csrf))return reply(res,403,{error:'Invalid request origin'});
  if(req.method==='GET'&&u.pathname==='/')return reply(res,200,fs.readFileSync(path.join(dir,'index.html'),'utf8').replaceAll('__CSRF__',csrf),'text/html; charset=utf-8');
  if(req.method==='GET'&&u.pathname==='/api/status')return reply(res,200,{mode:profile.live?'LIVE':'DEMO',connected:profile.live&&fs.existsSync(tokenFile),auto:profile.autoSend,busy,lastScan,lastError,jobs:jobs.map(j=>({...j,blockedReason:gate(j,jobs,profile),draft:j.eligible?draft(j,profile):''}))});
  if(req.method==='GET'&&u.pathname==='/connect'&&profile.live){
   const c=credentials();oauthState={value:crypto.randomBytes(32).toString('hex'),expires:Date.now()+600000};
   const q=new URLSearchParams({client_id:c.client_id,redirect_uri:redirect,response_type:'code',scope:scopes.join(' '),access_type:'offline',prompt:'consent',state:oauthState.value});
   res.writeHead(302,{Location:'https://accounts.google.com/o/oauth2/v2/auth?'+q,'Cache-Control':'no-store'});return res.end();
  }
  if(req.method==='GET'&&u.pathname==='/oauth/callback'&&profile.live){
   if(!oauthState||oauthState.expires<Date.now()||u.searchParams.get('state')!==oauthState.value||!u.searchParams.get('code'))throw Error('OAuth consent cancelled or state invalid');
   oauthState=null;
   const t=await tokenRequest({code:u.searchParams.get('code'),redirect_uri:redirect,grant_type:'authorization_code'});
   if(!scopes.every(s=>(t.scope||'').split(' ').includes(s)))throw Error('Both Gmail scopes must be granted');
   save(tokenFile,{...t,expiry:Date.now()+t.expires_in*1000});
   res.writeHead(303,{Location:'/','Cache-Control':'no-store'});return res.end();
  }
  if(req.method==='POST'&&u.pathname==='/api/scan'){await scan();return reply(res,200,{ok:true});}
  if(req.method==='POST'&&u.pathname==='/api/apply'){
   if(busy)throw Error('Another operation is running');
   const data=await body(req);if(data.confirm!==true)throw Error('Explicit confirmation required');
   if(busy)throw Error('Another operation is running');
   const job=jobs.find(j=>j.id===data.id);if(!job)throw Error('Unknown job');
   busy=true;try{await apply(job);}finally{busy=false;}
   return reply(res,200,{ok:true});
  }
  return reply(res,404,{error:'Not found'});
 }catch(e){return reply(res,400,{error:e.message});}
});
server.listen(8765,'localhost',()=>console.log('ApplyFlow: '+origin+' | '+(profile.live?'LIVE':'DEMO')));
if(profile.live)setInterval(()=>{if(!busy&&fs.existsSync(tokenFile))scan().catch(()=>{});},10*60*1000);
