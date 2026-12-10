const fs=require('fs'),path=require('path'),http=require('http'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const fixture=`<!doctype html><html><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/assets/reading/reader-1984.css"><style>*{box-sizing:border-box}.hidden{display:none!important}body{margin:0;font:16px Arial}.reading-library{padding:16px;display:grid;gap:18px}.reading-week-row{display:flex;gap:14px;padding:16px;text-align:left}.reading-week-copy{display:grid;gap:8px}#reading-overlay{position:fixed;inset:0;overflow:auto;background:#131515;z-index:20}.reading-topbar{position:sticky;top:0;padding:12px;display:flex;justify-content:space-between}.reading-topbar-copy{display:grid}</style><div id="home-reading-title"></div><div id="home-reading-detail"></div><div id="home-reading-status"></div><div id="stab-leitura"><div id="reading-library"></div></div><div id="reading-overlay" class="hidden"><div class="reading-topbar"><button onclick="readingBack()">Voltar</button><div class="reading-topbar-copy"><strong id="reading-overlay-title"></strong><span id="reading-overlay-subtitle"></span></div><button onclick="closeReadingBook()">Fechar livro</button></div><div id="reading-content"></div></div><script>
Date.now=()=>Date.parse('2026-10-22T15:00:00-03:00');
let currentUser=JSON.parse(localStorage.getItem('_reading_fixture')||'null')||{id:'fixture-one',role:'student',name:'Aluno fictício',turma:'is08',xp:0,unlockedFases:Array.from({length:6},(_,i)=>'reading__metamorphosis_w'+(i+1)+'_complete')};
let DATABASE={turmas:{is08:{name:'Turma IS08/0008'},room_1781212946093:{name:'Turma IQ19/0013'},other:{name:'Outra turma'}}};
let readingDeadlineTimer=null,readingGateTimer=null;window.saves=0;window.events=[];window.audioPlayed=[];window.audioStopped=0;
function isTeacherPreview(){return Boolean(currentUser._preview)}function renderReadingLibrary(){}function closeReadingBook(){}function readingBack(){}function renderStudentHome(){}function setHomeStatus(id,state,label){document.getElementById(id).textContent=label}function stopReadingAudio(){}function claimXpReward(){return {amount:200}}function recordStudentUsageEvent(...args){window.events.push(args)}function saveStudentProgress(){window.saves++;localStorage.setItem('_reading_fixture',JSON.stringify(currentUser));return Promise.resolve(true)}window.speechSynthesis={cancel(){window.audioStopped++}};async function playTTS(text){window.audioPlayed.push(text);return {}}
</script><script src="/assets/reading/reader-1984.js"></script></html>`;
async function main(){
 const server=http.createServer((req,res)=>{
  if(req.url==='/fixture'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(fixture);}
  let file=path.resolve(root,'.'+decodeURIComponent(req.url.split('?')[0]));
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||fs.statSync(file).isDirectory()){res.statusCode=404;return res.end();}
  res.setHeader('Content-Type',({'.css':'text/css','.js':'text/javascript','.json':'application/json','.webp':'image/webp','.mp3':'audio/mpeg','.html':'text/html'})[path.extname(file)]||'application/octet-stream');const bytes=fs.readFileSync(file),range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);if(range){const start=Number(range[1]),end=range[2]?Math.min(Number(range[2]),bytes.length-1):bytes.length-1;res.statusCode=206;res.setHeader('Content-Range',`bytes ${start}-${end}/${bytes.length}`);res.setHeader('Accept-Ranges','bytes');return res.end(bytes.subarray(start,end+1));}res.end(bytes);
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--autoplay-policy=no-user-gesture-required']});
 try{
  const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'}),page=await context.newPage(),errors=[];
  page.setDefaultTimeout(5000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/fixture`);
  await page.locator('.n84-book').waitFor();
  assert.ok((await page.locator('.n84-book').innerText()).includes('Você teria coragem de pensar diferente?'));
  assert.equal(await page.locator('[data-n84-open="2"]').isDisabled(),true,'old book markers must not unlock new book');
  assert.equal(await page.locator('.n84-honours').innerText().then(t=>t.includes('Emiliana')),false);
  assert.ok((await page.locator('.n84-honours').innerText()).includes('Maria Eduarda'));
  await page.evaluate(()=>{const b=document.createElement('button');b.dataset.n84Open='2';document.body.append(b);b.click();b.remove()});
  assert.equal(await page.locator('#reading-overlay').isVisible(),false,'direct locked entry rejected');
  async function openWeek(n){await page.locator('#reading-library .reading-week-row[data-n84-open="'+n+'"]').click();await page.locator('.n84-story').first().waitFor();}
  await openWeek(1);
  assert.equal(await page.locator('.n84-question').count(),0);
  const book=JSON.parse(fs.readFileSync(path.join(root,'livros/1984/app/week1_app_content.json')));
  assert.deepEqual(await page.locator('.n84-story').allTextContents(),book.week.story.paragraphs);
  assert.ok(await page.locator('.n84-reader > p').nth(1).locator('.n84-sentence').count()>1,'a multi-sentence introduction is divided into separate sentences');
  const player=page.locator('#n84-recording');
  assert.ok((await player.getAttribute('src')).includes('week1-complete.mp3'));
  await page.waitForFunction(()=>Number.isFinite(document.querySelector('#n84-recording').duration));
  assert.ok(await player.evaluate(el=>el.duration>367&&el.duration<373),'combined recording has its full duration');
  await player.evaluate(el=>el.play());
  await page.waitForFunction(()=>!document.querySelector('#n84-recording').paused);
  await page.waitForFunction(()=>Boolean(document.querySelector('.n84-speaking')));
  await player.evaluate(el=>el.pause());assert.equal(await player.evaluate(el=>el.paused),true,'recorded audio can pause');
  await player.evaluate(el=>el.play());await page.waitForFunction(()=>!document.querySelector('#n84-recording').paused);
  await page.locator('[data-n84-stop]').click();
  assert.equal(await player.evaluate(el=>el.paused&&el.currentTime===0),true,'stop pauses and returns to start');
  const wordTiming=JSON.parse(fs.readFileSync(path.join(root,'livros/1984/app/audio/week1-timings.json'))).timings.find(x=>x[1]>45&&x[2]-x[1]>.15);
  await player.evaluate(el=>el.play());await page.waitForFunction(()=>Boolean(document.querySelector('.n84-sentence.n84-speaking')));await player.evaluate(el=>el.pause());
  await player.evaluate((el,t)=>{el.currentTime=(t[1]+t[2])/2;},wordTiming);
  await page.waitForFunction(index=>Boolean(document.querySelector(`.n84-sentence.n84-speaking [data-n84-index="${index}"]`)),wordTiming[0]);
  assert.ok(await page.locator('.n84-sentence.n84-speaking .n84-word').count()>1,'the entire sentence is highlighted');
  assert.equal(await page.locator('.n84-word.n84-speaking').count(),0,'individual words are not highlighted');
  const sentenceIndices=await page.locator('.n84-sentence.n84-speaking .n84-word').evaluateAll(elements=>elements.map(el=>Number(el.dataset.n84Index)));
  const sameSentence=JSON.parse(fs.readFileSync(path.join(root,'livros/1984/app/audio/week1-timings.json'))).timings.find(item=>item[0]!==wordTiming[0]&&sentenceIndices.includes(item[0]));
  assert.ok(sameSentence,'the selected sentence has another timed word');
  await page.evaluate(()=>window.selectedSentence=document.querySelector('.n84-sentence.n84-speaking'));
  await player.evaluate((el,t)=>new Promise(resolve=>{el.addEventListener('seeked',resolve,{once:true});el.currentTime=(t[1]+t[2])/2;}),sameSentence);
  assert.equal(await page.evaluate(()=>document.querySelector('.n84-sentence.n84-speaking')===window.selectedSentence),true,'highlight stays on the same sentence as narration moves between its words');
  await page.locator('[data-n84-stop]').click();
  assert.equal(await page.locator('.n84-speaking').count(),0,'stop removes the word highlight');
  await page.locator('#reading-overlay').evaluate(el=>el.scrollTop=500);
  const positions=await page.evaluate(()=>({audio:document.querySelector('.n84-audio').getBoundingClientRect().top,bar:document.querySelector('.reading-topbar').getBoundingClientRect().bottom}));
  assert.ok(positions.audio>=positions.bar-5&&positions.audio<positions.bar+30,'audio control stays below the top bar when scrolling');
  await page.locator('[data-n84-word="thoughtcrime"]').first().click();
  assert.ok((await page.locator('#n84-dictionary-meaning').innerText()).includes('crime de pensamento'));
  await page.screenshot({path:path.join(root,'outputs/1984-app-dictionary-mobile.png')});
  const scroll=await page.locator('#reading-overlay').evaluate(e=>e.scrollTop);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#reading-overlay').evaluate(e=>e.scrollTop),scroll);
  await player.evaluate(el=>el.play());
  await page.waitForFunction(()=>!document.querySelector('#n84-recording').paused);
  await page.evaluate(()=>window.previousRecording=document.querySelector('#n84-recording'));
  await page.getByRole('button',{name:'Fechar livro',exact:true}).click();
  assert.equal(await page.evaluate(()=>previousRecording.paused),true,'closing the reader stops the recording');
  await openWeek(1);await page.waitForTimeout(100);
  assert.equal(await page.locator('#reading-overlay').evaluate(e=>Math.round(e.scrollTop)),Math.round(scroll),'reading position restored');
  await page.locator('[data-n84-story-done]').click();
  await page.locator('[data-n84-next]').click();
  assert.ok((await page.locator('#n84-gate').innerText()).includes('Responda'));
  const answerLabel=value=>value===true?'True':value===false?'False':value;
  const quick0=page.locator('[data-question="quick_0"] [data-n84-answer]');
  const quick0Texts=await quick0.allTextContents(),quick0Correct=quick0Texts.indexOf(answerLabel(book.week.quick_check[0].answer)),quick0Wrong=quick0Texts.findIndex((text,i)=>i!==quick0Correct);
  await quick0.nth(quick0Wrong).click();
  assert.ok((await page.locator('.n84-feedback').first().innerText()).includes('Resposta registrada'));
  assert.equal(await quick0.nth(quick0Correct).isDisabled(),true,'an answer cannot be changed in the same attempt');
  await page.getByRole('button',{name:'Fechar livro',exact:true}).click();
  await page.locator('#reading-library .reading-week-row[data-n84-open="1"]').click();
  await page.locator('.n84-question').first().waitFor();
  assert.equal(await quick0.nth(quick0Wrong).getAttribute('aria-pressed'),'true','answers restored');
  assert.equal(await quick0.nth(quick0Correct).isDisabled(),true,'restored answer remains locked');
  for(let i=1;i<book.week.quick_check.length;i++){
   const buttons=page.locator(`[data-question="quick_${i}"] [data-n84-answer]`),texts=await buttons.allTextContents(),correct=texts.indexOf(answerLabel(book.week.quick_check[i].answer));
   await buttons.nth(i<4?texts.findIndex((text,index)=>index!==correct):correct).click();
  }
  await page.locator('[data-n84-next]').click();
  assert.ok((await page.locator('#n84-gate').innerText()).includes('Você acertou 4 de 8'));
  await page.getByRole('button',{name:'Revisar o capítulo e tentar novamente',exact:true}).click();
  await page.locator('.n84-story').first().waitFor();
  await page.locator('[data-n84-story-done]').click();
  async function finishStages(n,start=0){
   const w=JSON.parse(fs.readFileSync(path.join(root,`livros/1984/app/week${n}_app_content.json`))).week;
   const answers={};w.quick_check.forEach((q,i)=>answers['quick_'+i]=q.answer===true?'True':q.answer===false?'False':q.answer);
   for(const [key,g] of Object.entries(w.language_check)){
    (g.questions||[]).forEach((q,i)=>answers[key+'_'+i]=q.answer);
    (g.order_items||[]).forEach((item,i)=>answers[key+'_order_'+i]=g.order_items.find(x=>x.id===g.answer[i]).event);
    (g.answer_order||[]).forEach((item,i)=>answers[key+'_order_'+i]=item);
   }
   answers.orwell=w.orwells_question.options[0];answers.reflection=w.second_reflection.options[0];
   if(w.final_reflection)answers.final_reflection=w.final_reflection.options[0];
   for(let stage=start;stage<(w.final_reflection?7:6);stage++){
    for(const id of await page.locator('[data-question]').evaluateAll(els=>els.map(e=>e.dataset.question))){
     const buttons=page.locator(`[data-question="${id}"] [data-n84-answer]`),texts=await buttons.allTextContents();
     const index=texts.indexOf(answers[id]);assert.ok(index>=0,id);
     if(await buttons.nth(index).isDisabled())assert.equal(await buttons.nth(index).getAttribute('aria-pressed'),'true',`${id} keeps its recorded answer`);
     else await buttons.nth(index).click();
    }
    if(stage===5){
      await page.locator('#n84-optional-thoughts').fill('My thoughts about Winston.');
      assert.ok(await page.evaluate(()=>Object.values(JSON.parse(localStorage.getItem('ap_reading_1984_fixture-one_w1_answers_v1')||'{}')).includes('My thoughts about Winston.')));
    }
    await page.locator('[data-n84-next]').click();
   }
   await page.getByRole('heading',{name:'Capítulo concluído',exact:true}).waitFor();
  }
  await finishStages(1);
  assert.equal(await page.evaluate(()=>currentUser.xp),200);
  assert.ok(await page.evaluate(()=>events.some(event=>event[0]==='activity'&&event[1]==='1984 · Semana 1 · Pensamentos finais e conclusão'&&event[3].includes('My thoughts about Winston.'))),'final thoughts are recorded as a report activity');
  await page.getByRole('button',{name:'Voltar à biblioteca',exact:true}).click();
  await page.reload();await page.locator('.n84-book').waitFor();
  assert.equal(await page.locator('.reading-week-row[data-n84-open="2"]').isDisabled(),false);
  assert.equal(await page.locator('[data-n84-open="3"]').isDisabled(),true);
  await openWeek(1);await page.locator('[data-n84-story-done]').click();await finishStages(1);
  assert.equal(await page.evaluate(()=>currentUser.xp),200,'replay grants no duplicate XP');
  for(const n of [2,3,4,5,6]){
   await page.locator(`[data-n84-open="${n}"]`).last().click();await page.locator('.n84-story').first().waitFor();
   assert.equal(await page.locator('.n84-question').count(),0);
   if(n>=2&&n<=5){
    const second=page.locator('#n84-recording');assert.ok((await second.getAttribute('src')).includes(`week${n}-complete.mp3`));
    await page.waitForFunction(()=>Number.isFinite(document.querySelector('#n84-recording').duration));
    const duration=await second.evaluate(el=>el.duration);assert.ok(n===2?duration>538&&duration<542:n===3?duration>472&&duration<476:n===4?duration>524&&duration<528:duration>588&&duration<592,`week ${n} includes all three source files`);
    const allTimings=JSON.parse(fs.readFileSync(path.join(root,`livros/1984/app/audio/week${n}-timings.json`))).timings;
    const timing=allTimings.find(x=>x[1]>60&&x[2]-x[1]>.15);
    await second.evaluate(el=>el.play());await page.waitForFunction(()=>Boolean(document.querySelector('.n84-speaking')));await second.evaluate(el=>el.pause());
    await second.evaluate((el,t)=>{el.currentTime=(t[1]+t[2])/2;},timing);
    await page.waitForFunction(index=>Boolean(document.querySelector(`.n84-sentence.n84-speaking [data-n84-index="${index}"]`)),timing[0]);
    if(n===3||n===4||n===5){
     assert.notEqual(await page.locator('.n84-speaking').evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)','spoken sentence is visibly highlighted');
     await page.locator('.n84-speaking .n84-word').first().click();assert.equal(await page.locator('.n84-dictionary[open]').count(),1,'words in highlighted sentences still open the dictionary');await page.keyboard.press('Escape');
     for(const target of (n===3?[194,375]:n===4?[221,434]:[235,484])){
     const near=allTimings.filter(item=>item[2]-item[1]>.15).reduce((a,b)=>Math.abs(b[1]-target)<Math.abs(a[1]-target)?b:a);
     await second.evaluate((el,item)=>{el.currentTime=(item[1]+item[2])/2;},near);
     await page.waitForFunction(index=>Boolean(document.querySelector(`.n84-sentence.n84-speaking [data-n84-index="${index}"]`)),near[0]);
     assert.ok((await second.getAttribute('src')).includes(`week${n}-complete.mp3`),'source stays continuous across original parts');
    }}
    await page.locator('[data-n84-stop]').click();assert.equal(await second.evaluate(el=>el.paused&&el.currentTime===0),true);
   }
   if(n===6){
    await page.locator('[data-n84-audio]').click();
    assert.ok((await page.evaluate(()=>audioPlayed.at(-1))).length>100);
    await page.locator('[data-n84-pause]').click();assert.equal(await page.locator('[data-n84-pause]').innerText(),'Continuar');
    await page.locator('[data-n84-pause]').click();assert.equal(await page.locator('[data-n84-pause]').innerText(),'Pausar');
    await page.locator('[data-n84-stop]').click();assert.equal(await page.locator('[data-n84-audio]').isEnabled(),true);
   }
   await page.locator('[data-n84-story-done]').click();await finishStages(n);
  }
  assert.equal(await page.evaluate(()=>currentUser.xp),1200);
  assert.equal(await page.evaluate(()=>currentUser.unlockedFases.filter(x=>/^reading__metamorphosis/.test(x)).length),6,'old progress intact');
  assert.ok((await page.locator('.n84-reader').innerText()).includes('Livro concluído'));
  await page.getByRole('button',{name:'Voltar à biblioteca',exact:true}).click();
  await page.evaluate(async()=>{currentUser.turma='room_1781212946093';await renderReadingLibrary()});
  let honour=await page.locator('.n84-honours').innerText();assert.ok(honour.includes('Carlos')&&honour.includes('Emiliana')&&!honour.includes('Maria Eduarda'));
  await page.screenshot({path:path.join(root,'outputs/1984-app-library-mobile.png'),fullPage:true});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await page.evaluate(async()=>{currentUser.turma='other';await renderReadingLibrary()});
  assert.equal(await page.locator('.n84-honours').count(),0,'no recognition card in unconfirmed classrooms');
  await openWeek(1);
  const before=await page.evaluate(()=>saves);
  await page.evaluate(()=>{currentUser={id:'fixture-two',role:'student',name:'Outro fictício',turma:'other',xp:0,unlockedFases:[]}});
  await page.locator('[data-n84-story-done]').click();
  assert.equal(await page.evaluate(()=>saves),before,'account change cannot save previous reader progress');
  assert.equal(await page.locator('#reading-overlay').isVisible(),false);
  await page.evaluate(async()=>{currentUser={id:'fixture-teacher',role:'teacher',turma:'is08',_preview:true,unlockedFases:[],xp:0};await renderReadingLibrary()});
  const previewSaves=await page.evaluate(()=>saves);await openWeek(3);await page.locator('[data-n84-story-done]').click();await finishStages(3);
  assert.equal(await page.evaluate(()=>saves),previewSaves,'teacher preview has no student writes');
  assert.equal(await page.evaluate(()=>currentUser.xp),0);
  await context.setOffline(true);
  await page.getByRole('button',{name:'Voltar à biblioteca',exact:true}).click();await openWeek(1);
  await page.locator('[data-n84-word="winston"]').first().click();assert.ok((await page.locator('#n84-dictionary-meaning').innerText()).includes('protagonista'));
  assert.deepEqual(errors,[]);
  console.log('PASS: complete weeks 1–6; locked continuation; final reflection and sequencing; story first; locked answers; over-half threshold and review retry; chapter audio; optional writing; resume; unique XP; separate book progress; classroom honours; account isolation; teacher preview; offline dictionary; mobile layout.');
 }finally{await browser.close();await new Promise(r=>server.close(r));}
}
main().catch(e=>{console.error(e);process.exitCode=1});
