// Actual server handler; Auth, database and signer transports are simulated. No privileged key or production writes.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {stripTypeScriptTypes}=require('node:module');
const source=fs.readFileSync(path.resolve(__dirname,'../supabase/functions/_shared/ask-kookie-media-handler.ts'),'utf8');
const handlerModule=import('data:text/javascript;base64,'+Buffer.from(stripTypeScriptTypes(source,{mode:'transform'})).toString('base64'));
const id='11111111-1111-4111-8111-111111111111';
async function fixture(options={}){
  const {createAskKookieMediaHandler}=await handlerModule,calls=[];
  const env={SUPABASE_URL:'https://project.supabase.co',SUPABASE_ANON_KEY:'public-test-key',SUPABASE_SERVICE_ROLE_KEY:'server-only-test-key'};
  const episode={id,status:'published',video_url:'storage:published/video.mp4',thumbnail_url:'storage:published/thumb.webp',captions_url:'storage:published/captions.vtt',...options.episode};
  const handler=createAskKookieMediaHandler({env:key=>env[key],createClient(url,key,config){calls.push({key,config});
    if(key==='public-test-key')return {auth:{getUser:async token=>{if(!options.authError)assert.equal(token,'valid-test-token');return options.authError?{error:{message:'Invalid token'}}:{data:{user:{id:'real-authenticated-user'}}};}},from(table){assert.equal(table,'ask_kookie_episodes');const q={select(fields){calls.push({fields});return q},eq(field,value){assert.equal(field,'id');assert.equal(value,id);return q},maybeSingle:async()=>({data:options.hidden?null:episode,error:options.lookupError?{message:'Cannot check access'}:null})};return q}};
    return {storage:{from(bucket){assert.equal(bucket,'ask-kookie');return {createSignedUrl:async(file,seconds)=>{calls.push({file,seconds});return options.signError?{error:{status:400}}:{data:{signedUrl:options.badOrigin?'https://other.invalid/file':'https://project.supabase.co/storage/v1/object/sign/ask-kookie/'+file+'?token=temporary-test-token'}};}}}}};
  }});
  const request=(body={episodeId:id,kind:'video'},authorization='Bearer valid-test-token')=>new Request('https://edge.invalid/ask-kookie-media',{method:'POST',headers:authorization?{Authorization:authorization}:{},body:JSON.stringify(body)});
  return {handler,request,calls};
}
test('rejects missing/invalid login before any privileged signing client is created',async()=>{
  for(const missing of [true,false]){const f=await fixture({authError:!missing});const r=await f.handler(f.request(undefined,missing?'':'Bearer invalid'));assert.equal(r.status,401);assert.ok(!f.calls.some(c=>c.key==='server-only-test-key'));}
});
test('a draft or inaccessible episode hidden by caller RLS cannot be signed',async()=>{
  const f=await fixture({hidden:true});const r=await f.handler(f.request());assert.equal(r.status,403);assert.ok(!f.calls.some(c=>c.key==='server-only-test-key'));
});
test('published media is signed only from the authorized row, with no-store response',async()=>{
  for(const [kind,file] of [['video','published/video.mp4'],['thumbnail','published/thumb.webp'],['captions','published/captions.vtt']]){
    const f=await fixture();const r=await f.handler(f.request({episodeId:id,kind}));assert.equal(r.status,200);assert.match(r.headers.get('cache-control'),/no-store/);const payload=await r.json();assert.equal(payload.expiresIn,3600);assert.ok(payload.signedUrl.includes(file));assert.equal(f.calls[0].config.global.headers.Authorization,'Bearer valid-test-token');assert.ok(!f.calls.find(c=>c.key==='server-only-test-key').config.global);assert.ok(f.calls.some(c=>c.file===file&&c.seconds===3600));assert.ok(!JSON.stringify(payload).includes('server-only-test-key'));
  }
});
test('authorized teacher preview can sign the draft exposed by existing episode RLS',async()=>{
  const f=await fixture({episode:{status:'draft'}});assert.equal((await f.handler(f.request())).status,200);
});
test('arbitrary client paths, buckets, unsupported media and traversal are rejected',async()=>{
  for(const body of [{episodeId:id,kind:'video',path:'private/other.mp4'},{episodeId:id,kind:'video',bucket:'other'},{episodeId:id,kind:'__proto__'},{episodeId:'not-a-uuid',kind:'video'}]){const f=await fixture();assert.equal((await f.handler(f.request(body))).status,400);assert.equal(f.calls.length,0);}
  for(const value of ['storage:../private.mp4','https://external.invalid/video.mp4','']){const f=await fixture({episode:{video_url:value}});assert.equal((await f.handler(f.request())).status,404);assert.ok(!f.calls.some(c=>c.key==='server-only-test-key'));}
});
test('lookup and signing failures never return a URL or raw service error',async()=>{
  for(const options of [{lookupError:true},{signError:true},{badOrigin:true}]){const f=await fixture(options);const r=await f.handler(f.request());assert.ok(r.status>=500);const payload=await r.json();assert.match(payload.error.code,/^AK_MEDIA_/);assert.equal(payload.signedUrl,undefined);}
});
