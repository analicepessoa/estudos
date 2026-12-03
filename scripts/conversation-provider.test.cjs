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
test('all real corrections from the latest message survive without a two-item cap',async()=>{
  const {parseTutorResult}=await provider();
  const latest='Yesterday I go home. I want learn English. I am good in play games.';
  const corrections=[
    {original:'I have 20 years',corrected:'I am 20 years old',explanation:'Use be for age.'},
    {original:'Yesterday I go',corrected:'Yesterday I went',explanation:'Use past tense with yesterday.'},
    {original:'I want learn',corrected:'I want to learn',explanation:'Use to after want.'},
    {original:'good in play',corrected:'good at playing',explanation:'Use at followed by an -ing form.'},
  ];
  const result=parseTutorResult(JSON.stringify({...valid,corrections}),latest);
  assert.deepEqual(result.corrections.map(x=>x.original),['Yesterday I go','I want learn','good in play']);
});
test('obvious keyboard typos alone produce no correction block data',async()=>{
  const {parseTutorResult}=await provider();
  for(const [original,corrected] of [['probally','probably'],['wich','which'],['opitions','options'],['sistem','system'],["did'nt","didn't"]]){
    const result=parseTutorResult(JSON.stringify({...valid,corrections:[{original,corrected,explanation:'Spelling.'}]}),'I wrote '+original+'.');assert.deepEqual(result.corrections,[]);
  }
});
test('grammar and meaning-changing corrections survive typo filtering',async()=>{
  const {parseTutorResult}=await provider();const latest='She probally like music. I saw a wich.';
  const corrections=[{original:'She probally like',corrected:'She probably likes',explanation:'Use likes with she.'},{original:'a wich',corrected:'a witch',explanation:'Witch names the character you mean.'}];
  assert.equal(parseTutorResult(JSON.stringify({...valid,corrections}),latest).corrections.length,2);
});
test('vocabulary includes only current Portuguese words or false-friend excerpts',async()=>{
  const {parseTutorResult}=await provider();const result=parseTutorResult(JSON.stringify({...valid,vocabulary:[{original:'saudade',english:'missing someone'},{original:'pretend',english:'intend'}]}),'I pretend to travel next year.');assert.deepEqual(result.vocabulary,[{original:'pretend',english:'intend'}]);
});
test('natural messages keep feedback empty and provider receives current-turn filtering',async()=>{
  const {GroqProvider}=await provider();
  const req={systemPrompt:'Tutor',messages:[{role:'user',content:'Yesterday I go home.'},{role:'assistant',content:'What did you do at home?'},{role:'user',content:'I watched a movie with my family.'}]};
  await withFetch(async()=>success({...valid,corrections:[{original:'Yesterday I go',corrected:'Yesterday I went',explanation:'Past tense.'}]}),async()=>{const result=await new GroqProvider('test','existing-model').chat(req);assert.deepEqual(result.corrections,[]);});
});
test('spoken feedback includes all real errors from the current utterance',async()=>{
  const {parseUtteranceAnalysis}=await provider();const corrections=[{original:'I want learn',corrected:'I want to learn',explanation:'Use to.'},{original:'she like',corrected:'she likes',explanation:'Agreement.'},{original:'good in play',corrected:'good at playing',explanation:'Use at and -ing.'}];
  assert.equal(parseUtteranceAnalysis(JSON.stringify({hasImportantCorrection:true,corrections}),'I want learn; she like games; good in play.').corrections.length,3);
  assert.deepEqual(parseUtteranceAnalysis(JSON.stringify({hasImportantCorrection:true,corrections}),'I enjoy cooking.'),{hasImportantCorrection:false,corrections:[]});
});
test('per-turn corrections and vocabulary are not silently truncated after five items',async()=>{
  const {parseTutorResult,parseUtteranceAnalysis}=await provider();
  const corrections=Array.from({length:7},(_,i)=>({original:`error${i}`,corrected:`natural phrase ${i}`,explanation:'Use the natural structure.'}));
  const vocabulary=Array.from({length:7},(_,i)=>({original:`palavra${i}`,english:`word ${i}`}));
  const latest=corrections.map(x=>x.original).concat(vocabulary.map(x=>x.original)).join(' ');
  const result=parseTutorResult(JSON.stringify({...valid,corrections,vocabulary}),latest);
  assert.equal(result.corrections.length,7);assert.equal(result.vocabulary.length,7);
  assert.equal(parseUtteranceAnalysis(JSON.stringify({hasImportantCorrection:true,corrections}),latest).corrections.length,7);
});
test('meaning-changing apostrophes, decimals and commas are not discarded',async()=>{
  const {parseTutorResult}=await provider();const corrections=[{original:'were happy',corrected:"we're happy",explanation:'Use we are for the intended subject and tense.'},{original:'35',corrected:'3.5',explanation:'The decimal changes the quantity.'},{original:"Let's eat grandma",corrected:"Let's eat, grandma",explanation:'The comma shows that you are addressing grandma.'}];
  assert.equal(parseTutorResult(JSON.stringify({...valid,corrections}),"were happy about 35. Let's eat grandma.").corrections.length,3);
});
test('report participation counts sentences, ignores greetings and never counts tutor turns',async()=>{
  const {substantiveSentenceCount}=await import(moduleUrl(path.join(root,'supabase/functions/_shared/conversation-request.ts')));
  const source=fs.readFileSync(path.join(root,'assets/conversation-practice.js'),'utf8');const start=source.indexOf('  function substantiveSentenceCount('),end=source.indexOf('  function hideTextEvaluation',start);
  const countInClient=require('node:vm').runInNewContext(source.slice(start,end)+'; substantiveSentenceCount;');
  const cases=[
    [[],0],[[{role:'user',content:"Hi! Hello. Yes. No. Ok. I'm fine."}],0],
    [[{role:'assistant',content:'I live in Brazil. I enjoy learning English. I work at a school. I like listening to music. My favorite color is blue.'}],0],
    [[{role:'user',content:'I live in Brazil. I enjoy learning English. I work at a school. I like listening to music. My favorite color is blue.'}],5],
    [[{role:'user',content:'yes yes yes yes. hi hello hey ok.'}],0],
  ];for(const [messages,expected] of cases){assert.equal(substantiveSentenceCount(messages),expected);assert.equal(countInClient(messages),expected);}
});
test('report validation preserves early turns beyond the chat 18-message window',async()=>{
  const {validatedReportMessages}=await import(moduleUrl(path.join(root,'supabase/functions/_shared/conversation-request.ts')));
  const messages=Array.from({length:30},(_,i)=>({role:i%2?'user':'assistant',content:'This is substantive message number '+i+'.'}));
  const result=validatedReportMessages(messages);assert.equal(result.length,30);assert.equal(result[0].content,messages[0].content);
  assert.equal(validatedReportMessages(Array.from({length:201},()=>messages[0])),null);
  assert.equal(validatedReportMessages([{role:'system',content:'Invalid role'}]),null);
});
test('report provider does not call the AI for fewer than five substantive sentences',async()=>{
  const {GroqProvider}=await provider();let calls=0;await withFetch(async()=>{calls++;throw Error('Must not call API');},async()=>assert.rejects(new GroqProvider('test','model').generateConversationReport({systemPrompt:'Report',messages:[{role:'user',content:'Hello.'}]}),e=>e.code==='INSUFFICIENT_CONVERSATION'&&e.message.startsWith('A conversa foi muito curta')));assert.equal(calls,0);
});
test('report groups at most two actual student examples per pattern and retains three practice sentences',async()=>{
  const {parseConversationReport,GroqProvider}=await provider();
  const messages=[{role:'user',content:'Yesterday I go to school. Yesterday I eat at home. Yesterday I see a movie. I want learn more English. I work in a school.'},{role:'assistant',content:'I has an apple.'}];
  const make=(original,corrected,pattern)=>({original,corrected,pattern,explanation:'Use a estrutura adequada.'});
  const report={grammar:['Tempos verbais','Infinitivo'],vocabulary:['Ampliar expressões de rotina.'],communication:['Você apresentou sua rotina com clareza.'],importantCorrections:[make('Yesterday I go','Yesterday I went','Tempos verbais'),make('Yesterday I eat','Yesterday I ate','Tempos verbais'),make('Yesterday I see','Yesterday I saw','Tempos verbais'),make('I want learn','I want to learn','Infinitivo'),make('I has an apple','I have an apple','Concordância')],newUsefulExpressions:['I went to school yesterday.','I ate lunch at home.','I want to learn English.'],suggestedPractice:'Pratique o passado e o infinitivo com to.'};
  const result=parseConversationReport(JSON.stringify(report),messages);assert.equal(result.importantCorrections.length,3);assert.equal(result.newUsefulExpressions.length,3);assert.ok(result.importantCorrections.every(c=>c.pattern));
  await withFetch(async(_,options)=>{const body=JSON.parse(options.body);assert.equal(body.messages.length,messages.length+1);return success(report);},async()=>assert.equal((await new GroqProvider('test','model').generateConversationReport({systemPrompt:'Relatório em português',messages})).importantCorrections.length,3));
  assert.throws(()=>parseConversationReport(JSON.stringify({...report,newUsefulExpressions:['Only one.']}),messages),e=>e.code==='INVALID_AI_RESPONSE');
});
