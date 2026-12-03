const assert=require('node:assert/strict'),test=require('node:test'),fs=require('fs'),vm=require('vm'),path=require('path');
const root=path.resolve(__dirname,'..');
const weeks=[1,2,3,4,5,6].map(n=>JSON.parse(fs.readFileSync(path.join(root,`livros/1984/app/week${n}_app_content.json`))));
const dictionary=JSON.parse(fs.readFileSync(path.join(root,'livros/1984/app/dictionary.json')));
test('all reading words have offline meanings and all illustration paths exist',()=>{
 for(const {week:w} of weeks){
  const text=w.chapter_opening.intro+' '+w.story.paragraphs.join(' ')+' '+w.end_of_chapter.join(' ');
  for(const word of text.toLowerCase().match(/[a-z]+(?:['’][a-z]+)*/g))assert.ok(dictionary[word.replace(/’/g,"'")],word);
  for(const asset of [w.chapter_opening.asset,w.story.secondary_illustration.asset])assert.ok(fs.existsSync(path.join(root,'livros/1984/app',asset)),asset);
 }
});
test('all Metamorphosis story words have offline dictionary meanings',()=>{
 for(let n=1;n<=6;n++){
  const story=JSON.parse(fs.readFileSync(path.join(root,`livros/a metamorfose/week${n}_app_content.json`))).week.story;
  for(const word of story.join(' ').toLowerCase().match(/[a-z]+(?:['’][a-z]+)*/g))assert.ok(dictionary[word.replace(/’/g,"'")],`week ${n}: ${word}`);
 }
});
test('narration timings match the chapter and stay in reading order',()=>{
 for(let n=1;n<=3;n++){
  const w=weeks[n-1].week,text=[w.chapter_opening.intro,...w.story.paragraphs,...w.end_of_chapter].join(' ');
  const count=text.match(/[A-Za-z]+(?:['’][A-Za-z]+)*/g).length;
  const data=JSON.parse(fs.readFileSync(path.join(root,`livros/1984/app/audio/week${n}-timings.json`)));
  assert.equal(data.week,n);assert.equal(data.wordCount,count);assert.equal(data.matched,data.timings.length);
  assert.ok(data.matched/count>.85,`week ${n}: insufficient word alignment`);
  let previousIndex=-1,previousStart=-1;
  for(const [index,start,end] of data.timings){assert.ok(index>previousIndex&&index<count);assert.ok(start>=previousStart&&end>start&&end<=data.duration+.5);previousIndex=index;previousStart=start;}
  assert.ok(fs.statSync(path.join(root,`livros/1984/app/audio/week${n}-complete.mp3`)).size>100000);
 }
});
test('all multiple choice, grammar, sequencing and reflection answer keys are consistent',()=>{
 for(const {week:w} of weeks){
  for(const q of w.quick_check)assert.ok((q.options||[true,false]).includes(q.answer));
  for(const group of Object.values(w.language_check)){
   for(const q of group.questions||[]){const options=q.options||q.question.match(/([A-Za-z]+) \/ ([A-Za-z]+)/)?.slice(1);assert.ok(options?.includes(q.answer),q.question);}
   if(group.order_items){assert.deepEqual([...group.answer].sort(),group.order_items.map(i=>i.id).sort());}
  }
  for(const q of [w.orwells_question,w.second_reflection])assert.ok(q.options.includes(q.preferred_answer));
  assert.equal(w.optional_classroom_mission.writing.blocking,false);
 }
});
test('reader and integration scripts parse',()=>{
 new vm.Script(fs.readFileSync(path.join(root,'assets/reading/reader-1984.js'),'utf8'));
 const files=['index.html'];
 if(fs.existsSync(path.join(root,'scratch/release-1984/index.html')))files.push('scratch/release-1984/index.html');
 for(const file of files){
  const html=fs.readFileSync(path.join(root,file),'utf8');assert.ok(html.includes('assets/reading/reader-1984.js?v=149'));
  for(const m of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g))if(!m[1].includes('src=')&&m[2].trim())new vm.Script(m[2]);
 }
});
