/* Real local MP4 playback with a simulated signed-URL transport; never writes production data. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=process.env.ASK_KOOKIE_TEST_ROOT?path.resolve(process.env.ASK_KOOKIE_TEST_ROOT):path.resolve(__dirname,'..');
const videoFile=path.resolve(__dirname,'../Ask Kookie/episode-01-do-does.mp4');
test('Android-sized real MP4: open, autoplay fallback, inline errors, retry and cancellation',{timeout:90000,skip:!fs.existsSync(videoFile)&&'Requires the teacher-provided local MP4; it is intentionally excluded from Git.'},async()=>{
  let mediaRequests=0;
  const fixture=`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/assets/ask-kookie/ask-kookie.css"><div id="ask-kookie-student"></div><script>
  let currentUser={id:'11111111-1111-4111-8111-111111111111',role:'student'};function isTeacherPreview(){return false}function isTeacherAdmin(){return false}
  window.signCalls=0;window.signError=false;window.badMedia=false;window.signDelay=250;window.badThumbnail=false;
  const episode={id:'published-one',episode_number:1,title:'DO ou DOES?',description:'Episódio real de teste',category:'Gramática',level:'Básico',status:'published',video_url:'storage:video.mp4',thumbnail_url:'',captions_url:'',duration_seconds:66};
  const sbClient={auth:{getUser:async()=>({data:{user:currentUser}})},from(table){let q={select(){return q},eq(){return q},order(){return q},range(){return q},abortSignal(){return q},then(resolve,reject){return Promise.resolve({data:table==='ask_kookie_episodes'?[{...episode,thumbnail_url:badThumbnail?'storage:missing-poster.webp':''}]:[],error:null}).then(resolve,reject)}};return q},functions:{invoke:async(name,{body})=>{if(name!=='ask-kookie-media'||body.episodeId!==episode.id||Object.keys(body).length!==2)throw Error('Unexpected media request');signCalls++;await new Promise(r=>setTimeout(r,signDelay));return signError||body.kind==='thumbnail'?{error:{context:new Response(JSON.stringify({error:{code:'AK_MEDIA_ACCESS'}}),{status:403})}}:{data:{signedUrl:'https://media.invalid'+(badMedia?'/missing.mp4':'/real.mp4')}}}}};
  </script><script src="/assets/ask-kookie/ask-kookie.js"></script></html>`;
  const server=http.createServer((req,res)=>{
    if(req.url==='/fixture'){res.setHeader('Content-Type','text/html;charset=utf-8');return res.end(fixture);}
    if(req.url==='/real.mp4'){
      mediaRequests++;const size=fs.statSync(videoFile).size,range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);let start=0,end=size-1;
      res.setHeader('Content-Type','video/mp4');res.setHeader('Accept-Ranges','bytes');
      if(range){start=Number(range[1]);end=range[2]?Math.min(Number(range[2]),end):end;res.statusCode=206;res.setHeader('Content-Range',`bytes ${start}-${end}/${size}`);}
      res.setHeader('Content-Length',end-start+1);const stream=fs.createReadStream(videoFile,{start,end});stream.pipe(res);res.on('close',()=>stream.destroy());return;
    }
    const file=path.resolve(root,'.'+req.url.split('?')[0]);
    if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.statusCode=404;return res.end();}
    res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':'image/webp');res.end(fs.readFileSync(file));
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
  try{
    browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'}),errors=[];
    await page.route('https://media.invalid/**',async route=>{try{const response=await route.fetch({url:'http://127.0.0.1:'+server.address().port+new URL(route.request().url()).pathname});await route.fulfill({response});}catch{await route.abort().catch(()=>{});}});
    page.on('pageerror',e=>errors.push(e.message));
    const open=async()=>{await page.goto(`http://127.0.0.1:${server.address().port}/fixture`);await page.evaluate(()=>AskKookie.openStudent());};
    const playing=()=>page.waitForFunction(()=>{const v=document.querySelector('#ak-player video');return v&&!v.paused&&v.currentTime>0.15&&v.readyState>=2&&!v.error;});
    await open();assert.equal(mediaRequests,0,'library must not download videos');
    await page.locator('#ak-episodes [data-ak-play]').first().tap();
    await page.locator('#ak-player video').waitFor({state:'visible'});
    assert.match(await page.locator('#ak-player video').getAttribute('poster'),/episode-01/,'poster is visible before signing completes');
    await playing();assert.ok(Math.abs(await page.locator('video').evaluate(v=>v.duration)-66.081156)<0.1);
    assert.equal(await page.locator('[data-ak-start]').isVisible(),false);
    assert.ok(await page.locator('#ak-player video').evaluate(v=>{const r=v.getBoundingClientRect();return r.height>=180&&r.top<innerHeight&&r.bottom>0;}),'video occupies visible space on mobile');
    await page.locator('[data-ak-close]').tap();assert.equal(await page.locator('#ak-player').isVisible(),false);
    // Simulate the mobile browser rejecting the initial asynchronous play, then accept an explicit tap.
    await open();await page.evaluate(()=>{const native=HTMLMediaElement.prototype.play;let block=true;HTMLMediaElement.prototype.play=function(){if(block){block=false;return Promise.reject(new DOMException('A user gesture is required','NotAllowedError'));}return native.call(this);};});
    await page.locator('#ak-episodes [data-ak-play]').first().tap();
    await page.waitForFunction(()=>document.querySelector('[data-ak-playback-status]').textContent.includes('Toque em Reproduzir'));
    await page.locator('[data-ak-start]').tap();await playing();
    // Signing failures are visible beside the player and retry obtains a fresh URL.
    await open();await page.evaluate(()=>signError=true);await page.locator('#ak-episodes [data-ak-play]').first().tap();
    await page.locator('[data-ak-retry]').waitFor({state:'visible'});assert.equal(await page.locator('[data-ak-playback-status]').getAttribute('data-error'),'true');
    await page.evaluate(()=>signError=false);await page.locator('[data-ak-retry]').tap();await playing();assert.equal(await page.evaluate(()=>signCalls),2);
    // A video HTTP failure offers retry as well, without resetting forms or changing the episode.
    await open();await page.evaluate(()=>badMedia=true);await page.locator('#ak-episodes [data-ak-play]').first().tap();await page.locator('[data-ak-retry]').waitFor({state:'visible'});
    await page.evaluate(()=>badMedia=false);await page.locator('[data-ak-retry]').tap();await playing();
    // Optional artwork failure must not block the signed video.
    await open();await page.evaluate(()=>badThumbnail=true);await page.locator('[data-ak-refresh]').tap();await page.waitForTimeout(350);await page.locator('#ak-episodes [data-ak-play]').first().tap();await playing();
    // Leaving while a URL is being signed must never start media in the background.
    await open();await page.evaluate(()=>signDelay=800);await page.locator('#ak-episodes [data-ak-play]').first().tap();await page.locator('[data-ak-close]').tap();await page.waitForTimeout(1000);
    assert.equal(await page.locator('video').getAttribute('src'),null);assert.equal(await page.locator('video').evaluate(v=>v.paused),true);
    assert.deepEqual(errors,[]);
  }finally{await browser?.close();await new Promise(r=>server.close(r));}
});
