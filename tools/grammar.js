// Nominal training shares the same entries/byId as dictionaries and cards.
const grammarData=learningHelp.grammar;
const grammarKey='suomiopas-grammar-v2';
const grammarModes={perus:'Perusmuoto',taivutus:'Taivutus',tyypit:'Sanatyypit',aukot:'Aukkotehtävät',mixed:'Sekoitus'};
const grammarCases={nom:'Nominatiivi',gen:'Genetiivi',par:'Partitiivi',ill:'Illatiivi',ine:'Inessiivi',ela:'Elatiivi',ade:'Adessiivi',abl:'Ablatiivi',all:'Allatiivi',tra:'Translatiivi',ess:'Essiivi'};
const caseTranslations={nom:['nominative','именительный','називний'],gen:['genitive','родительный','родовий'],par:['partitive','партитив','партитив'],ill:['illative','иллатив','ілатив'],ine:['inessive','инессив','інесив'],ela:['elative','элатив','елатив'],ade:['adessive','адессив','адесив'],abl:['ablative','аблатив','аблатив'],all:['allative','аллатив','алатив'],tra:['translative','транслатив','транслатив'],ess:['essive','эссив','есив']};
const formLabel=k=>`${k.startsWith('pl')?'Monikon':'Yksikön'} ${grammarCases[k.split('.')[1]].toLowerCase()}`;
const gramNorm=x=>String(x).normalize('NFC').toLocaleLowerCase('fi').trim().replace(/[.!?]+$/u,'').replace(/\s+/gu,' ').replace(/\s*:\s*/g,':');
const gramCorrect=(q,response)=>q.answers.some(a=>gramNorm(a)===gramNorm(response));
function cleanProgress(data) {
 if(data?.version!==2||!data.questions||!data.tags||typeof data.questions!=='object'||typeof data.tags!=='object')throw Error('Virheellinen kielioppitiedosto.');
 const clean={version:2,questions:{},tags:{}};
 const number=x=>Number.isSafeInteger(x)&&x>=0?x:0;
 for(const [id,q] of Object.entries(data.questions)){
  if(['__proto__','constructor','prototype'].includes(id)||!q||typeof q!=='object')continue;
  clean.questions[id]={attempts:number(q.attempts),correct:number(q.correct),errors:number(q.errors),assisted:number(q.assisted),streak:number(q.streak),due:q.due===true,last:number(q.last),version:number(q.version),lastAnswer:typeof q.lastAnswer==='string'?q.lastAnswer.slice(0,2000):''};
 }
 for(const [id,t] of Object.entries(data.tags)){
  if(['__proto__','constructor','prototype'].includes(id)||!t||typeof t!=='object')continue;
  clean.tags[id]={attempts:number(t.attempts),independent:number(t.independent),errors:number(t.errors),assisted:number(t.assisted)};
 }
 return clean;
}
function cleanWordProgress(data){
 if(!data?.progress||typeof data.progress!=='object')throw Error('Virheellinen sanastotiedosto.');
 const progress={};
 for(const [id,s] of Object.entries(data.progress))if(byId.has(id)&&s&&typeof s==='object')progress[id]={known:s.known===true,due:s.due===true,errors:Number.isSafeInteger(s.errors)&&s.errors>=0?s.errors:0,streak:Number.isSafeInteger(s.streak)&&s.streak>=0?s.streak:0};
 return {language:['en','ru','uk'].includes(data.language)?data.language:currentLanguage(),theme:['dark','light'].includes(data.theme)?data.theme:state.theme,trainingSize:validTrainingSize(data.trainingSize),progress};
}
function loadGrammar(){try {const s=JSON.parse(localStorage.getItem(grammarKey));if(s)return cleanProgress(s);}catch{}return {version:2,questions:{},tags:{}};}
let grammarProgress=loadGrammar();
let grammarRun=null;
let grammarFilter={mode:'perus',type:'',tag:'',format:'input',selection:'balanced'};
const nominalWords=entries.filter(x=>x.morphology);
const makeLocalized=(fi,en,ru,uk)=>({fi,en,ru,uk});
function buildGrammarBank(){
 const result=[];
 for(const item of nominalWords){
  const m=item.morphology,rule=grammarData.rules[m.type];
  const base={version:1,lexemeIds:[item.id],ruleId:m.type,source:m.original?'Oppitunti · 1.12.2026':'SuomiOpas · Sanatyypit'};
  const seen=new Set();
  for(const [form,values] of Object.entries(m.forms)){
   if(form==='sg.nom')continue;
   const ftag=grammarCases[form.split('.')[1]];
   const tags=[ftag,...(form.includes('par')?[`Partitiivi ${form.startsWith('pl')?'monikko':'yksikkö'}`]:[]),'Yksikkö ja monikko','Sanatyypit',...(m.gradation!=='—'?['Astevaihtelu']:[])];
   const tr=caseTranslations[form.split('.')[1]];
   result.push({...base,id:`form:${item.id}:${form}`,mode:'taivutus',form,answers:values,tags,primaryTags:[tags.find(t=>t.startsWith('Partitiivi '))||ftag],text:makeLocalized(`Taivuta: ${item.fi} · ${formLabel(form)}`,`Inflect ${item.fi}: ${form.startsWith('pl')?'plural':'singular'} ${tr[0]}.`,`Образуй форму ${item.fi}: ${form.startsWith('pl')?'множественное':'единственное'} число, ${tr[1]}.`,`Утвори форму ${item.fi}: ${form.startsWith('pl')?'множина':'однина'}, ${tr[2]}.`)});
   for(const v of values){
    if(seen.has(v)||gramNorm(v)===gramNorm(item.fi))continue;seen.add(v);
    result.push({...base,id:`base:${item.id}:${v}`,mode:'perus',form,answers:[item.fi],tags:['Perusmuoto','Vartalo','Sanatyypit'],primaryTags:['Perusmuoto'],text:makeLocalized(`Kirjoita sanan perusmuoto: ${v}`,`Write the dictionary form of ${v}.`,`Напиши начальную форму слова ${v}.`,`Напиши початкову форму слова ${v}.`)});
   }
  }
  result.push({...base,id:`type:${item.id}`,mode:'tyypit',kind:'type',answers:[rule.label,m.type,...(m.type==='vowel'||m.type==='name'||m.type==='us-kse'||m.type==='uus'?[]:['-'+m.type])],tags:['Sanatyypit'],primaryTags:['Sanatyypit'],text:makeLocalized(`Mikä on sanan ${item.fi} taivutusmalli?`,`Which inflection pattern does ${item.fi} follow?`,`К какой модели склонения относится ${item.fi}?`,`До якої моделі відмінювання належить ${item.fi}?`)});
  result.push({...base,id:`stem:${item.id}`,mode:'tyypit',kind:'stem',answers:[m.stems.vowel,m.stems.vowel+'-'],tags:['Vartalo','Sanatyypit'],primaryTags:['Vartalo'],text:makeLocalized(`Kirjoita genetiivin vokaalivartalo ilman päätettä: ${item.fi}`,`Write the vowel stem used in the genitive of ${item.fi}, without the ending.`,`Напиши гласную основу genetiivi слова ${item.fi}, без окончания.`,`Напиши голосну основу genetiivi слова ${item.fi}, без закінчення.`)});
  if(m.gradation!=='—')result.push({...base,id:`grade:${item.id}`,mode:'tyypit',kind:'grade',answers:[m.gradation],tags:['Astevaihtelu','Vartalo'],primaryTags:['Astevaihtelu'],text:makeLocalized(`Kirjoita konsonanttipari vahva : heikko (${item.fi}).`,`Write the strong : weak consonant pair for ${item.fi}.`,`Напиши пару согласных сильная : слабая ступень для ${item.fi}.`,`Напиши пару приголосних сильний : слабкий ступінь для ${item.fi}.`)});
 }
 return [...result,...grammarData.gaps];
}
const grammarBank=buildGrammarBank();
const grammarById=new Map(grammarBank.map(q=>[q.id,q]));
function saveGrammar(){try{localStorage.setItem(grammarKey,JSON.stringify(grammarProgress));return true;}catch{return false;}}
function recordGrammar(q,response,assisted=false){
 if(!response.trim())return;
 const good=gramCorrect(q,response);
 const s=grammarProgress.questions[q.id]||{attempts:0,correct:0,errors:0,assisted:0,streak:0,due:false};
 s.attempts++;s.last=Date.now();s.version=q.version;s.lastAnswer=response;
 if(assisted)s.assisted++;
 if(good){s.correct++;s.streak=assisted?0:s.streak+1;if(s.streak>=2)s.due=false;}
 else {s.errors++;s.streak=0;s.due=true;}
 grammarProgress.questions[q.id]=s;
 for(const tag of q.primaryTags||q.tags.slice(0,1)){
  const t=grammarProgress.tags[tag]||{attempts:0,independent:0,errors:0,assisted:0};t.attempts++;
  if(good&&!assisted)t.independent++;if(!good)t.errors++;if(assisted)t.assisted++;
  grammarProgress.tags[tag]=t;
 }
 if(!good)for(const id of q.lexemeIds.slice(0,1)){const p=statsFor(id);updateStats(id,{errors:p.errors+1,streak:0,due:true});}
 return saveGrammar();
}
function grammarWeight(q){const s=grammarProgress.questions[q.id];const ts=(q.primaryTags||[]).map(t=>grammarProgress.tags[t]).filter(Boolean);return 1+(s?.due?6:0)+(s?0:1)+ts.reduce((n,t)=>n+(t.attempts>=3?3*t.errors/t.attempts:0),0);}
function selectGrammar(pool,n=10,adaptive=false){
 if(n<=0)return [];
 // Weighted random order, then spread questions across words before filling gaps.
 const ordered=adaptive?pool.map(q=>({q,k:-Math.log(Math.max(Math.random(),1e-8))/grammarWeight(q)})).sort((a,b)=>a.k-b.k).map(x=>x.q):shuffle(pool);
 const used=new Set(),out=[];
 for(const q of ordered)if(!used.has(q.lexemeIds[0])){out.push(q);used.add(q.lexemeIds[0]);if(out.length===n)return out;}
 return [...out,...ordered.filter(q=>!out.includes(q))].slice(0,n);
}
function grammarOptions(q){
 const item=byId.get(q.lexemeIds[0]);
 let pool=q.kind==='type'?Object.values(grammarData.rules).filter(r=>!r.id.startsWith('gap-')).map(r=>r.label)
 :q.kind==='grade'?['tt : t','kk : k','pp : p','nt : nn','lt : ll','t : d','nk : ng','p : v']
 :q.kind==='stem'?nominalWords.flatMap(w=>Object.values(w.morphology.stems).map(v=>v==='—'?'':v))
 :q.mode==='perus'?nominalWords.map(w=>w.fi)
 :q.lexemeIds.length>1&&q.answers[0].includes(' ')?[q.lexemeIds.slice(0,2).map(id=>byId.get(id).fi).join(' '),q.lexemeIds.slice(0,2).map(id=>byId.get(id).morphology?.forms['sg.gen'][0]||byId.get(id).fi).join(' '),q.lexemeIds.slice(0,2).map(id=>byId.get(id).morphology?.forms['pl.nom'][0]||byId.get(id).fi).join(' ')]
 :Object.values(item.morphology.forms).flat();
 const wrong=shuffle([...new Set(pool)]).filter(x=>x&&!gramCorrect(q,x)).slice(0,3);
 return shuffle([q.answers[0],...wrong]);
}
function filteredGrammarPool(review=false){
 const f=grammarFilter;
 let pool=grammarBank.filter(q=>(f.mode==='mixed'||q.mode===f.mode)&&(!f.type||byId.get(q.lexemeIds[0]).morphology.type===f.type)&&(!f.tag||q.tags.includes(f.tag)));
 if(review||f.selection==='errors')pool=pool.filter(q=>grammarProgress.questions[q.id]?.due);
 return pool;
}
function startGrammar(review=false,customPool=null){
 let pool=customPool||filteredGrammarPool(review);
 if(customPool&&(review||grammarFilter.selection==='errors'))pool=pool.filter(q=>grammarProgress.questions[q.id]?.due);
 const questions=selectGrammar(pool,state.trainingSize,grammarFilter.selection==='adaptive').map(q=>({...q,options:grammarOptions(q)}));
 grammarRun={questions,index:0,responses:questions.map(()=>({draft:'',checked:false,assisted:false,hints:0})),finished:false};
}
function morphHTML(item){const m=item.morphology;if(!m)return '';
 const rule=grammarData.rules[m.type];
 return `<section class="stack"><h2>${esc(item.fi)}</h2><p>${esc(translation(item))}</p><p><strong>Malli:</strong> ${esc(rule.label)}</p><p>${esc(rule.text.fi)}</p>${translated(rule.text[currentLanguage()])}<p><strong>Vokaalivartalo (genetiivi):</strong> ${esc(m.stems.vowel)}-</p><p><strong>Vartalovariantit:</strong> ${esc([...new Set([m.stems.strong,m.stems.weak,m.stems.consonant].filter(s=>s!=='—'))].map(s=>s+'-').join(' · '))}</p><p><strong>Astevaihtelu (vahva : heikko):</strong> ${m.gradation==='—'?'Ei k-p-t-astevaihtelua tässä mallissa.':esc(m.gradation)}</p><p class="muted">Perusmuoto ≠ vartalo. Monikon muodot tarkistetaan erikseen.</p><div class="table-scroll"><table><caption>Taivutusketju ja muodot</caption><tbody>${Object.entries(m.forms).map(([k,v])=>`<tr><th scope="row">${formLabel(k)}</th><td>${esc(v.join(' / '))}</td></tr>`).join('')}</tbody></table></div><p><strong>Sanaliitto:</strong> ${esc(item.phrase.fi)}</p>${sentenceExample(item.examples[0])}</section>`;
}
const helpDialog=query('#study-help');
function openStudyHelp(title,body){query('#study-help-title').textContent=title;query('#study-help-body').innerHTML=body;helpDialog.showModal();}
query('#study-help-close').addEventListener('click',()=>helpDialog.close());
function grammarExplanation(q){
 const rule=grammarData.rules[q.ruleId];const item=byId.get(q.lexemeIds[0]);
 return `<p><strong>Vastaus:</strong> ${esc(q.answers.join(' / '))}</p><p>${esc(rule.text.fi)}</p>${translated(rule.text[currentLanguage()])}${q.mode==='perus'?`<p>Perusmuoto: <strong>${esc(item.fi)}</strong>. Genetiivin vokaalivartalo: <strong>${esc(item.morphology.stems.vowel)}-</strong>.</p>`:''}${q.form?`<p>${esc(formLabel(q.form))}</p>`:''}<p class="muted">${esc(q.source)}</p>`;
}
function renderGrammar(){
 if(grammarRun){renderGrammarQuestion();return;}
 const f=grammarFilter;
 const tags=[...new Set(grammarBank.flatMap(q=>q.tags))].sort(sorting.compare);
 main.innerHTML=heading('Nominien taivutus','Perusmuoto, vartalo ja sijamuodot · harjoittele omaan tahtiin.')+
 `<section class="panel stack"><label for="gram-mode">Harjoitustyyppi</label><select id="gram-mode">${Object.entries(grammarModes).map(([v,l])=>option(v,l,f.mode)).join('')}</select><div class="filters"><label>Malli<select id="gram-type">${option('','Kaikki mallit',f.type)+Object.values(grammarData.rules).filter(r=>!r.id.startsWith('gap-')).map(r=>option(r.id,r.label,f.type)).join('')}</select></label><label>Kielioppi<select id="gram-tag">${option('','Kaikki kategoriat',f.tag)+tags.map(t=>option(t,t,f.tag)).join('')}</select></label></div><div class="filters"><label>Vastaaminen<select id="gram-format">${option('input','Kirjoita itse',f.format)+option('choice','Valitse vastaus',f.format)}</select></label><label>Valinta<select id="gram-selection">${[['balanced','Tasapainoinen'],['adaptive','Mukautuva'],['errors','Virheiden kertaus']].map(([v,l])=>option(v,l,f.selection)).join('')}</select></label></div>${trainingSizeHTML('grammar')}<p class="muted" role="status" id="gram-availability">${trainingCountText(filteredGrammarPool().length)}</p>${button('gram-start','Aloita harjoitus',true)}${button('gram-original','Oppitunnin 24 perusmuotoa')}${button('gram-gaps','Oppitunnin 8 lausetta')}</section>
 <section class="panel stack space"><h2>Opi sanatyypit</h2><p>Perusmuoto on sanakirjamuoto. Vartaloon liitetään taivutuspääte. Esimerkiksi tavoite → tavoittee-n.</p><label for="morph-word">Sana</label><select id="morph-word">${nominalWords.map(w=>option(w.id,w.fi,'')).join('')}</select>${button('morph-open','Avaa muodot ja selitys')}</section>
 <p class="space"><a href="#koetreenit">Koetreenit · 90 minuutin harjoituskoe</a></p><p><a href="#kertaus">Oma kertaus ja kielioppitilastot</a></p><details class="panel space"><summary>Lähteet ja tietosuoja</summary><p>Vastaukset ja edistyminen tallentuvat tähän selaimeen. Sovellus ei lähetä niitä palvelimelle.</p>${grammarData.sources.map(([label,url])=>`<p><a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a></p>`).join('')}</details>`;
}
function renderGrammarQuestion(){
 const run=grammarRun;
 if(!run.questions.length){main.innerHTML=heading('Ei tehtäviä','Valituilla ehdoilla ei löytynyt tehtäviä.')+button('gram-home','Muuta valintoja',true);return;}
 if(run.finished||run.index>=run.questions.length){
  run.finished=true;const answered=run.responses.filter(r=>r.checked).length;
  const correct=run.questions.filter((q,i)=>run.responses[i].checked&&gramCorrect(q,run.responses[i].draft)).length;
  const independent=run.questions.filter((q,i)=>run.responses[i].checked&&!run.responses[i].assisted&&gramCorrect(q,run.responses[i].draft)).length;
  main.innerHTML=heading('Harjoituksen tulos',`${correct} / ${run.questions.length} oikein · itsenäisesti ${independent}`)+`<p>Vastattu ${answered}. Ohitettu ${run.questions.length-answered}.</p><div class="actions space">${button('gram-retry','Kertaa tämän harjoituksen virheet',true)}${button('gram-home','Valitse uusi harjoitus')}</div><div class="stack space">${run.questions.map((q,i)=>`<details class="panel"><summary>${esc(q.text.fi)}</summary><p>Oma vastaus: ${esc(run.responses[i].draft||'—')}</p>${grammarExplanation(q)}</details>`).join('')}</div>`;return;
 }
 const q=run.questions[run.index],r=run.responses[run.index];
 main.innerHTML=`<div class="grammar-running"><section class="panel stack"><div class="exam-meta"><span>${grammarModes[q.mode]}</span><span>${run.index+1} / ${run.questions.length}</span></div><h2 id="gram-question" tabindex="-1">${esc(q.text.fi)}</h2>${r.checked?`<div class="feedback ${gramCorrect(q,r.draft)?'':'bad'}" role="status"><strong>${gramCorrect(q,r.draft)?r.assisted?'Oikein · tuettuna':'Oikein':'Tarkista muoto'}</strong><p>Oma vastaus: ${esc(r.draft)}</p>${grammarExplanation(q)}</div>`:grammarFilter.format==='choice'?`<div class="choices gram-options">${q.options.map((o,i)=>`<button data-gram-choice="${i}" type="button">${esc(o)}</button>`).join('')}</div>`:`<label for="gram-response">Oma vastaus</label><input id="gram-response" type="text" lang="fi" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(r.draft)}">`}
 <div class="actions">${button('gram-translate','Käännä tehtävä')}${!r.checked?button('gram-hint',`Vinkki${r.hints?' · '+r.hints:''}`):button('gram-form','Sanan muodot')}</div><p id="gram-status" role="status"></p><div class="actions gram-footer">${r.checked?button('gram-next',run.index+1===run.questions.length?'Näytä tulos':'Seuraava',true):`${grammarFilter.format==='input'?button('gram-check','Tarkista',true):''}${button('gram-skip','Ohita')}`}${button('gram-exit','Lopeta')}</div></section></div>`;
}
function checkGrammar(response){const run=grammarRun;if(!run||run.finished)return;const r=run.responses[run.index];if(r.checked)return;if(!response.trim()){query('#gram-status').textContent='Kirjoita vastaus ensin.';return;}r.draft=response;r.checked=true;const ok=recordGrammar(run.questions[run.index],response,r.assisted);renderGrammar();if(ok===false)query('#gram-status').textContent='Tallennus ei onnistunut. Tulos säilyy tämän istunnon ajan.';query('#gram-question')?.focus({preventScroll:true});}
function grammarStatsHTML(){
 const ts=Object.entries(grammarProgress.tags).filter(([,s])=>s.attempts).sort((a,b)=>b[1].errors-a[1].errors);
 const due=Object.entries(grammarProgress.questions).filter(([id,s])=>s.due&&grammarById.has(id)).length;
 return `<section class="panel stack space"><h2>Kieliopin kertaus</h2><p>${due} tehtävää kertausjonossa. Kaksi itsenäistä oikeaa vastausta poistaa tehtävän jonosta.</p><p class="muted">Kategoriat kuvaavat tehtävän pääasiallista taitoa. Pieni otos ei vielä kerro osaamistasosta.</p><div class="actions">${button('gram-review','Kertaa kielioppivirheet',true)}<a href="#nominit">Nominien taivutus</a></div>${ts.length?`<div class="table-scroll"><table><thead><tr><th>Taito</th><th>Itsenäisesti</th><th>Virheet</th><th>Avulla</th></tr></thead><tbody>${ts.map(([tag,s])=>`<tr><th>${esc(tag)}${s.attempts<3?' · vähän tietoa':''}</th><td>${s.independent}/${s.attempts}</td><td>${s.errors}</td><td>${s.assisted}</td></tr>`).join('')}</tbody></table></div>`:'<p>Ei vielä kielioppituloksia. Aloita harjoittelu omalta tasoltasi.</p>'}<details><summary>Varmuuskopio</summary><p>Lataa tulokset omaksi tiedostoksi. Tuonti korvaa tämän selaimen SuomiOpas-tulokset.</p>${button('progress-export','Lataa tulokset')}<label>Palauta tiedostosta<input id="progress-import" type="file" accept="application/json,.json"></label><p id="backup-status" role="status"></p></details></section>`;
}
main.addEventListener('input',e=>{if(e.target.id==='gram-response'&&grammarRun&&!grammarRun.finished)grammarRun.responses[grammarRun.index].draft=e.target.value;});
main.addEventListener('keydown',e=>{if(e.target.id==='gram-response'&&e.key==='Enter'){e.preventDefault();checkGrammar(e.target.value);}});
main.addEventListener('change',async e=>{
 if(e.target.id.startsWith('gram-')&&e.target.id.slice(5) in grammarFilter){grammarFilter[e.target.id.slice(5)]=e.target.value;updateTrainingAvailability();}
 if(e.target.id==='progress-import'){
  try{const file=e.target.files[0];if(!file||file.size>2e6)throw Error('Tiedosto puuttuu tai on liian suuri.');const data=JSON.parse(await file.text());
   if(data.app!=='SuomiOpas'||data.version!==2||!data.grammar?.questions||!data.grammar.tags||!data.words?.progress)throw Error('Tiedoston muoto ei ole oikea.');
   if(!window.confirm('Korvataanko tämän selaimen SuomiOpas-tulokset varmuuskopiolla?'))return;
   const words=cleanWordProgress(data.words),grammar=cleanProgress(data.grammar);
   const beforeWords=localStorage.getItem(key),beforeGrammar=localStorage.getItem(grammarKey);
   try{localStorage.setItem(key,JSON.stringify(words));localStorage.setItem(grammarKey,JSON.stringify(grammar));}catch(err){try{if(beforeWords===null)localStorage.removeItem(key);else localStorage.setItem(key,beforeWords);if(beforeGrammar===null)localStorage.removeItem(grammarKey);else localStorage.setItem(grammarKey,beforeGrammar);}catch{}throw err;}
   grammarProgress=grammar;state.progress=new Map(Object.entries(words.progress));state.language=words.language;state.theme=words.theme;state.trainingSize=words.trainingSize;languageSelect.value=state.language;theme();renderReview();
  }catch(err){query('#backup-status').textContent=err.message;}
 }
});
main.addEventListener('click',e=>{
 const target=e.target.closest('button');if(!target)return;
 if(target.dataset.morph){const item=byId.get(target.dataset.morph);if(item?.morphology)openStudyHelp('Sanan muodot',morphHTML(item));return;}
 if(target.dataset.gramChoice!==undefined){const q=grammarRun?.questions[grammarRun.index];const value=q?.options[Number(target.dataset.gramChoice)];if(value!==undefined)checkGrammar(value);return;}
 const a=target.dataset.action;
 if(a==='morph-open'){openStudyHelp('Sanan muodot',morphHTML(byId.get(query('#morph-word').value)));return;}
 if(a==='progress-export'){const data={app:'SuomiOpas',version:2,words:{...state,progress:Object.fromEntries(state.progress)},grammar:grammarProgress};const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download='SuomiOpas-progress.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return;}
 if(!a?.startsWith('gram-'))return;
 if(a==='gram-review'){grammarFilter={...grammarFilter,mode:'mixed',type:'',tag:'',selection:'errors'};startGrammar(true);location.hash='nominit';return;}
 if(a==='gram-home'){grammarRun=null;renderGrammar();return;}
 if(a==='gram-start')startGrammar();
 if(a==='gram-original'){
  const qs=grammarData.originalKeys.map(id=>grammarBank.find(q=>q.id===`base:${id}:${byId.get(id).morphology.sourceForm}`));
  grammarRun={questions:qs.map(q=>({...q,options:grammarOptions(q)})),index:0,responses:qs.map(()=>({draft:'',checked:false,assisted:false,hints:0})),finished:false};
 }
 if(a==='gram-gaps'){const selection=grammarFilter.selection;grammarFilter.selection='balanced';startGrammar(false,grammarData.gaps.filter(q=>q.id.startsWith('class-')));grammarFilter.selection=selection;}
 if(a==='gram-retry'){
  const bad=grammarRun.questions.filter((q,i)=>!grammarRun.responses[i].checked||!gramCorrect(q,grammarRun.responses[i].draft));
  const savedSelection=grammarFilter.selection;grammarFilter.selection='balanced';startGrammar(false,bad);grammarFilter.selection=savedSelection;
 }
 if(a==='gram-check'){checkGrammar(grammarRun.responses[grammarRun.index].draft);return;}
 if(a==='gram-next'||a==='gram-skip')grammarRun.index++;
 if(a==='gram-exit'){if(!window.confirm('Lopetetaanko harjoitus ja näytetään tulokset?'))return;grammarRun.finished=true;}
 if(['gram-translate','gram-hint','gram-form'].includes(a)){
  const q=grammarRun.questions[grammarRun.index],r=grammarRun.responses[grammarRun.index],item=byId.get(q.lexemeIds[0]);
  if(a==='gram-form'){openStudyHelp('Sanan muodot',morphHTML(item));return;}
  if(!r.checked)r.assisted=true;
  if(a==='gram-translate'){openStudyHelp('Käännös',translated(q.text[currentLanguage()]));return;}
  r.hints=Math.min(3,r.hints+1);
  let body=r.hints===1?`<p>${q.mode==='perus'?'Etsi sanakirjamuoto, älä vartaloa.':q.form?esc(formLabel(q.form)):esc(grammarData.rules[q.ruleId].label)}</p>${translated(q.mode==='perus'?{en:'Find the dictionary form, not the stem.',ru:'Найди начальную форму, а не основу слова.',uk:'Знайди початкову форму, а не основу слова.'}[currentLanguage()]:q.form?`${q.form.startsWith('pl')?{en:'Plural',ru:'Множественное число',uk:'Множина'}[currentLanguage()]:{en:'Singular',ru:'Единственное число',uk:'Однина'}[currentLanguage()]} · ${caseTranslations[q.form.split('.')[1]][{en:0,ru:1,uk:2}[currentLanguage()]]}`:grammarData.rules[q.ruleId].text[currentLanguage()])}`:r.hints===2?`<p>Genetiivin vokaalivartalo: <strong>${esc(item.morphology.stems.vowel)}-</strong></p><p>Astevaihtelu: ${esc(item.morphology.gradation)}</p>`:`<p>${esc(grammarData.rules[q.ruleId].text.fi)}</p>${translated(grammarData.rules[q.ruleId].text[currentLanguage()])}`;
  openStudyHelp(`Vinkki ${r.hints} / 3`,body);return;
 }
 renderGrammar();query('#gram-question')?.focus({preventScroll:true});
});
