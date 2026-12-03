// Runs the actual TypeScript provider with Node 24's built-in transform; no network or production writes.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {stripTypeScriptTypes}=require('node:module');
const root=path.resolve(__dirname,'..'),cache=new Map();
const types=new Set(['AIProvider','ChatRequest','ChatResult','ConversationReport','ConversationReportRequest','TutorCorrection','TutorVocabulary','UtteranceAnalysisRequest','UtteranceAnalysisResult','TutorMessage']);
function moduleUrl(file){
  if(cache.has(file))return cache.get(file);
  let source=fs.readFileSync(file,'utf8');
  source=source.replace(/import\s*\{([\s\S]*?)\}\s*from\s*["']([^"']+)["'];/g,(_,bindings,target)=>{
    const values=bindings.split(',').map(x=>x.trim()).filter(x=>x&&!types.has(x));
    return values.length?`import {${values.join(',')}} from ${JSON.stringify(moduleUrl(path.resolve(path.dirname(file),target)))};`:'';
  });
  const js=stripTypeScriptTypes(source,{mode:'transform',sourceUrl:file});
  const url='data:text/javascript;base64,'+Buffer.from(js).toString('base64');cache.set(file,url);return url;
}
const provider=()=>import(moduleUrl(path.join(root,'supabase/functions/_shared/ai/groq.ts')));
const request={systemPrompt:'English tutor. Preserve the learner level.',messages:[{role:'user',content:'I enjoy music.'}]};
const valid={reply:'What kind of music do you enjoy?',corrections:[],vocabulary:[]};
const success=content=>Response.json({choices:[{message:{content:JSON.stringify(content)}}]});
const schemaFailure=()=>Response.json({error:{code:'json_validate_failed',message:"Generated JSON does not match the expected schema. missing properties: reply, corrections, vocabulary",failed_generation:'PRIVATE_GENERATION_DO_NOT_REPLAY'}},{status:400});
async function withFetch(fake,run){const original=global.fetch;global.fetch=fake;try{return await run();}finally{global.fetch=original;}}
test('existing request, prompt and response validation tests',async t=>{
  const cases=[];global.Deno={test:(name,fn)=>cases.push([name,fn])};
  try{await import(moduleUrl(path.join(root,'supabase/functions/conversation-ai/index_test.ts')));}finally{delete global.Deno;}
  for(const [name,fn] of cases)await t.test(name,fn);
});
test('normal success uses one strict request',async()=>{
  const {GroqProvider}=await provider();let calls=0;
  await withFetch(async(_,options)=>{calls++;assert.equal(JSON.parse(options.body).response_format.json_schema.strict,true);return success(valid);},async()=>assert.deepEqual(await new GroqProvider('test-key','existing-model').chat(request),valid));assert.equal(calls,1);
});
test('recorded schema failure retries once with the same history, model and deadline',async()=>{
  const {GroqProvider}=await provider();const calls=[];
  await withFetch(async(_,options)=>{calls.push({body:JSON.parse(options.body),signal:options.signal});return calls.length===1?schemaFailure():success(valid);},async()=>assert.deepEqual(await new GroqProvider('test-key','existing-model').chat(request),valid));
  assert.equal(calls.length,2);assert.equal(calls[0].signal,calls[1].signal);assert.equal(calls[1].body.model,'existing-model');assert.deepEqual(calls[1].body.messages.slice(1),request.messages);assert.equal(calls[1].body.temperature,0.2);assert.equal(calls[1].body.response_format.json_schema.strict,true);assert.match(calls[1].body.messages[0].content,/All three fields are mandatory/);assert.ok(!JSON.stringify(calls).includes('PRIVATE_GENERATION_DO_NOT_REPLAY'));
});
test('a repeated schema failure stops after two requests',async()=>{
  const {GroqProvider}=await provider();let calls=0;await withFetch(async()=>{calls++;return schemaFailure();},async()=>assert.rejects(new GroqProvider('test-key','existing-model').chat(request),e=>e.code==='GROQ_REQUEST_FAILED'));assert.equal(calls,2);
});
test('rate limits, authentication failures and unrelated 400s are not retried',async()=>{
  const {GroqProvider}=await provider();for(const status of [429,401,400,503]){let calls=0;await withFetch(async()=>{calls++;return Response.json({error:{message:'Another failure'}},{status});},async()=>assert.rejects(new GroqProvider('test-key','existing-model').chat(request)));assert.equal(calls,1);}
});
test('retry output is still validated; no fabricated reply is substituted',async()=>{
  const {GroqProvider}=await provider();let calls=0;await withFetch(async()=>++calls===1?schemaFailure():success({reply:'Hello'}),async()=>assert.rejects(new GroqProvider('test-key','existing-model').chat(request),e=>e.code==='INVALID_AI_RESPONSE'));assert.equal(calls,2);
});
test('abort during recovery preserves timeout handling',async()=>{
  const {GroqProvider}=await provider();let calls=0;await withFetch(async()=>{if(++calls===1)return schemaFailure();throw new DOMException('Deadline exceeded','AbortError');},async()=>assert.rejects(new GroqProvider('test-key','existing-model').chat(request),e=>e.code==='GROQ_TIMEOUT'));assert.equal(calls,2);
});
