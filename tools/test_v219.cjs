/* v2.1.10: rection audit, cross-module integrity and multilingual answer handling. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const root=path.join(__dirname,'..');
const page=fs.readFileSync(path.join(root,'index.html'),'utf8');
const lexData=page.match(/id="lexicon" type="application\/json">(.*?)<\/script>/s)[1];
const helpData=page.match(/id="learning-help" type="application\/json">(.*?)<\/script>/s)[1];
const records=JSON.parse(lexData), learning=JSON.parse(helpData),audit=learning.rectionAudit;
const norm=s=>s.normalize('NFC').trim().toLowerCase();
const lang=['ru','en','uk'];
assert.equal(learning.release.version,'2.1.10');
assert.equal(records.length,448);assert.equal(audit.wordCount,160);assert.equal(audit.rowCount,220);assert.equal(audit.coreWordCount,46);assert.equal(audit.coreRowCount,50);
assert.equal(audit.questions.length,218);assert.equal(audit.reusedQuestions.length,2);assert.equal(audit.exampleQuestions.length,54);assert.equal(learning.twoStage.length,487);assert.equal(learning.definitions.rows.length,184);
assert.deepEqual(audit.typeCounts,{complement:108,object:88,modifier:24});
const allRections=records.flatMap(w=>w.rections.map(r=>({w,r}))),allRows=[...learning.rektio.questions,...learning.culture.questions,...audit.questions],questionsById=new Map(allRows.map(q=>[q[6],q]));
assert.equal(allRections.length,220);assert.equal(new Set(audit.coverage.map(c=>c.id+'|'+c.pattern)).size,220);
for(const {w,r} of allRections){
 assert.ok(r.constructionType&&r.exampleGap&&r.exampleTarget&&r.auditQuestion,w.id);
 const q=questionsById.get(r.auditQuestion);assert.ok(q,w.id+' '+r.pattern);assert.equal(q[0],w.id);assert.equal(q[1],'rektio');
 assert.equal(r.exampleGap.replace('___',r.exampleTarget),r.fi,w.id);assert.equal(norm(q[3]),norm(r.exampleTarget));
 assert.ok(lang.every(l=>learning.sentences[r.fi]?.[l]),r.fi);
 assert.ok(audit.coverage.some(c=>c.id===w.id&&c.pattern===r.pattern&&c.questionId===r.auditQuestion));
}
assert.ok(records.filter(w=>w.cardPattern).every(w=>w.rections.length));
assert.ok(!records.find(w=>w.id==='auttaa').rections.some(r=>r.pattern==='A-infinitiivi'));
assert.equal(records.find(w=>w.id==='muistaa').rections.find(r=>r.pattern==='A-infinitiivi').fi,'Muistan palauttaa tehtävän ajoissa.');
assert.equal(records.find(w=>w.id==='kestää').rections[0].pattern,'Kuinka kauan?');
assert.equal(records.find(w=>w.id==='toimia').rections[0].constructionType,'modifier');
for(const q of [...audit.questions,...audit.exampleQuestions]){
 assert.equal(new Set([q[3],...q[4].split('|')].map(norm)).size,4,q[6]);
 const h=learning.quiz[q[6]];assert.equal(norm(q[2].replace('___',q[3])),norm(h.sentence),q[6]);
 assert.ok(lang.every(l=>h[l]&&h.completed[l]&&h['hint'+l[0].toUpperCase()+l.slice(1)]),q[6]);
}
const nodes=new Map(),storage={};
function element(sel){if(!nodes.has(sel))nodes.set(sel,{value:'',innerHTML:'',textContent:'',events:{},setAttribute(){},addEventListener(type,fn){(this.events[type]??=[]).push(fn)},focus(){},showModal(){this.open=true},close(){this.open=false}});return nodes.get(sel);}
element('#lexicon').textContent=lexData;element('#learning-help').textContent=helpData;
const context=vm.createContext({document:{querySelector:element,querySelectorAll:()=>[],documentElement:{dataset:{}}},navigator:{},location:{hash:'',protocol:'file:'},window:{addEventListener(){},scrollTo(){}},matchMedia:()=>({matches:false}),setInterval:()=>{},localStorage:{getItem:k=>storage[k]??null,setItem:(k,v)=>{storage[k]=v},removeItem:k=>delete storage[k]},assert});
vm.runInContext(page.match(/<script>([\s\S]*?)<\/script>/)[1],context);
vm.runInContext(`
state.language='ru';screen='rektiot';renderDictionary(true);
assert.equal(filters.rektiot.core,false);assert.equal(query('#result-count').textContent,'160 ilmausta · 220 rakennetta');
assert.match(main.innerHTML,/Kaikki rakenteet \\(220\\)/);
assert.match(query('#more').innerHTML,/Näytä kaikki \\(160\\)/);
assert.equal(rections.length,16);
for(const core of [true,false]){
 filters.rektiot.core=core;filters.rektiot.search='';
 for(const pattern of rections){filters.rektiot.pattern=pattern;renderResults(true);const matches=entries.flatMap(w=>w.rections.filter(r=>rectionMatches(r,filters.rektiot)));assert.ok(query('#result-count').textContent.endsWith(matches.length+' rakennetta'));}
 filters.rektiot.pattern='';renderDictionary(true);assert.match(main.innerHTML,core?/Kaikki rakenteet \\(50\\)/:/Kaikki rakenteet \\(220\\)/);
}
for(const [search,id] of [['luottaa','luottaa'],['lääkäriin','luottaa'],['Я объясняю это студенту','selittää'],['sun kanssa','mä oon samaa mieltä'],['my old computer','vaihtaa']]){
 filters.rektiot.search=search;filters.rektiot.limit=entries.length;renderResults(true);
 // The Finnish/English/Russian search can also match many other words.
 assert.ok(query('#entries').innerHTML.toLowerCase().includes(id.toLowerCase()),search);
}
filters.rektiot.search='';filters.rektiot.limit=36;
screen='kortit';cards={topic:'',mode:'rektiot_all',direction:'fi',onlyMistakes:false,index:0,flipped:false,deck:[]};buildDeck();
assert.equal(cards.deck.length,220);assert.equal(new Set(cards.deck.map(c=>c.item.id+'|'+c.r.pattern)).size,220);
for(const language of ['ru','en','uk']){state.language=language;for(let i=0;i<cards.deck.length;i++){
 cards.index=i;cards.flipped=false;renderCards();const c=cards.deck[i];assert.ok(main.innerHTML.includes(esc(c.r.exampleGap)));assert.doesNotMatch(main.innerHTML,/class="definition-on-card"/);cards.flipped=true;renderCards();assert.ok(main.innerHTML.includes(esc(c.r.fi)));assert.ok(main.innerHTML.includes(esc(learningHelp.sentences[c.r.fi][language])));
}}
cards.mode='rektiot';buildDeck();assert.equal(cards.deck.length,50);assert.equal(new Set(cards.deck.map(c=>c.item.id)).size,46);
assert.equal(quizAvailable('rektio',''),464);assert.equal(quizAvailable('aukot',''),820);assert.equal(quizAvailable('verbi',''),501);assert.equal(quizAvailable(TWO_STAGE,''),487);assert.equal(quizAvailable(DEF_KIND,''),184);assert.equal(quizAvailable('kaannos',''),448);
assert.equal(new Set(examples.filter(q=>q[1]==='rektio').map(q=>q[0])).size,160);
assert.equal(new Set(examples.filter(q=>q[1]==='aukot').map(q=>q[0])).size,448);
for(const row of examples){const [id,kind,text,correct,alternatives,explanation,qid]=row;assert.ok(byId.has(id),id);assert.equal(new Set([correct,...alternatives.split('|')].map(normalize)).size,4,qid||text);const h=learningHelp.quiz[qid||text];assert.ok(h,qid||text);assert.ok(['ru','en','uk'].every(l=>h[l]&&h['hint'+l[0].toUpperCase()+l.slice(1)]),qid||text);}
// All topics and sizes, not just the large topics; no duplicate question IDs per run.
for(const size of [10,20,30]){state.trainingSize=size;for(const topic of ['',...topics])for(const kind of Object.keys(kinds)){
 buildQuiz(kind,topic);assert.equal(quiz.questions.length,Math.min(size,quizAvailable(kind,topic)),kind+' '+topic+' '+size);assert.equal(new Set(quiz.questions.map(q=>q.questionId||q.kind+'|'+q.id+'|'+q.text)).size,quiz.questions.length);for(const q of quiz.questions)assert.ok(!topic||byId.get(q.id).topics.includes(topic));
}}
// Correct and incorrect answers in all three languages for every new row.
let scenarioCount=0;screen='harjoitukset';
for(const language of ['ru','en','uk']){state.language=language;for(const row of [...learningHelp.rectionAudit.questions,...learningHelp.rectionAudit.exampleQuestions]){
 const [id,kind,text,correct,alternatives,explanation,questionId]=row;const h=learningHelp.quiz[questionId];const q={id,kind,text,answer:correct,options:[correct,...alternatives.split('|')],explanation,questionId};
 for(const good of [true,false]){updateStats(id,{errors:0,streak:0,due:false});quiz={questions:[q],index:0,correct:0,selected:null,kind,topic:'',review:false,language,hasTranslation:false};renderQuiz();assert.ok(main.innerHTML.includes(esc(h[language])));assert.match(main.innerHTML,/Vinkki/);answer(-1);assert.equal(quiz.selected,null);answer(good?0:1);assert.equal(quiz.correct,good?1:0);assert.equal(statsFor(id).errors,good?0:1);assert.equal(statsFor(id).due,!good);assert.match(main.innerHTML,good?/Oikein/:/feedback bad/);assert.ok(main.innerHTML.includes(esc(h.completed[language])));answer(0);assert.equal(statsFor(id).errors,good?0:1);scenarioCount++;}
}}
state.progress.clear();updateStats('luottaa',{known:false,errors:1,streak:0,due:true});screen='kertaus';renderReview();assert.match(main.innerHTML,/Kertaa rektiot/);
for(const listener of main.events.click)listener({target:{closest:()=>({dataset:{action:'review-rections'}})}});
assert.equal(quiz.kind,'rektio');assert.ok(quiz.questions.length>0&&quiz.questions.every(q=>q.id==='luottaa'));assert.equal(location.hash,'harjoitukset');
assert.equal(nominalWords.length,35);assert.ok(grammarBank.every(q=>q.lexemeIds.every(id=>byId.has(id))&&grammarData.rules[q.ruleId]&&q.answers.length));
assert.ok(examRecords.every(q=>q.lexemeIds.every(id=>byId.has(id))&&q.translations.length===3));
for(const topic of examTopics.keys()){examStart('practice',topic);assert.ok(examRun.questions.length);assert.equal(examRun.questions.length,Math.min(state.trainingSize,examPracticeAvailable(topic)));}examStart('exam');assert.equal(examRun.questions.length,25);
var finalAudit={scenarioCount,nominalWords:nominalWords.length,grammarQuestions:grammarBank.length,grammarModes:Object.fromEntries(Object.keys(grammarModes).map(m=>[m,grammarBank.filter(q=>q.mode===m).length])),examRecords:examRecords.length,examTopics:examTopics.length,examTest:examRun.questions.length,topicCount:topics.length};
`,context);
console.log('PASS v2.1.10: '+JSON.stringify(vm.runInContext('finalAudit',context)));
