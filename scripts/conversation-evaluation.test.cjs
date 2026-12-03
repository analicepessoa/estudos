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

test('end-of-session evaluation gates text and voice before any report API call',{timeout:90000},async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    const short='A conversa foi muito curta para gerar uma avaliação completa. Tente trocar pelo menos 5 frases completas na próxima sessão!';
    const five='I live in Brazil. I enjoy learning English. I work at a school. I like listening to music. My favorite color is blue.';
    async function open(live=false){
      await page.goto('http://127.0.0.1:'+server.address().port+'/');
      await page.evaluate(live=>{
        window.reportFailure=false;window.reportHold=false;window.reportRelease=null;
        window.fixtureReport={grammar:['Tempos verbais'],vocabulary:['Praticar expressões de rotina.'],communication:['Você apresentou sua rotina com clareza.'],importantCorrections:[{pattern:'Tempos verbais',original:'I enjoy learning English',corrected:'I enjoyed learning English',explanation:'Use o passado quando necessário no contexto.'}],newUsefulExpressions:['I went to school yesterday.','I enjoy learning new words.','I want to practice every day.'],suggestedPractice:'Pratique o passado e amplie expressões de rotina.'};
        const invoke=sbClient.functions.invoke;
        sbClient.functions.invoke=async(name,args)=>{
          if(args.body.action!=='generate_report')return invoke(name,args);
          testCalls.push({name,body:structuredClone(args.body)});
          if(reportHold)await new Promise(resolve=>reportRelease=resolve);
          return reportFailure?{error:{message:'Network failure'}}:{data:fixtureReport,error:null};
        };
        if(live)window.ConversationLiveClient={
          availability:async()=>({enabled:true,model:'fixture',maxSessionMinutes:10}),
          preparePlayback:async()=>{},connect:async options=>{window.emitTranscript=options.onTranscript;return {};},
          startMicrophone:async(_,options)=>options.onState('listening'),disconnect:async()=>{}
        };
        return openConversationPractice();
      },live);
      if(live){await page.locator('#conversation-live-mode').waitFor({state:'visible'});await page.locator('#conversation-live-mode').tap();}
      await page.locator('#conversation-start').tap();
    }
    async function send(text){await page.locator('#conversation-input').fill(text);await page.locator('#conversation-send').tap();await page.waitForFunction(()=>!document.getElementById('conversation-input').disabled);}
    const reports=()=>page.evaluate(()=>testCalls.filter(c=>c.body.action==='generate_report'));
    await open();await page.getByRole('button',{name:'Encerrar e Avaliar',exact:true}).tap();
    assert.equal(await page.locator('#conversation-text-report').innerText(),short);assert.equal((await reports()).length,0);
    await open();await send('Hello');await send('yes');await send("I'm fine");await page.getByRole('button',{name:'Encerrar e Avaliar',exact:true}).tap();
    assert.equal(await page.locator('#conversation-text-report').innerText(),short);assert.equal((await reports()).length,0);
    await open();for(let i=0;i<4;i++)await send('I enjoy learning new English words.');await page.getByRole('button',{name:'Encerrar e Avaliar',exact:true}).tap();
    assert.equal(await page.locator('#conversation-text-report').innerText(),short);assert.equal((await reports()).length,0);
    // Five sentences in one turn qualify, and duplicate ending cannot issue another report.
    await open();await send(five);await page.evaluate(()=>reportHold=true);await page.getByRole('button',{name:'Encerrar e Avaliar',exact:true}).tap();
    await page.waitForFunction(()=>Boolean(reportRelease));await page.evaluate(()=>finishTextConversation());assert.equal((await reports()).length,1);
    await page.evaluate(()=>{reportHold=false;reportRelease();});await page.waitForFunction(()=>document.getElementById('conversation-text-report').textContent.includes('1. Resumo Geral'));
    const headings=await page.locator('#conversation-text-report > section > strong').allTextContents();
    assert.deepEqual(headings,['1. Resumo Geral & Pontos Fortes','2. Mapa de Erros (Agrupados por Padrão)','3. O Que Ficou Faltando','4. Foco para a Próxima Sessão']);
    assert.equal(await page.locator('#conversation-text-report > section').last().locator('li').count(),3);
    // A session longer than the chat context window is sent in full; failure preserves that snapshot.
    await open();for(let i=0;i<10;i++)await send('I enjoy learning new English words number '+i+'.');
    await page.evaluate(()=>reportFailure=true);await page.getByRole('button',{name:'Encerrar e Avaliar',exact:true}).tap();
    await page.waitForFunction(()=>document.getElementById('conversation-text-report').textContent.includes('Não foi possível'));
    const first=(await reports())[0].body.messages;assert.equal(first.length,21);assert.ok(first.some(m=>m.content.includes('words number 0')));
    await page.evaluate(()=>reportFailure=false);await page.getByRole('button',{name:'Tentar avaliação novamente',exact:true}).tap();
    await page.waitForFunction(()=>document.getElementById('conversation-text-report').textContent.includes('1. Resumo Geral'));
    assert.deepEqual((await reports())[1].body.messages,first);
    // Voice transcripts use the same gate, excluding assistant speech.
    await open(true);await page.evaluate(()=>{
      emitTranscript({role:'assistant',content:'I live in Brazil. I enjoy learning English. I work at a school. I like listening to music. My favorite color is blue.',final:true});
      for(let i=0;i<4;i++)emitTranscript({role:'user',content:'I enjoy learning new English words.',final:true});
    });await page.locator('#conversation-live-end').tap();await page.waitForFunction(()=>document.getElementById('conversation-live-report').textContent.length>0);
    assert.equal(await page.locator('#conversation-live-report').innerText(),short);assert.equal((await reports()).length,0);
    await open(true);await page.evaluate(()=>{for(let i=0;i<5;i++)emitTranscript({role:'user',content:'I enjoy learning new English words.',final:true});});
    await page.locator('#conversation-live-end').tap();await page.waitForFunction(()=>document.getElementById('conversation-live-report').textContent.includes('1. Resumo Geral'));assert.equal((await reports()).length,1);
    assert.deepEqual(errors,[]);
  }finally{await browser.close();await new Promise(r=>server.close(r));}
});
