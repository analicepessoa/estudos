/* Browser UI test with simulated tutor/storage; no production writes. */
const {test}=require('node:test');
const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert/strict');
const {chromium}=require('playwright');
const root=process.env.CONVERSATION_TEST_ROOT?path.resolve(process.env.CONVERSATION_TEST_ROOT):path.resolve(__dirname,'..'),index=fs.readFileSync(path.join(root,'index.html'),'utf8');
const view=index.slice(index.indexOf('<div id="view-conversation"'),index.indexOf('<!-- ══ TEACHER ══ -->'));
const style=index.match(/<style>([\s\S]*?)<\/style>/)[1];
const setup=`let currentUser={id:'11111111-1111-4111-8111-111111111111',role:'student',name:'Teste'};window.testCalls=[];function isTeacherPreview(){return false}function showView(){document.getElementById('view-conversation').classList.remove('hidden')}function switchStudentTab(){}function recordStudentUsageEvent(){}
const sbClient={from(table){let mode='select',single=false;const q={select(){return q},insert(){mode='insert';return q},update(){return q},eq(){return q},is(){return q},gte(){return q},order(){return q},limit(){return q},single(){single=true;return q},maybeSingle(){single=true;return q},then(resolve,reject){return Promise.resolve({data:mode==='insert'?{id:crypto.randomUUID()}:single?null:[],error:null}).then(resolve,reject)}};return q},functions:{invoke:async(name,args)=>{testCalls.push({name,body:args.body});await new Promise(r=>setTimeout(r,50));return {data:name==='conversation-ai'?{reply:'That sounds interesting. What do you enjoy about it?',corrections:[],vocabulary:[]}:{enabled:false},error:null}}}};`;
const fixture=`<!doctype html><html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${style}</style><link rel="stylesheet" href="/assets/conversation-practice.css">${view}<script>${setup}</script><script src="/assets/conversation-practice.js"></script></html>`;
const server=http.createServer((req,res)=>{if(req.url==='/'){res.setHeader('content-type','text/html;charset=utf-8');return res.end(fixture)}const file=path.resolve(root,'.'+req.url);if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.statusCode=404;return res.end()}res.setHeader('content-type',file.endsWith('.js')?'text/javascript':'text/css');res.end(fs.readFileSync(file));});
test('mobile text chat renders every X-Ray correction and optional vocabulary',{timeout:60000},async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});try{const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(`http://127.0.0.1:${server.address().port}/`);await page.evaluate(()=>openConversationPractice());await page.locator('#conversation-start').tap();
for(let i=0;i<5;i++){await page.locator('#conversation-input').fill('I enjoy learning English and watching movies.');await page.locator('#conversation-send').tap();await page.waitForFunction(()=>!document.getElementById('conversation-input').disabled);}
assert.equal(await page.evaluate(()=>testCalls.filter(c=>c.body.action==='chat').length),5);assert.equal(await page.locator('.conversation-message.user').count(),5);
const geometry=()=>page.locator('#conversation-send').evaluate(e=>({top:e.getBoundingClientRect().top,bottom:e.getBoundingClientRect().bottom,viewport:innerHeight,scrollHeight:document.documentElement.scrollHeight}));console.log(JSON.stringify({normal:await geometry()}));
await page.setViewportSize({width:390,height:380});await page.locator('#conversation-input').fill('My favorite movie is a comedy.');await page.locator('#conversation-send').tap();await page.waitForFunction(()=>!document.getElementById('conversation-input').disabled);assert.equal(await page.evaluate(()=>testCalls.filter(c=>c.body.action==='chat').length),6);console.log(JSON.stringify({shortViewport:await geometry(),textSends:6,pageErrors:errors}));
await page.evaluate(()=>{
  const corrections=[['I want learn','I want to learn'],['She go','She goes'],['Yesterday I eat','Yesterday I ate'],['good in play','good at playing'],['I have 20 years','I am 20 years old'],['make homework','do homework'],['depend of','depend on']].map(([original,corrected])=>({original,corrected,explanation:'Use the natural English structure.'}));
  sbClient.functions.invoke=async()=>({data:{reply:'What do you enjoy studying?',corrections,vocabulary:[{original:'saudade',english:'missing someone'}]},error:null});
});
await page.locator('#conversation-input').fill('I want learn. She go. Yesterday I eat. good in play. I have 20 years. make homework. depend of. saudade.');
await page.locator('#conversation-send').tap();await page.waitForFunction(()=>!document.getElementById('conversation-input').disabled);
const latest=page.locator('.conversation-message.assistant').last();
assert.equal(await latest.locator('.conversation-feedback-title').first().innerText(),'X-Ray Corrections');
assert.equal(await latest.locator('.conversation-correction-item').count(),7);
assert.equal(await latest.locator('.original').first().innerText(),'✕ I want learn');
assert.equal(await latest.locator('.corrected').first().innerText(),'✓ I want to learn');
assert.match(await latest.locator('.conversation-correction-explanation').first().innerText(),/^→ /);
assert.equal(await latest.locator('.conversation-vocabulary-item').first().textContent(),'• saudade → missing someone');
await page.evaluate(()=>sbClient.functions.invoke=async()=>({data:{reply:'That sounds fun. Which movie did you watch?',corrections:[],vocabulary:[]},error:null}));
await page.locator('#conversation-input').fill('I watched a movie with my family.');await page.locator('#conversation-send').tap();await page.waitForFunction(()=>!document.getElementById('conversation-input').disabled);
assert.equal(await page.locator('.conversation-message.assistant').last().locator('.conversation-feedback').count(),0);
assert.deepEqual(errors,[]);
}finally{await browser.close();await new Promise(r=>server.close(r));}});
