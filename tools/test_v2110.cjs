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
const nodes=new Map(),storage={};
function element(sel){if(!nodes.has(sel))nodes.set(sel,{value:'',innerHTML:'',textContent:'',events:{},setAttribute(){},addEventListener(type,fn){(this.events[type]??=[]).push(fn)},focus(){},showModal(){this.open=true},close(){this.open=false}});return nodes.get(sel);}
element('#lexicon').textContent=lexData;element('#learning-help').textContent=helpData;
const context=vm.createContext({document:{querySelector:element,querySelectorAll:()=>[],documentElement:{dataset:{}}},navigator:{},location:{hash:'',protocol:'file:'},window:{addEventListener(){},scrollTo(){}},matchMedia:()=>({matches:false}),setInterval:()=>{},localStorage:{getItem:k=>storage[k]??null,setItem:(k,v)=>{storage[k]=v},removeItem:k=>delete storage[k]},assert});
vm.runInContext(page.match(/<script>([\s\S]*?)<\/script>/)[1],context);
vm.runInContext(`
const focusPool=grammarBank.filter(q=>focusMatches(q,{}));
assert.equal(focusPool.length,172);
assert.equal(new Set(focusPool.map(q=>q.lexemeIds[0])).size,35);
assert.equal(new Set(focusPool.map(q=>q.id)).size,172);
assert.deepEqual(focusForms.map(f=>focusPool.filter(q=>q.form===f).length),[35,35,34,34,34]);
let focusScenarios=0;
for(const lang of ['ru','en','uk']){state.language=lang;for(const q of focusPool){
 const word=byId.get(q.lexemeIds[0]);
 const opts=focusChoices(q);assert.equal(opts.length,8);assert.equal(new Set(opts.map(gramNorm)).size,8);assert.equal(opts.filter(o=>gramCorrect(q,o)).length,1);assert.ok(q.answers.every(a=>gramCorrect(q,a)));
 const hint=focusHint(q);assert.ok(hint.includes(esc(focusTypeRules[word.morphology.type][0])));assert.ok(hint.includes(esc(focusTypeRules[word.morphology.type][{en:1,ru:2,uk:3}[lang]])));
 for(const a of q.answers)assert.ok(!hint.includes(a),q.id+' answer leaked');
 const end=focusEnding(q.form,q.answers[0]);assert.ok(end&&q.answers[0].endsWith(end));
 for(const correct of [true,false]){
  grammarFilter={mode:'muunnos',type:'',tag:'',format:'input',selection:'balanced',focusCase:''};
  startGrammar(false,[q]);screen='nominit';renderGrammar();assert.equal(grammarRun.questions[0].options.length,8);assert.equal((main.innerHTML.match(/data-gram-choice=/g)||[]).length,8);assert.doesNotMatch(main.innerHTML,/data-action="gram-check"/);
  const before=grammarProgress.questions[q.id]?.attempts||0;const errors=grammarProgress.questions[q.id]?.errors||0;
  checkGrammar(correct?q.answers[0]:opts.find(x=>!gramCorrect(q,x)));assert.equal(grammarProgress.questions[q.id].attempts,before+1);assert.equal(grammarProgress.questions[q.id].errors,errors+Number(!correct));assert.ok(main.innerHTML.includes(esc(q.answers.join(' / '))));assert.ok(main.innerHTML.includes('Vartalo + pääte'));assert.match(main.innerHTML,correct?/Oikein/:/feedback bad/);checkGrammar(q.answers[0]);assert.equal(grammarProgress.questions[q.id].attempts,before+1);focusScenarios++;
 }
}}
for(const [form,label] of focusCaseOptions){for(const size of [10,20,30]){state.trainingSize=size;grammarFilter={mode:'muunnos',type:'',tag:'',format:'input',selection:'balanced',focusCase:form};grammarRun=null;renderGrammar();assert.match(main.innerHTML,/gram-focusCase/);startGrammar();assert.equal(grammarRun.questions.length,size);assert.ok(grammarRun.questions.every(q=>focusMatches(q,grammarFilter)&&q.options.length===8));}}
var focusReport={words:35,questions:focusPool.length,scenarios:focusScenarios};
`,context);
console.log('PASS focus trainer: '+JSON.stringify(vm.runInContext('focusReport',context)));
