const fs=require('fs'),path=require('path'),http=require('http'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
async function main(){
 const server=http.createServer((req,res)=>{let pathname=decodeURIComponent(req.url.split('?')[0]);if(pathname==='/')pathname='/index.html';const file=path.resolve(root,'.'+pathname);if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||fs.statSync(file).isDirectory()){res.statusCode=404;return res.end();}res.setHeader('Content-Type',({'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.webp':'image/webp','.png':'image/png','.mp3':'audio/mpeg'})[path.extname(file)]||'application/octet-stream');const bytes=fs.readFileSync(file),range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);if(range){const start=Number(range[1]),end=range[2]?Math.min(Number(range[2]),bytes.length-1):bytes.length-1;res.statusCode=206;res.setHeader('Content-Range',`bytes ${start}-${end}/${bytes.length}`);res.setHeader('Accept-Ranges','bytes');return res.end(bytes.subarray(start,end+1));}res.end(bytes);});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--autoplay-policy=no-user-gesture-required']});
 try{
  const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});const page=await context.newPage();page.setDefaultTimeout(10000);
  const base=`http://127.0.0.1:${server.address().port}`;
  await page.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
  await page.addInitScript(()=>{Date.now=()=>Date.parse('2027-01-21T23:00:00-03:00')});
  await page.goto(base,{waitUntil:'domcontentloaded'});
  await page.evaluate(async()=>{currentUser={id:'fixture',role:'student',name:'Aluno fictício',turma:'other',unlockedFases:[],xp:0};for(let el=document.getElementById('stab-leitura');el;el=el.parentElement){el.classList.remove('hidden');if(getComputedStyle(el).display==='none')el.style.display='block';}await renderReadingLibrary()});
  await page.locator('#metamorphosis-library .reading-book-card').waitFor();
  assert.ok((await page.locator('.n84-vacation').innerText()).includes('21/01/2027'));
  assert.equal(await page.locator('[data-n84-open="4"]').isDisabled(),true);
  await page.locator('#reading-library .n84-book [data-n84-open="1"]').click();
  const audio=page.locator('#n84-recording');await audio.waitFor();
  await audio.evaluate(el=>el.play());await page.waitForFunction(()=>!document.querySelector('#n84-recording').paused);
  const timing=JSON.parse(fs.readFileSync(path.join(root,'livros/1984/app/audio/week1-timings.json'))).timings.find(item=>item[1]>60&&item[2]-item[1]>.15);
  await audio.evaluate(el=>el.pause());await audio.evaluate((el,item)=>{el.currentTime=(item[1]+item[2])/2;},timing);
  try{await page.waitForFunction(index=>Boolean(document.querySelector(`.n84-sentence.n84-speaking [data-n84-index="${index}"]`)),timing[0]);}
  catch(error){console.error('Audio diagnostics:',await page.evaluate(()=>({status:document.getElementById('n84-audio-status')?.textContent,words:document.querySelectorAll('.n84-word').length,time:document.querySelector('#n84-recording')?.currentTime,active:document.querySelector('.n84-speaking')?.dataset.n84Index})),timing);throw error;}
  assert.ok(await page.locator('.n84-sentence.n84-speaking .n84-word').count()>1,'a complete sentence is highlighted');
  assert.equal(await page.locator('.n84-word.n84-speaking').count(),0,'individual words are not highlighted');
  await page.locator('.n84-sentence.n84-speaking').scrollIntoViewIfNeeded();
  await page.screenshot({path:path.join(root,'outputs/1984-sentence-mobile.png')});
  await page.locator('#reading-overlay').evaluate(el=>el.scrollTop=600);
  const positions=await page.evaluate(()=>({audio:document.querySelector('.n84-audio').getBoundingClientRect().top,bar:document.querySelector('.reading-topbar').getBoundingClientRect().bottom}));
  assert.ok(positions.audio>=positions.bar-5&&positions.audio<positions.bar+30,'audio player remains accessible while reading');
  await page.locator('[data-n84-stop]').click();assert.equal(await audio.evaluate(el=>el.paused&&el.currentTime===0),true);
  await page.evaluate(()=>closeReadingBook());
  await page.locator('#metamorphosis-library .reading-book-card').waitFor();
  await page.evaluate(()=>openReadingBook(1));await page.locator('#reading-overlay:not(.hidden)').waitFor();
  await page.evaluate(()=>renderReadingPart(0));
  const word=page.locator('.reading-dictionary-word[data-reading-word="gregor"]').first();await word.click();
  await page.locator('#reading-dictionary-dialog[open]').waitFor();
  await page.waitForFunction(()=>document.querySelector('#reading-dictionary-definition')?.textContent.includes('protagonista'));
  await page.keyboard.press('Escape');assert.equal(await word.evaluate(el=>document.activeElement===el),true);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  assert.equal(await page.evaluate(()=>readingAccessState(Date.parse('2027-01-22T00:00:00-03:00')).expired),true);
  await page.evaluate(async()=>{closeReadingBook();Date.now=()=>Date.parse('2027-01-22T00:00:00-03:00');await renderReadingLibrary()});
  assert.equal(await page.locator('#reading-library [data-n84-open="1"]').isDisabled(),true,'1984 expires after 21 January');
  console.log('PASS: both books, holiday deadline, locked fourth week and Metamorphosis dictionary on mobile.');
 }finally{await browser.close();await new Promise(r=>server.close(r));}
}
main().catch(e=>{console.error(e);process.exitCode=1});
