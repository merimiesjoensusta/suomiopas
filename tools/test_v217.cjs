// Definition release: verify the actual built page and all question/answer transitions.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const root=path.join(__dirname,'..');
const page=fs.readFileSync(path.join(root,'index.html'),'utf8');
const lexData=page.match(/id="lexicon" type="application\/json">(.*?)<\/script>/s)[1];
const helpData=page.match(/id="learning-help" type="application\/json">(.*?)<\/script>/s)[1];
const records=JSON.parse(lexData), learning=JSON.parse(helpData), rows=learning.definitions.rows;
assert.equal(records.length,448);assert.equal(new Set(records.map(w=>w.id)).size,448);
assert.equal(rows.length,184);assert.deepEqual(learning.definitions.counts,{legacy:155,lesson:22,ai:7,total:184});
assert.equal(records.flatMap(w=>w.definitions).length,184);
assert.equal(new Set(rows.map(r=>r.questionId)).size,184);
assert.equal(new Set(rows.map(r=>r.text.trim().toLowerCase())).size,184);
assert.equal(learning.release.version,'2.1.10');assert.ok(fs.readFileSync(path.join(root,'sw.js'),'utf8').includes('v2.1.10-20261211'));
const source=fs.readFileSync(path.join(__dirname,'definitions_1012.tsv'),'utf8').trimEnd().split('\n').map(l=>l.split('|'));
for(const line of source){
 const [id,term,aliases,original,ru,en,uk,dru,den,duk,example,eru,een,euk,...hints]=line;
 const row=rows.find(r=>r.origin==='lesson'&&r.term===term);
 assert.ok(row,term);assert.equal(row.original,original);
 assert.deepEqual(row.originalTranslations,{ru:dru,en:den,uk:duk});
 const word=records.find(w=>w.id===row.id);assert.ok(word.topics.includes('Korkeakouluopinnot'));assert.ok(word.definitions.includes(original));
 assert.ok([...word.examples,...(word.definitionExamples||[])].includes(example));
 assert.deepEqual(learning.sentences[example],{ru:eru,en:een,uk:euk});
 for(const a of aliases.split(';').filter(Boolean))assert.ok(word.aliases.includes(a));
 assert.deepEqual(row.hints,{fi:hints[0],ru:hints[1],en:hints[2],uk:hints[3]});
}
const ai=fs.readFileSync(path.join(__dirname,'definitions_ai.tsv'),'utf8').trimEnd().split('\n').map(l=>l.split('|'));
for(const [id,original,ru,en,uk] of ai){const r=rows.find(x=>x.origin==='ai'&&x.id===id);assert.equal(r.original,original);assert.deepEqual(r.originalTranslations,{ru,en,uk});}
assert.equal(records.filter(w=>w.id==='esikoulu'||w.id==='esiopetus').length,1);
assert.equal(records.filter(w=>w.id==='lisensiaatti'||w.id==='lisensiaatin tutkinto').length,1);
assert.match(rows.find(r=>r.origin==='lesson'&&r.id==='lisensiaatti').hints.fi,/ei tarvitse/);
for(const r of rows){const w=records.find(x=>x.id===r.id);assert.ok(w&&w.definitions.includes(r.original));for(const l of ['ru','en','uk'])assert.ok(r.translations[l]&&r.originalTranslations[l]&&r.hints[l]);}
const nodes=new Map(),storage={};
function element(sel){if(!nodes.has(sel))nodes.set(sel,{value:'',innerHTML:'',textContent:'',events:{},setAttribute(){},addEventListener(type,fn){(this.events[type]??=[]).push(fn)},focus(){},showModal(){this.open=true},close(){this.open=false}});return nodes.get(sel);}
element('#lexicon').textContent=lexData;element('#learning-help').textContent=helpData;
const context=vm.createContext({document:{querySelector:element,querySelectorAll:()=>[],documentElement:{dataset:{}}},navigator:{},location:{hash:'',protocol:'file:'},window:{addEventListener(){}},matchMedia:()=>({matches:false}),setInterval:()=>{},localStorage:{getItem:k=>storage[k]??null,setItem:(k,v)=>{storage[k]=v},removeItem:k=>delete storage[k]},assert});
vm.runInContext(page.match(/<script>([\s\S]*?)<\/script>/)[1],context);
vm.runInContext(`
assert.equal(quizAvailable(DEF_KIND,''),184);assert.equal(quizAvailable('aukot',''),820);assert.equal(quizAvailable('verbi',''),501);assert.equal(quizAvailable(TWO_STAGE,''),487);
assert.equal(quizAvailable('kaannos',''),448);assert.equal(quizAvailable('rektio',''),464);
assert.ok(!topics.some(t=>t.includes('10.12')));assert.ok(topics.includes('Korkeakouluopinnot'));assert.match(topicOptions(''),/Korkeakoulusanasto/);
assert.equal(definitionPool('Tekoäly').filter(r=>r.origin==='ai').length,7);
screen='harjoitukset';quiz=null;renderQuiz();assert.match(main.innerHTML,/Yhdistä selitys ja sana/);assert.match(main.innerHTML,/Selitys → sana \\(8 vaihtoehtoa\\)/);assert.match(main.innerHTML,/Sana → selitys \\(4 vaihtoehtoa\\)/);
for(const size of [10,20,30])for(const direction of ['direct','reverse'])for(const topic of ['',...topics]){
 state.trainingSize=size;definitionDirection=direction;buildQuiz(DEF_KIND,topic);
 assert.equal(quiz.questions.length,Math.min(size,definitionPool(topic).length));assert.equal(new Set(quiz.questions.map(q=>q.questionId)).size,quiz.questions.length);
 for(const q of quiz.questions){assert.equal(new Set(q.options.map(normalize)).size,direction==='direct'?8:4);assert.ok(q.options.includes(q.answer));if(topic)assert.ok(byId.get(q.id).topics.includes(topic));}
}
let total=0;
for(const lang of ['ru','en','uk'])for(const direction of ['direct','reverse'])for(const r of definitionRows){
 const q=definitionQuestion(r,direction),count=direction==='direct'?8:4;
 assert.equal(q.options.length,count);assert.equal(new Set(q.options.map(normalize)).size,count);assert.equal(q.options.filter(v=>v===q.answer).length,1);
 assert.equal(q.answer,direction==='direct'?definitionTerm(r):r.text);
 for(const v of q.options){if(v===q.answer)continue;
  const others=definitionRows.filter(x=>(direction==='direct'?definitionTerm(x):x.text)===v);
  assert.ok(others.length&&others.every(x=>x.id!==r.id&&!r.exclude.includes(x.id)),r.questionId);
 }
 for(const isCorrect of [true,false]){
  state.language=lang;updateStats(r.id,{errors:0,streak:0,due:false});
  quiz={questions:[q],index:0,correct:0,selected:null,kind:DEF_KIND,topic:'',review:false,language:lang,hasTranslation:false};
  renderQuiz();assert.match(main.innerHTML,/Vinkki/);assert.match(main.innerHTML,/Käännä/);assert.ok(main.innerHTML.includes(esc(q.text)));assert.ok(main.innerHTML.includes(esc(r.hints[lang])));
  if(direction==='direct')assert.ok(main.innerHTML.includes(esc(r.translations[lang])));
  else assert.match(main.innerHTML,/Käännä vaihtoehdot/);
  answer(q.options.findIndex(x=>isCorrect?x===q.answer:x!==q.answer));
  assert.equal(quiz.correct,isCorrect?1:0);assert.equal(statsFor(r.id).errors,isCorrect?0:1);assert.equal(statsFor(r.id).due,!isCorrect);
  assert.match(main.innerHTML,isCorrect?/Oikein/:/feedback bad/);assert.ok(main.innerHTML.includes(esc(q.answer)));assert.match(main.innerHTML,/Näytä tulos/);
  answer(0);assert.equal(statsFor(r.id).errors,isCorrect?0:1);
  const previous=quiz.selected;setLanguage(lang==='ru'?'uk':'ru');assert.equal(quiz.selected,previous);
  total++;
 }
}
// Confirm the specifically requested near-confusable concepts appear together.
const pairs=[['yhteishaku','hakuaika'],['kandidaatin tutkinto','maisterin tutkinto'],['lisensiaatti','tohtorin tutkinto'],['korkeakoulututkinto','korkea-asteen koulutus'],['oppilaitos','oppivelvollisuus'],['ammattikorkeakoulu (amk)','ammattioppilaitos'],['ammatillinen perustutkinto','ylioppilastutkinto'],['esikoulu','varhaiskasvatus']];
for(const pair of pairs)for(const id of pair){const r=definitionByWord.get(id).find(x=>x.origin==='lesson');const other=pair.find(x=>x!==id);const acceptable=definitionByWord.get(other);for(const direction of ['direct','reverse']){const q=definitionQuestion(r,direction);assert.ok(acceptable.some(x=>q.options.includes(direction==='direct'?definitionTerm(x):x.text)),pair.join('/'));}}
// Existing review queue and specific definitions review use the same ID.
state.progress.clear();const first=definitionRows[0];updateStats(first.id,{errors:1,streak:0,due:true});state.language='ru';screen='kertaus';renderReview();assert.match(main.innerHTML,/Kertaa selitykset/);
assert.ok(definitionPool('',true).every(r=>r.id===first.id));definitionDirection='reverse';definitionBuild(DEF_KIND,'',true);assert.ok(quiz.questions.every(q=>q.id===first.id));
// Back side of cards and dictionary records carry exact original definitions and their translation.
for(const r of definitionRows){const w=byId.get(r.id);assert.ok(definitionDetails(w).includes(esc(r.original)));assert.ok(definitionDetails(w).includes(esc(r.originalTranslations.ru)));assert.ok(definitionCardDetails(w).includes(esc(r.original)));}
var totalScenarios=total;
`,context);
console.log('PASS v2.1.10: 184 source definitions, 22 lesson terms, 7 AI definitions; '+vm.runInContext('totalScenarios',context)+' question/answer scenarios, 8/4 choices, 3 languages, sizes, topics, priority distractors, duplicate safeguards, review and cards.');
