const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root=path.join(__dirname,'..');
const page = fs.readFileSync(path.join(root,'index.html'),'utf8');
const data = page.match(/id="lexicon" type="application\/json">(.*?)<\/script>/s)[1];
const records = JSON.parse(data);
assert.equal(records.length,448);
assert.equal(records.filter(x=>x.core).length,46);
assert.ok(records.every(x=>x.fi && x.en.length && x.ru.length));
const store={};
const nodes = new Map();
const element = sel => {
 if(!nodes.has(sel)) nodes.set(sel,{value:'',innerHTML:'',textContent:'',events:{},setAttribute(){},addEventListener(type,fn){(this.events[type]??=[]).push(fn)},focus(){},showModal(){this.open=true},close(){this.open=false}});
 return nodes.get(sel);
};
element('#lexicon').textContent=data;
const supportData = page.match(/id="learning-help" type="application\/json">(.*?)<\/script>/s)[1];
const learning = JSON.parse(supportData);
element('#learning-help').textContent = supportData;
const used = records.flatMap(item => [...item.examples, ...item.rections.map(r => r.fi)]).filter(Boolean);
assert.deepEqual([...new Set(used.filter(sentence => !learning.sentences[sentence]))], []);
assert.ok(Object.values(learning.quiz).every(h => ['en','ru','uk'].every(lang=>h[lang] && (h.fullTranslation || h[lang].includes('___')) && h['hint'+lang[0].toUpperCase()+lang.slice(1)])));

const context=vm.createContext({
 document:{querySelector:element,querySelectorAll:()=>[],documentElement:{dataset:{}}},
 navigator:{},location:{hash:'',protocol:'file:'},window:{addEventListener(){}},matchMedia:()=>({matches:false}),
 setInterval:()=>{}, localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=v;},removeItem:k=>delete store[k]},assert
});
vm.runInContext(page.match(/<script>([\s\S]*?)<\/script>/)[1],context);
vm.runInContext(`assert.equal(state.trainingSize,10); assert.equal(state.progress.size,0); assert.equal(Object.keys(grammarProgress.questions).length,0);`,context);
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
assert.equal(query('#result-count').textContent,'160 ilmausta · 220 rakennetta');
filters.rektiot.core=true;renderResults(true);assert.equal(query('#result-count').textContent,'46 ilmausta · 50 rakennetta');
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
  assert.equal(new Set(q.options).size,q.kind===DEF_KIND&&q.direction==='direct'?8:4);
  assert.ok(q.options.includes(q.answer));
 }
}
assert.ok(examples.every(example => learningHelp.quiz[example[6] || example[2]]));
assert.equal(quizAvailable('rektio',''),464);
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
console.log('Passed: all 448 multilingual records and 46 core items, onboarding, bilingual search, filters, all quiz modes, error tracking, review and progress persistence.');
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
 assert.equal(cards.deck.length,448);
 assert.equal(new Set(cards.deck.map(c=>c.item.id)).size,448);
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
 assert.equal(cards.deck.length,50);
 for(let i=0;i<cards.deck.length;i++) {
  cards.index=i; cards.flipped=true; renderCards();
  const {item,r}=cards.deck[i];
  assert.ok(main.innerHTML.includes(esc(r.pattern)),item.id+' core pattern');
  assert.ok(main.innerHTML.includes(esc(r.fi)),item.id+' core example');
  assert.ok(main.innerHTML.includes(esc(learningHelp.sentences[r.fi][language])),item.id+' translated core example');
 }
}
assert.equal(entries.filter(item=>item.cardPattern).length,160);
cards.mode='kesken'; buildDeck();
assert.ok(cards.deck.every(c=>!statsFor(c.item.id).known));
cards.mode='kaikki'; cards.onlyMistakes=true; buildDeck();
assert.ok(cards.deck.every(c=>statsFor(c.item.id).due));
`,context);
console.log('Card audit passed: 448 entries × 3 languages × 2 directions; all 160 usage patterns; 50 core rection cards × 3 languages; no answers leaked on front; learned/error filters preserved.');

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

const cultureSource=JSON.parse(fs.readFileSync(path.join(__dirname,'culture-sources.json'),'utf8'));
assert.equal(cultureSource.sheets.length,5);
assert.ok(cultureSource.sheets.every(s=>s.questions.length===12));
const allSourceIds=new Set(cultureSource.sheets.flatMap(s=>s.questions.flat()));
assert.deepEqual([...allSourceIds].sort(),learning.culture.lexemeIds.slice().sort());
assert.equal(learning.culture.added.length,87);
assert.equal(learning.culture.lexemeIds.length,95);
assert.equal(records.length-learning.culture.added.length,361);
assert.equal(new Set(records.map(w=>w.id.normalize('NFC').toLocaleLowerCase('fi'))).size,records.length);
assert.ok(learning.culture.added.every(id=>allSourceIds.has(id)));
const release=JSON.parse(fs.readFileSync(path.join(__dirname,'release.json'),'utf8'));
assert.deepEqual(learning.release,release);
assert.match(page,/class="app-version"[^>]*>v2\.1\.10 · 11\.12\.2026<\/small>/);
assert.ok(fs.readFileSync(path.join(root,'sw.js'),'utf8').includes(':v'+release.version+'-'+release.date.replaceAll('-','')));
assert.doesNotMatch(page,/__VERSION__|__RELEASE_DATE__|__LEXICON__|__APP__/);

vm.runInContext(`
assert.equal(learningHelp.culture.questions.length,16);
for(const id of learningHelp.culture.added){
 const w=byId.get(id);
 for(const lang of ['en','ru','uk'])assert.ok(w[lang][0]&&w.phrase[lang]&&learningHelp.sentences[w.examples[0]][lang],id+' '+lang);
 assert.ok(w.definitions[0]&&w.topics.includes(learningHelp.culture.topic),id);
 if(w.cardPattern)assert.ok(w.rections.length,id);
}
const clickAction=action=>{
 const target={dataset:{action},closest(){return this;}};
 for(const fn of query('#main').events.click)fn({target});
};
for(const size of [10,20,30]){
 setTrainingSize(size);
 assert.equal(JSON.parse(localStorage.getItem(key)).trainingSize,size);
 for(const language of ['en','ru','uk']){
  state.language=language;
  for(const topic of ['',learningHelp.culture.topic])for(const kind of Object.keys(kinds)){
   buildQuiz(kind,topic);
   assert.equal(quiz.questions.length,Math.min(size,quizAvailable(kind,topic)),language+' '+topic+' '+kind);
   assert.equal(new Set(quiz.questions.map(q=>q.questionId||q.kind+':'+q.text)).size,quiz.questions.length);
   if(kind==='sekoitus')assert.equal(new Set(quiz.questions.map(q=>q.id)).size,quiz.questions.length);
   for(const q of quiz.questions){assert.equal(new Set(q.options).size,q.kind===DEF_KIND&&q.direction==='direct'?8:4);assert.ok(q.options.includes(q.answer));}
  }
 }
 screen='nominit';
 for(const mode of Object.keys(grammarModes))for(const format of ['input','choice']){
  grammarFilter={mode,type:'',tag:'',format,selection:'balanced'};
  startGrammar();
  assert.equal(grammarRun.questions.length,Math.min(size,filteredGrammarPool().length));
  assert.equal(new Set(grammarRun.questions.map(q=>q.id)).size,grammarRun.questions.length);
 }
 clickAction('gram-original');assert.equal(grammarRun.questions.length,24);
 clickAction('gram-gaps');assert.equal(grammarRun.questions.length,8);
 examStart('practice','mixed');assert.equal(examQuestions().length,size);
 assert.equal(new Set(examQuestions().map(q=>q.id)).size,size);
 assert.equal(new Set(examQuestions().map(q=>q.topic)).size,7);
 for(let topic=0;topic<7;topic++){
  examStart('practice',topic);
  assert.equal(examQuestions().length,Math.min(size,examPracticeAvailable(topic)));
  assert.equal(new Set(examQuestions().map(q=>q.id)).size,examQuestions().length);
 }
 examStart('exam');assert.equal(examQuestions().length,25);
 assert.equal(new Set(examQuestions().map(q=>q.id)).size,25);
 renderExam();assert.doesNotMatch(main.innerHTML,/Vinkki|Käännä tehtävä/);
}
assert.equal(cleanWordProgress({trainingSize:30,progress:{}}).trainingSize,30);
assert.equal(cleanWordProgress({progress:{}}).trainingSize,10);
for(const value of [-1,0,9,40,Infinity,'30',null])assert.equal(validTrainingSize(value),10);
screen='harjoitukset';quiz=null;query('#quiz-kind').value='aukot';query('#quiz-topic').value=learningHelp.culture.topic;
const sizeTarget={id:'',dataset:{trainingSize:''},value:'30'};
for(const fn of query('#main').events.change)fn({target:sizeTarget});
assert.equal(state.trainingSize,30);
assert.match(query('#quiz-availability').textContent,/Harjoitus: 30 tehtävää/);
assert.ok(quizAvailable('aukot',learningHelp.culture.topic)>95);
assert.ok(query('#quiz-availability').textContent.includes('Valinnassa on '+quizAvailable('aukot',learningHelp.culture.topic)+' tehtävää.'));
assert.match(trainingCountText(8),/Harjoitus: 8 tehtävää.*ei toisteta/);
screen='koetreenit';examRun=null;query('#exam-topic').value='4';updateTrainingAvailability();
assert.match(query('#exam-availability').textContent,/Harjoitus: 30/);
assert.match(query('#mixed-title').textContent,/30/);
screen='sanastot';filters.sanastot.topic=learningHelp.culture.topic;filters.sanastot.search='';renderDictionary(false);
assert.equal(filters.sanastot.topic,learningHelp.culture.topic);
assert.equal(query('#result-count').textContent,'95 tulosta');
assert.match(query('#culture-source').innerHTML,/RyhmäRenki/);
filters.sanastot.search='здравый смысл';state.language='ru';renderResults(false);assert.match(query('#entries').innerHTML,/maalaisjärki/);
state.language='uk';filters.sanastot.search='ткацький';renderResults(false);assert.match(query('#entries').innerHTML,/kangaspuut/);
state.language='en';filters.sanastot.search='speaking clock';renderResults(false);assert.match(query('#entries').innerHTML,/Neiti Aika/);
setTrainingSize(30);
`,context);
// Re-run startup in a new JavaScript realm using the same browser storage.
const reloaded=vm.createContext({document:context.document,navigator:{},location:{hash:'',protocol:'file:'},window:{addEventListener(){}},matchMedia:()=>({matches:false}),setInterval:()=>{},localStorage:context.localStorage,assert});
vm.runInContext(page.match(/<script>([\s\S]*?)<\/script>/)[1],reloaded);
vm.runInContext(`assert.equal(state.trainingSize,30);assert.ok(state.progress.size>0);`,reloaded);
console.log('V2.1 tests passed: 5 sheets / 60 source questions, 87 new + 8 reused entries, 16 context tasks, all 10/20/30 modes, no duplicates, fixed 24/8/25 sets, stored preference, backup migration and embedded release version.');

// Every new question must expose the same translation/hint controls as the original bank.
vm.runInContext(`
assert.equal(learningHelp.rektio.questions.length,230);
assert.equal(new Set(learningHelp.rektio.questions.map(q=>q[6])).size,230);
assert.equal(new Set(learningHelp.rektio.questions.map(q=>q[0])).size,46);
assert.equal(quizAvailable('rektio',''),464);
screen='harjoitukset';
const hints={en:'hintEn',ru:'hintRu',uk:'hintUk'};
for(const language of ['en','ru','uk']){
 state.language=language;
 for(const [id,kind,text,answer,alternatives,explanation,questionId] of learningHelp.rektio.questions){
  const q={id,kind,text,answer,options:[answer,...alternatives.split('|')],explanation,questionId};
  const help=learningHelp.quiz[questionId];
  assert.ok(byId.has(id));
  assert.equal(new Set(q.options).size,4);
  assert.ok(help[language].includes('___'));
  assert.ok(help[hints[language]].trim());
  assert.ok(help.completed[language].trim());
  assert.ok(!help.completed[language].includes('___'));
  assert.doesNotMatch(text,/\\[\\d+\\]/);
  quiz={questions:[q],index:0,correct:0,selected:null,language,hasTranslation:false};
  renderQuiz();
  assert.match(main.innerHTML,/Käännä lause/);
  assert.match(main.innerHTML,/Vinkki/);
  assert.ok(main.innerHTML.includes(esc(help[language])));
  assert.ok(main.innerHTML.includes(esc(help[hints[language]])));
  assert.ok(!main.innerHTML.includes(esc(help.completed[language])));
  for(const response of [q.answer,q.options[1]]){
   quiz.selected=response;renderQuiz();
   assert.match(main.innerHTML,/Käännä lause/);
   assert.doesNotMatch(main.innerHTML,/Vinkki/);
   assert.ok(main.innerHTML.includes(esc(help.completed[language])));
   assert.ok(main.innerHTML.includes(esc(q.explanation)));
  }
 }
}
// Same prompt, different noun: completion must not collide after removing visible numbers.
assert.equal(learningHelp.quiz['rektio-bank-136'].completed.ru,'Наша работа направлена на улучшение.');
assert.equal(learningHelp.quiz['rektio-bank-140'].completed.ru,'Наша работа направлена на успех.');
assert.equal(learningHelp.quiz['rektio-bank-140'].completed.en,'Our work is aimed at success.');
assert.equal(learningHelp.quiz['rektio-bank-140'].completed.uk,'Наша робота спрямована на успіх.');
assert.equal(learningHelp.quiz['rektio-bank-094'].en,'I want to get onto ___.');
assert.equal(learningHelp.quiz['rektio-bank-168'].completed.ru,'Я не обращаюсь за поддержкой.');
const lastQuiz=quiz, lastQuestion=quiz.questions[0], savedAnswer=quiz.selected;
for(const lang of ['ru','uk','en']){
 setLanguage(lang);
 assert.equal(quiz,lastQuiz);
 assert.equal(quiz.questions[0],lastQuestion);
 assert.equal(quiz.selected,savedAnswer);
 assert.equal(quiz.language,lang);
 assert.ok(main.innerHTML.includes(esc(learningHelp.quiz[lastQuestion.questionId].completed[lang])));
}
buildQuiz('kaannos','');setLanguage('ru');assert.equal(quiz,null);
`,context);
console.log('V2.1.2 passed: all 230 new questions × 3 languages before/correct/incorrect answer, expanded 464-question pool, stable IDs, no number leaks, full sentence translations and in-session language switching.');

// Full dictionary coverage, including secondary examples and all 230 supplementary
// rection sentences. The controls are exercised for every new task in every language.
const crypto = require('node:crypto');
const sourceKey = s => crypto.createHash('sha256').update(s).digest('hex').slice(0,16);
const canonicalId=id=>learning.revision.merges[id]||id;
const sourceSentences = new Set(records.flatMap(item=>[...item.examples,...(item.definitionExamples||[]),...item.rections.map(r=>r.fi)]).filter(Boolean));
const practice=learning.practice;
assert.equal(practice.dictionaryEntries,439);
assert.equal(practice.verbEntries,156);
assert.equal(practice.dictionarySentences,468);
assert.deepEqual(practice.counts,{aukot:695,verbi:412});
assert.equal(practice.questions.length,1107);
assert.equal(new Set(practice.questions.map(q=>q[6])).size,1107);
const decemberCoverage=learning.decemberPractice.map(q=>({kind:q[1],lexemeId:q[0],source:sourceKey(learning.quiz[q[6]].sentence)}));
const combinedCoverage=[...practice.coverage,...decemberCoverage,...learning.revision.coverage,...learning.rectionAudit.exampleCoverage];
const covered = new Set(combinedCoverage.map(c=>c.kind+':'+c.source));
assert.deepEqual(new Set(combinedCoverage.filter(c=>c.kind==='aukot').map(c=>c.lexemeId)),new Set(records.map(w=>w.id)));
assert.deepEqual(new Set(combinedCoverage.filter(c=>c.kind==='verbi').map(c=>c.lexemeId)),new Set(records.filter(w=>w.cardPattern).map(w=>w.id)));
for(const w of records)for(const sentence of [...w.examples,...(w.definitionExamples||[]),...w.rections.map(r=>r.fi)]){
 assert.ok(covered.has('aukot:'+sourceKey(sentence)),w.id+' gap coverage');
 if(w.cardPattern)assert.ok(covered.has('verbi:'+sourceKey(sentence)),w.id+' verb coverage');
 for(const lang of ['en','ru','uk'])assert.ok(learning.sentences[sentence][lang],w.id+' '+lang);
}
for(const q of learning.rektio.questions){
 const source=sourceKey(learning.quiz[q[6]].sentence);
 for(const kind of ['aukot','verbi'])assert.ok(covered.has(kind+':'+source),q[6]+' '+kind);
}
const bank=JSON.parse(fs.readFileSync(path.join(__dirname,'practice-bank.json'),'utf8'));
assert.equal(Object.keys(bank.lexemes).length,439);
assert.ok(Object.keys(bank.lexemes).every(id=>records.some(w=>w.id===canonicalId(id))));
// Golden forms catch the most common mechanical-generation failures.
assert.equal(bank.lexemes.osata.forms.pr6,'osaavat');
assert.equal(bank.lexemes.pelata.forms.ma,'pelaamaan');
assert.equal(bank.lexemes.tähdätä.forms.pr6,'tähtäävät');
assert.equal(bank.lexemes['olla hyvä'].forms.pr4,'olemme hyviä');
assert.equal(bank.lexemes['olla kiinnostunut'].forms.pr6,'ovat kiinnostuneita');
assert.equal(bank.lexemes['ottaa vastuu'].forms.neg,'ota vastuuta');
assert.ok(bank.lexemes.opinnäytetyö.forms.includes('opinnäytetyössä'));
assert.ok(bank.lexemes.sanaleikki.forms.includes('sanaleikissä'));
assert.ok(bank.lexemes.kangaspuut.forms.includes('kangaspuissa'));

vm.runInContext(`
assert.equal(quizAvailable('aukot',''),820);
assert.equal(quizAvailable('verbi',''),501);
assert.equal(quizAvailable('rektio',''),464);
assert.equal(quizAvailable('kaannos',''),448);
screen='harjoitukset';
for(const language of ['en','ru','uk']){
 state.language=language;
 for(const [id,kind,text,answer,alternatives,explanation,questionId] of [...learningHelp.practice.questions,...learningHelp.revision.questions]){
  const q={id,kind,text,answer,options:[answer,...alternatives.split('|')],explanation,questionId};
  const help=learningHelp.quiz[questionId];
  assert.ok(byId.has(id));
  assert.equal(new Set(q.options.map(normalize)).size,4,questionId);
  assert.ok(help.cue && help.fullTranslation && help.sentence,questionId);
  assert.doesNotMatch(text,/\\[\\d+\\]/);
  assert.doesNotMatch(help.completed[language],/___|undefined/);
  assert.equal(help[language],learningHelp.sentences[help.sentence][language]);
  quiz={questions:[q],index:0,correct:0,selected:null,kind,topic:'',review:false,language,hasTranslation:false};
  renderQuiz();
  assert.match(main.innerHTML,/Käännä lause/);
  assert.match(main.innerHTML,/Vinkki/);
  assert.ok(main.innerHTML.includes(esc(help.cue)),questionId);
  assert.ok(main.innerHTML.includes(esc(help[language])),questionId);
  assert.ok(main.innerHTML.includes(esc(help[hints[language]])),questionId);
  for(const selection of [q.answer,q.options[1]]){
   quiz.selected=selection;renderQuiz();
   assert.match(main.innerHTML,/Seuraava kysymys|Näytä tulos/);
   assert.match(main.innerHTML,/Näytä vastausvaihtoehdot/);
   assert.ok(main.innerHTML.includes(esc(help.completed[language])));
   assert.ok(main.innerHTML.includes(esc(explanation)));
  }
 }
}
// Confirm an error in a new task enters the existing shared-word review queue.
const practiceRow=learningHelp.practice.questions.find(r=>r[0]==='tulostin');
const [id,kind,text,answerText,alts,explanation,questionId]=practiceRow;
const practiceQuestion={id,kind,text,answer:answerText,options:[answerText,...alts.split('|')],explanation,questionId};
updateStats(id,{errors:0,streak:0,due:false});
quiz={questions:[practiceQuestion],index:0,correct:0,selected:null,kind,topic:'',review:false,language:'ru',hasTranslation:false};
state.language='ru';answer(1);
assert.equal(statsFor(id).errors,1);assert.equal(statsFor(id).due,true);
setLanguage('uk');assert.equal(quiz.selected,practiceQuestion.options[1]);
assert.equal(quiz.questions[0].questionId,questionId);
assert.ok(main.innerHTML.includes(esc(learningHelp.quiz[questionId].completed.uk)));
for(let i=0;i<2;i++){quiz.selected=null;answer(0);}
assert.equal(statsFor(id).due,false);assert.equal(statsFor(id).streak,2);
assert.equal(JSON.parse(localStorage.getItem(key)).progress[id].errors,1);
`,context);
console.log('V2.1.3 passed: all 439 dictionary entries, 468 card/rection sources, 156 verb entries, 695 new gap + 412 new verb tasks, 3 languages before/after answers, hints, shared review state, and preserved original 246 rection tasks plus audited additions.');

require("./test_v214.cjs");
