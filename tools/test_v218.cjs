/* Revision tests: vocabulary consolidation, full exercise coverage and migration. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const root=path.join(__dirname,'..');
const page=fs.readFileSync(path.join(root,'index.html'),'utf8');
const lexData=page.match(/id="lexicon" type="application\/json">(.*?)<\/script>/s)[1];
const helpData=page.match(/id="learning-help" type="application\/json">(.*?)<\/script>/s)[1];
const records=JSON.parse(lexData),learning=JSON.parse(helpData),revision=learning.revision;
const norm=s=>s.normalize('NFC').trim().toLowerCase();
const names=new Map(),byId=new Map(records.map(w=>[w.id,w]));
assert.equal(records.length,448);
assert.equal(revision.gapCoveredEntries,448);
assert.deepEqual(revision.counts,{aukot:48,verbi:16,twoStage:16});
assert.equal(learning.definitions.rows.length,184);
assert.equal(new Set(learning.definitions.rows.map(r=>r.id)).size,178);
assert.equal(learning.twoStage.length,487);
assert.equal(learning.decemberPractice.length,64);
assert.equal(records.filter(w=>w.topics.includes('Suomi ja perinteet')).length,95);
assert.ok(!page.includes('Uutta: Suomi ja perinteet'));
assert.ok(!page.includes('data-action="culture-topic"'));
for(const w of records){
 for(const a of [w.id,w.fi,...w.aliases]){assert.ok(!names.has(norm(a))||names.get(norm(a))===w.id,`Collision: ${a}`);names.set(norm(a),w.id);}
 assert.ok(['ru','en','uk'].every(l=>w[l].length));
 for(const s of [...w.examples,...(w.definitionExamples||[]),...w.rections.map(r=>r.fi)])assert.ok(['ru','en','uk'].every(l=>learning.sentences[s]?.[l]),s);
}
for(const [alias,id] of Object.entries(revision.merges)){assert.ok(!byId.has(alias));assert.equal(names.get(norm(alias)),id);assert.ok(byId.get(id).sourceVariants.some(v=>v.id===alias));}
const combined=[...learning.practice.questions,...learning.decemberPractice,...revision.questions];
assert.deepEqual(new Set(combined.filter(q=>q[1]==='aukot').map(q=>q[0])),new Set(byId.keys()));
for(const id of revision.nominalSourceIds)assert.ok(byId.get(id).topics.includes('Opiskelusanat'));
assert.ok(byId.get('itsenäinen työskentely').forms[0].includes('itsenäistä työskentelyä'));
for(const r of learning.definitions.rows)assert.ok(byId.get(r.id).definitions.includes(r.original));
for(const r of learning.definitions.rows.filter(r=>r.importedOriginal))assert.ok(!/^(opiskelu|ohjaaja|opinnot) – |^– /.test(r.original));
assert.equal(learning.definitions.rows.filter(r=>r.importedOriginal).length,4);
for(const row of revision.questions){const h=learning.quiz[row[6]];assert.ok(h&&['ru','en','uk'].every(l=>h[l]&&h['hint'+l[0].toUpperCase()+l.slice(1)]));assert.equal(new Set([row[3],...row[4].split('|')]).size,4);assert.equal(norm(row[2].replaceAll('___',row[3])),norm(h.sentence));}
const nodes=new Map();const storage={'suomiopas-v1':JSON.stringify({language:'ru',theme:'dark',trainingSize:20,progress:{'ala-aste':{known:true,due:true,errors:3,streak:0},alakoulu:{known:false,due:false,errors:2,streak:2},'yläaste':{known:true,due:false,errors:1,streak:3},kieli:{known:true,due:false,errors:0,streak:4}}})};
function element(sel){if(!nodes.has(sel))nodes.set(sel,{value:'',innerHTML:'',textContent:'',events:{},setAttribute(){},addEventListener(type,fn){(this.events[type]??=[]).push(fn)},focus(){},showModal(){this.open=true},close(){this.open=false}});return nodes.get(sel);}
element('#lexicon').textContent=lexData;element('#learning-help').textContent=helpData;
const context=()=>vm.createContext({document:{querySelector:element,querySelectorAll:()=>[],documentElement:{dataset:{}}},navigator:{},location:{hash:'',protocol:'file:'},window:{addEventListener(){}},matchMedia:()=>({matches:false}),setInterval:()=>{},localStorage:{getItem:k=>storage[k]??null,setItem:(k,v)=>{storage[k]=v},removeItem:k=>delete storage[k]},assert});
const js=page.match(/<script>([\s\S]*?)<\/script>/)[1];
let c=context();vm.runInContext(js,c);
vm.runInContext(`
assert.equal(state.trainingSize,20);assert.equal(state.language,'ru');assert.equal(state.theme,'dark');
assert.equal(statsFor('alakoulu').errors,5);assert.equal(statsFor('ala-aste').errors,5);assert.equal(statsFor('alakoulu').known,true);assert.equal(statsFor('alakoulu').due,true);assert.equal(statsFor('alakoulu').streak,0);
assert.equal(statsFor('yläkoulu').errors,1);assert.equal(statsFor('yläkoulu').streak,3);assert.equal(statsFor('kieli').streak,4);
assert.ok(!state.progress.has('ala-aste'));assert.ok(!state.progress.has('yläaste'));
assert.equal(JSON.parse(localStorage.getItem('suomiopas-v1')).progress.alakoulu.errors,5);
const imported=cleanWordProgress({language:'uk',trainingSize:30,progress:{ammattikoulu:{known:true,due:true,errors:4,streak:0},ammattioppilaitos:{known:false,due:false,errors:3,streak:2}}});
assert.equal(imported.progress.ammattioppilaitos.errors,7);assert.equal(imported.progress.ammattioppilaitos.due,true);assert.ok(!Object.hasOwn(imported.progress,'ammattikoulu'));
assert.equal(quizAvailable('aukot',''),820);assert.equal(quizAvailable('verbi',''),501);assert.equal(quizAvailable(TWO_STAGE,''),487);assert.equal(quizAvailable(DEF_KIND,''),184);assert.equal(quizAvailable('kaannos',''),448);assert.equal(quizAvailable('rektio',''),464);
assert.match(topicOptions(''),/Kaikki aiheet \\(448 sanaa\\)/);assert.match(topicOptions(''),/Korkeakoulusanasto \\(169\\)/);assert.match(topicOptions(''),/Opiskelusanat \\(71\\)/);
screen='sanastot';filters.sanastot.topic='';renderDictionary(false);assert.doesNotMatch(main.innerHTML,/Uutta: Suomi ja perinteet/);assert.match(query('#more').innerHTML,/Näytä kaikki \\(448\\)/);
const searchTests=[['ala-aste','alakoulu'],['yläaste','yläkoulu'],['ammattikoulu','ammattioppilaitos'],['opiskeluterveydenhuolto','opiskelijaterveydenhuolto'],['ekaa kertaa','ensimmäistä kertaa'],['Perusopetuksen luokat 1–6','alakoulu'],['higher education opens opportunities','korkea-asteen koulutus'],['базовая профессиональная квалификация','ammatillinen perustutkinto'],['vuodesta 2008 vuoteen 2011','vuodesta … vuoteen …']];
for(const [search,expected] of searchTests){filters.sanastot.search=search;filters.sanastot.limit=36;renderResults(false);assert.ok(query('#entries').innerHTML.toLowerCase().includes(expected.toLowerCase()),search);}
filters.sanastot.search='';filters.sanastot.topic='Korkeakouluopinnot';renderResults(false);assert.equal(query('#result-count').textContent,'169 tulosta');
for(const id of ['alakoulu','yläkoulu','ammattioppilaitos','opiskelijaterveydenhuolto']){const w=byId.get(id);assert.ok(dictionaryExamples(w).length>=2);assert.ok(visibleAliases(w).length);}
for(const lang of ['ru','en','uk'])for(const [id,kind,text,answerText,alts,explanation,questionId] of learningHelp.revision.questions){
 state.language=lang;const q={id,kind,text,answer:answerText,options:[answerText,...alts.split('|')],explanation,questionId};
 for(const good of [true,false]){updateStats(id,{errors:0,streak:0,due:false});quiz={questions:[q],index:0,correct:0,selected:null,kind,topic:'',review:false,language:lang,hasTranslation:false};renderQuiz();assert.match(main.innerHTML,/Käännä lause/);answer(good?0:1);assert.equal(quiz.correct,good?1:0);assert.equal(statsFor(id).errors,good?0:1);assert.equal(statsFor(id).due,!good);assert.match(main.innerHTML,good?/Oikein/:/feedback bad/);}
}
`,c);
// Re-run migration against actual old and then new browser storage; merging is idempotent.
storage['suomiopas-v1']=JSON.stringify({language:'ru',progress:{'ala-aste':{errors:3,known:true,due:true,streak:0},alakoulu:{errors:2,known:false,due:false,streak:2}}});
c=context();vm.runInContext(js,c);assert.equal(JSON.parse(storage['suomiopas-v1']).progress.alakoulu.errors,5);
c=context();vm.runInContext(js,c);assert.equal(JSON.parse(storage['suomiopas-v1']).progress.alakoulu.errors,5);
console.log('PASS v2.1.10: all 448 canonical vocabulary IDs; four merge migrations and backup import; 184 definitions; source-topic assignment; multilingual search; '+revision.questions.length*3*2+' new gap/verb answer scenarios; complete gap coverage; obsolete shortcut removed.');
