/* Tests actual generated page, source groups, data and UI state. Node 18+. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const root=path.join(__dirname,'..');
const page=fs.readFileSync(path.join(root,'index.html'),'utf8');
const lexData=page.match(/id="lexicon" type="application\/json">(.*?)<\/script>/s)[1];
const helpData=page.match(/id="learning-help" type="application\/json">(.*?)<\/script>/s)[1];
const records=JSON.parse(lexData), learning=JSON.parse(helpData);
const source=JSON.parse(fs.readFileSync(path.join(__dirname,'verbirektiot-2026-12-09.json'),'utf8'));
assert.equal(records.length,448); assert.equal(learning.twoStage.length,487); assert.equal(learning.decemberPractice.length,64);
assert.equal(learning.release.version,'2.1.10');
assert.ok(fs.readFileSync(path.join(root,'sw.js'),'utf8').includes('v2.1.10-20261211'));
const groups=new Map(source.source_groups.map(g=>[g.group,g.lemmas]));
const sourceRows=learning.twoStage.filter(q=>q.questionId.startsWith('oppimateriaali-2026-12-09-'));
assert.equal(sourceRows.length,32);
for(const x of source.items){
  const q=sourceRows.find(q=>q.questionId===x.id+'-verbi');assert.ok(q,x.id);
  assert.deepEqual(q.verbs,groups.get(x.group));assert.equal(q.lemma,x.lemma);assert.equal(q.answer,x.answer);
  assert.ok(records.find(w=>w.id===x.lemma).decemberExamples.includes(learning.quiz[q.questionId].sentence));
  for(const lang of ['en','ru','uk']){
    assert.equal(learning.quiz[q.questionId][lang],x.translations[lang]);
    assert.equal(learning.quiz[q.questionId]['hint'+lang[0].toUpperCase()+lang.slice(1)],x.vinkki[lang]);
  }
  assert.equal(learning.quiz[q.questionId].hintFi,x.vinkki.fi);
}
const nodes=new Map(),storage={};
function element(sel){if(!nodes.has(sel))nodes.set(sel,{value:'',innerHTML:'',textContent:'',events:{},setAttribute(){},addEventListener(type,fn){(this.events[type]??=[]).push(fn)},focus(){},showModal(){this.open=true},close(){this.open=false}});return nodes.get(sel);}
element('#lexicon').textContent=lexData;element('#learning-help').textContent=helpData;
const context=vm.createContext({document:{querySelector:element,querySelectorAll:()=>[],documentElement:{dataset:{}}},navigator:{},location:{hash:'',protocol:'file:'},window:{addEventListener(){}},matchMedia:()=>({matches:false}),setInterval:()=>{},localStorage:{getItem:k=>storage[k]??null,setItem:(k,v)=>{storage[k]=v},removeItem:k=>delete storage[k]},assert});
vm.runInContext(page.match(/<script>([\s\S]*?)<\/script>/)[1],context);
vm.runInContext(`
assert.equal(quizAvailable('aukot',''),820);
assert.equal(quizAvailable('verbi',''),501);
assert.equal(quizAvailable('verbi_muoto',''),487);
assert.ok(!Object.hasOwn(kinds,'verbi_muoto_0912'));
assert.ok(!topics.includes('Oppitunti 9.12.2026'));
assert.ok(topics.includes('Opiskelusanat'));
const decemberRows = learningHelp.twoStage.filter(q=>q.questionId.startsWith('oppimateriaali-2026-12-09-'));
assert.equal(decemberRows.length,32);
const studentPool=twoStagePool('Opiskelusanat');
for(const q of decemberRows){
 assert.ok(byId.get(q.id).topics.includes('Opiskelusanat'));
 assert.ok(studentPool.some(row=>row.questionId===q.questionId));
}
const studentIds=new Set(entries.filter(w=>w.topics.includes('Opiskelusanat')).map(w=>w.id));
for(const k of ['aukot','verbi']){
 const rows=examples.filter(q=>q[1]===k&&studentIds.has(q[0]));
 assert.equal(rows.filter(q=>q[6]?.startsWith('oppimateriaali-2026-12-09-')).length,32);
 assert.equal(quizAvailable(k,'Opiskelusanat'),rows.length);
}
quiz=null;renderQuiz();assert.doesNotMatch(main.innerHTML,/verbi_muoto_0912|Oppitunnin tehtävät 9\.12/);
assert.equal(quizAvailable('kaannos',''),448);
assert.equal(quizAvailable('rektio',''),464);
state.language='ru';screen='harjoitukset';
for(const n of [10,20,30]){
  state.trainingSize=n;
  for(const topic of ['','Opiskelusanat']){
    buildQuiz(TWO_STAGE,topic);assert.equal(quiz.questions.length,n);assert.equal(new Set(quiz.questions.map(q=>q.questionId)).size,n);
  }
}
for(const lang of ['en','ru','uk']){
 state.language=lang;
 for(const row of learningHelp.twoStage){
   const q={...row,options:row.forms.slice(),verbs:row.verbs.slice(),verbChoice:null,errorRecorded:false};
   const h=learningHelp.quiz[q.questionId];
   assert.ok(h[lang]&&h['hint'+lang[0].toUpperCase()+lang.slice(1)]);
   assert.equal(new Set(q.options.map(normalize)).size,4);
   assert.ok(q.formCue.startsWith('Käytä muotoa: '));
   assert.ok(!q.formCue.includes(' / '));
   for(const [verbCorrect,formCorrect] of [[true,true],[true,false],[false,true],[false,false]]){
     const bothCorrect=verbCorrect&&formCorrect;
     q.verbChoice=null;q.errorRecorded=false;updateStats(q.id,{errors:0,streak:0,due:false});
     quiz={questions:[q],index:0,correct:0,selected:null,kind:TWO_STAGE,topic:'',review:false,language:lang,hasTranslation:false};
     renderQuiz();assert.match(main.innerHTML,/1. Valitse sopiva verbi/);assert.doesNotMatch(main.innerHTML,/data-form-choice=/);
     assert.doesNotMatch(main.innerHTML,/class="required-form"/);
     twoStageChooseVerb(q.verbs.findIndex(v=>verbCorrect?v===q.lemma:v!==q.lemma));
     if(verbCorrect){
       assert.match(main.innerHTML,/2. Valitse oikea muoto/);assert.ok(main.innerHTML.includes(esc(q.lemma)));
       assert.ok(main.innerHTML.includes(esc(q.formCue)));assert.match(main.innerHTML,/class="required-form"/);
       twoStageChooseForm(q.options.findIndex(v=>formCorrect?v===q.answer:v!==q.answer));
     }else{
       assert.doesNotMatch(main.innerHTML,/data-form-choice=|2. Valitse oikea muoto/);
       assert.match(main.innerHTML,/feedback bad/);assert.match(main.innerHTML,/Väärin/);
       assert.match(main.innerHTML,/Oikea verbi/);
       twoStageChooseForm(q.options.indexOf(q.answer));assert.equal(quiz.selected,null);
     }
     assert.equal(quiz.correct,bothCorrect?1:0);assert.equal(statsFor(q.id).errors,bothCorrect?0:1);assert.equal(statsFor(q.id).due,!bothCorrect);
     assert.match(main.innerHTML,/Näytä tulos/);assert.ok(main.innerHTML.includes(esc(h.completed?.[lang]||h[lang])));
     twoStageChooseForm(0);assert.equal(statsFor(q.id).errors,bothCorrect?0:1);
   }
 }
}
// Check the card cycle; initial deck contains each ID once and the next cycle
// is regenerated, without immediately repeating the last card.
cards={topic:'',mode:'kaikki',direction:'fi',onlyMistakes:false,index:0,flipped:false,deck:[]};buildDeck();
assert.equal(new Set(cards.deck.map(c=>c.item.id)).size,448);
const deck=cards.deck;cards.index=deck.length-1;const last=deck[cards.index].item.id;
const listeners=main.events.click;for(const listener of listeners)listener({target:{closest:()=>({dataset:{action:'next-card'}})}});
assert.notEqual(cards.deck,deck);assert.equal(cards.index,0);assert.notEqual(cards.deck[0].item.id,last);
`,context);
console.log('PASS v2.1.10 regression: counts, 32 original groups in Opiskelusanat, form cue only on stage two, all 487 two-stage questions in 3 languages, error recorded once, 10/20/30, card reshuffle, cache version.');
