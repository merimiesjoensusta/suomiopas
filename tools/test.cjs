const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root=path.join(__dirname,'..');
const page = fs.readFileSync(path.join(root,'index.html'),'utf8');
const data = page.match(/id="lexicon" type="application\/json">(.*?)<\/script>/s)[1];
const records = JSON.parse(data);
assert.equal(records.length,352);
assert.equal(records.filter(x=>x.core).length,46);
assert.ok(records.every(x=>x.fi && x.en.length && x.ru.length));
const store={};
const nodes = new Map();
const element = sel => {
 if(!nodes.has(sel)) nodes.set(sel,{value:'',innerHTML:'',textContent:'',setAttribute(){},addEventListener(){},focus(){},showModal(){this.open=true},close(){this.open=false}});
 return nodes.get(sel);
};
element('#lexicon').textContent=data;
const supportData = page.match(/id="learning-help" type="application\/json">(.*?)<\/script>/s)[1];
const learning = JSON.parse(supportData);
element('#learning-help').textContent = supportData;
const used = records.flatMap(item => [item.examples[0], ...item.rections.map(r => r.fi)]).filter(Boolean);
assert.deepEqual([...new Set(used.filter(sentence => !learning.sentences[sentence]))], []);
assert.ok(Object.values(learning.quiz).every(h => h.en.includes('___') && h.ru.includes('___') && h.hintEn && h.hintRu));

const context=vm.createContext({
 document:{querySelector:element,querySelectorAll:()=>[],documentElement:{dataset:{}}},
 navigator:{},location:{hash:'',protocol:'file:'},window:{addEventListener(){}},matchMedia:()=>({matches:false}),
 setInterval:()=>{}, localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=v;},removeItem:k=>delete store[k]},assert
});
vm.runInContext(page.match(/<script>([\s\S]*?)<\/script>/)[1],context);
vm.runInContext(`
assert.ok(welcome.open);
assert.match(main.innerHTML,/Sanastot/);
setLanguage('en');
filters.sanastot.search='database';
renderResults(false);
assert.match(query('#entries').innerHTML,/tietokanta/);
setLanguage('ru');
filters.sanastot.search='база данных';
renderResults(false);
assert.match(query('#entries').innerHTML,/tietokanta/);
location.hash='#rektiot'; route();
assert.equal(query('#result-count').textContent,'46 tulosta');
filters.rektiot.pattern='Mihin?'; filters.rektiot.translation=false;
renderResults(true);
assert.doesNotMatch(query('#entries').innerHTML,/lang="ru"/);
location.hash='#kortit'; route();
assert.ok(cards.deck.length > 100);
cards.flipped=true; renderCards();
assert.match(main.innerHTML,/aria-pressed="true"/);
cards.deck = [{item:byId.get('osallistua')}];
cards.index=0;
cards.flipped=true;
renderCards();
assert.match(main.innerHTML,/Osallistun verkkoluennolle/);
assert.match(main.innerHTML,/Я участвую в онлайн-лекции/);
setLanguage('en');
assert.match(main.innerHTML,/attending an online lecture/);
setLanguage('ru');
const selected=cards.deck[0].item.id;
updateStats(selected,{known:true});
location.hash='#harjoitukset'; route();
for (const kind of Object.keys(kinds)) {
 buildQuiz(kind,'');
 assert.equal(quiz.questions.length,10);
 for (const q of quiz.questions) {
  assert.equal(new Set(q.options).size,4);
  assert.ok(q.options.includes(q.answer));
 }
}
assert.ok(examples.every(example => learningHelp.quiz[example[2]]));
buildQuiz('rektio','');
renderQuiz();
assert.match(main.innerHTML,/Käännä lause/);
assert.match(main.innerHTML,/Vinkki/);
assert.match(main.innerHTML,/lang="ru"/);
const first=quiz.questions[0];
answer(first.options.findIndex(o=>o!==first.answer));
assert.equal(statsFor(first.id).errors,1);
assert.equal(statsFor(first.id).due,true);
assert.match(main.innerHTML,/Väärin/);
location.hash='#kertaus'; route();
assert.match(main.innerHTML,/Harjoittele virheitä/);
assert.match(main.innerHTML,new RegExp(first.id));
assert.equal(JSON.parse(localStorage.getItem(key)).language,'ru');
assert.equal(JSON.parse(localStorage.getItem(key)).progress[selected].known,true);
buildQuiz('sekoitus','',true);
assert.equal(quiz.questions.length,1);
assert.equal(quiz.questions[0].id,first.id);
`,context);
console.log('Passed: all 352 bilingual records and 46 core items, onboarding, bilingual search, filters, all five quiz modes, error tracking, review and progress persistence.');
vm.runInContext(`
assert.equal(new Set(examItems.map(item=>item.topic)).size,7);
assert.equal(new Set(examItems.map(item=>item.format)).size,6);
assert.ok([...examItems,...trainingItems].every(item=>examTranslationByItem.get(item)?.length===3));
assert.ok(examItems.filter(examObjective).every(item=>examCorrect(item,item.model)));
assert.ok(examCorrect(examItems[13],' Huomenna   minun täytyy palauttaa tehtävä. '));
assert.ok(!examCorrect(examItems[2],'Työnantajan kanssa'));
location.hash='#koetreenit'; route();
assert.match(main.innerHTML,/Harjoituskoe/);
for(const topic of examTopics.keys()){
 examStart('practice',topic); renderExam();
 assert.match(main.innerHTML,/Vinkki/);
 assert.match(main.innerHTML,/Käännä tehtävä/);
}
examStart('exam');
assert.equal(examClock(),'90:00');
renderExam();
assert.doesNotMatch(main.innerHTML,/Vinkki|Käännä tehtävä|Esimerkkivastaus/);
assert.match(main.innerHTML,/Aminan suunnitelma/);
examRun.responses[0]='<img src=x>'; examRun.index=1; saveExam();
assert.equal(loadExam().index,1);
assert.equal(loadExam().questions.length,25);
assert.equal(loadExam().responses[0],'<img src=x>');
examRun.deadline=Date.now()-1; renderExam();
assert.match(main.innerHTML,/Koeaika päättyi/);
assert.match(main.innerHTML,/&lt;img/);
assert.equal(loadExam().finished,true);
`, context);
console.log('Exam coverage, translations, practice, answer validation, persistence and deadline passed.');
vm.runInContext(`
screen='kortit';
for (const language of ['en','ru','uk']) {
 setLanguage(language);
 cards.topic=''; cards.onlyMistakes=false; cards.mode='kaikki'; buildDeck();
 assert.equal(cards.deck.length,352);
 assert.equal(new Set(cards.deck.map(c=>c.item.id)).size,352);
 for (const direction of ['fi','translation']) {
  cards.direction=direction;
  for (const item of entries) {
   cards.deck=[{item}]; cards.index=0; cards.flipped=false; renderCards();
   assert.doesNotMatch(main.innerHTML,/class="card-example"|class="card-pattern"/);
   cards.flipped=true; renderCards();
   assert.ok(main.innerHTML.includes(esc(item.examples[0])),item.id+' Finnish example');
   assert.ok(learningHelp.sentences[item.examples[0]][language].trim(),item.id+' '+language);
   assert.ok(main.innerHTML.includes(esc(learningHelp.sentences[item.examples[0]][language])),item.id+' translated example');
   assert.ok(main.innerHTML.includes(esc(translation(item))),item.id+' word translation');
   if(item.cardPattern) assert.ok(main.innerHTML.includes(esc(item.cardPattern)),item.id+' pattern');
   else assert.doesNotMatch(main.innerHTML,/class="card-pattern"/);
   assert.doesNotMatch(main.innerHTML,/undefined|\\[object Object\\]/);
  }
 }
 cards.mode='rektiot'; cards.direction='fi'; buildDeck();
 assert.equal(cards.deck.length,49);
 for(let i=0;i<cards.deck.length;i++) {
  cards.index=i; cards.flipped=true; renderCards();
  const {item,r}=cards.deck[i];
  assert.ok(main.innerHTML.includes(esc(r.pattern)),item.id+' core pattern');
  assert.ok(main.innerHTML.includes(esc(r.fi)),item.id+' core example');
  assert.ok(main.innerHTML.includes(esc(learningHelp.sentences[r.fi][language])),item.id+' translated core example');
 }
}
assert.equal(entries.filter(item=>item.cardPattern).length,126);
cards.mode='kesken'; buildDeck();
assert.ok(cards.deck.every(c=>!statsFor(c.item.id).known));
cards.mode='kaikki'; cards.onlyMistakes=true; buildDeck();
assert.ok(cards.deck.every(c=>statsFor(c.item.id).due));
`,context);
console.log('Card audit passed: 352 entries × 3 languages × 2 directions; all 126 usage patterns; 49 core rection cards × 3 languages; no answers leaked on front; learned/error filters preserved.');

vm.runInContext(`
assert.equal(nominalWords.length,35);
assert.equal(grammarData.originalKeys.length,24);
assert.equal(grammarData.gaps.length,24);
assert.equal(new Set(grammarBank.map(q=>q.id)).size,grammarBank.length);
assert.ok(entries.every(w=>w.phrase.fi));
assert.ok(examRecords.every(q=>q.lexemeIds.every(id=>byId.has(id))));
for(const key of grammarData.originalKeys){
 const word=byId.get(key);
 assert.ok(grammarById.has('base:'+key+':'+word.morphology.sourceForm),key);
}
assert.equal(byId.get('tavoite').morphology.forms['sg.gen'][0],'tavoitteen');
assert.equal(byId.get('opintopiste').morphology.forms['sg.gen'][0],'opintopisteen');
assert.equal(byId.get('tyytymätön').morphology.forms['pl.par'][0],'tyytymättömiä');
assert.equal(byId.get('kieli').morphology.type,'kieli');
assert.ok(!byId.get('moodle').morphology.forms['pl.par']);
assert.ok(gramCorrect(grammarById.get('class-2'),'avainta'));
assert.ok(gramCorrect(grammarById.get('class-2'),'avaimen'));
assert.ok(!gramCorrect(grammarById.get('extra-3'),'avainta'));
assert.ok(!gramCorrect(grammarById.get('class-1'),'kysymyksen'));
assert.ok(gramCorrect(grammarById.get('class-7'),'  kansainvälistä   vierasta. '));
assert.ok(!gramCorrect(grammarById.get('class-7'),'kansainvalista vierasta'));
for(const q of grammarBank){
 assert.ok(q.lexemeIds.every(id=>byId.has(id)),q.id);
 assert.ok(q.tags.length&&q.primaryTags.length,q.id);
 assert.ok(grammarData.rules[q.ruleId],q.id);
 for(const a of q.answers)assert.ok(gramCorrect(q,a),q.id);
 const options=grammarOptions(q);
 assert.ok(options.length>=2,q.id);
 assert.equal(options.filter(a=>gramCorrect(q,a)).length,1,q.id);
 assert.equal(new Set(options).size,options.length,q.id);
 assert.ok(['fi','en','ru','uk'].every(l=>q.text[l]?.trim()),q.id);
}
for(const language of ['en','ru','uk']){
 state.language=language;screen='nominit';grammarRun=null;renderGrammar();
 assert.match(main.innerHTML,/Perusmuoto/);
 for(const mode of Object.keys(grammarModes))for(const format of ['input','choice']){
  grammarFilter={mode,type:'',tag:'',format,selection:'balanced'};startGrammar();
  assert.equal(grammarRun.questions.length,10);
  assert.equal(new Set(grammarRun.questions.map(q=>q.id)).size,10);
  renderGrammar();assert.doesNotMatch(main.innerHTML,/undefined|NaN/);
  const q=grammarRun.questions[0];checkGrammar(q.answers[0]);
  const before=grammarProgress.questions[q.id].attempts;
  checkGrammar(q.answers[0]);assert.equal(grammarProgress.questions[q.id].attempts,before);
  assert.match(main.innerHTML,/Oikein/);
 }
 for(const w of nominalWords)assert.doesNotMatch(morphHTML(w),/undefined|NaN/);
}
const sample=grammarById.get('class-1');
grammarProgress={version:2,questions:{},tags:{}};
recordGrammar(sample,'kysymyksen');assert.ok(grammarProgress.questions[sample.id].due);
recordGrammar(sample,'kysymykseen',true);assert.ok(grammarProgress.questions[sample.id].due);
recordGrammar(sample,'kysymykseen');recordGrammar(sample,'kysymykseen');assert.equal(grammarProgress.questions[sample.id].due,false);
assert.equal(grammarProgress.tags.Illatiivi.attempts,4);
assert.equal(grammarProgress.tags.Illatiivi.errors,1);
assert.equal(grammarProgress.tags.Illatiivi.assisted,1);
assert.equal(grammarProgress.tags.Illatiivi.independent,2);
assert.ok(grammarWeight({...sample,id:'new'})>0);
const grammarSaved=loadGrammar();assert.equal(grammarSaved.questions['class-1'].attempts,4);
examStart('practice','mixed');assert.equal(examQuestions().length,10);
assert.equal(new Set(examQuestions().map(q=>q.topic)).size,7);
examStart('exam');assert.equal(examQuestions().length,25);
assert.equal(examClock(),'90:00');
assert.ok(examQuestions().every(validExamRecord));
examRun.responses=examRun.questions.map(q=>q.model);
examRun.finished=true;recordExamResults();
const counts=JSON.stringify(grammarProgress);recordExamResults();assert.equal(JSON.stringify(grammarProgress),counts);
renderExam();assert.match(main.innerHTML,/Kertaa virheet/);
const legacy={mode:'exam',responses:Array(21).fill(''),index:2,deadline:Date.now()+1000,checked:[],finished:false};
localStorage.setItem(examStorageKey,JSON.stringify(legacy));
assert.equal(loadExam().questions.length,21);assert.equal(loadExam().index,2);
var consoleResult={entries:entries.length,nominals:nominalWords.length,questions:grammarBank.length,sourcePairs:grammarData.originalKeys.length,gaps:grammarData.gaps.length};
`,context);
console.log('V2 tests passed:',vm.runInContext('consoleResult',context));
