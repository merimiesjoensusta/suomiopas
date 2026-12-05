const examStorageKey = 'suomiopas-exam-v1';
const examLength = 90 * 60 * 1000;
const examNormalize = value => value.normalize('NFC').toLocaleLowerCase('fi').trim().replace(/[.!?]+$/u,'').trim().replace(/\s+/gu,' ');
const examObjective = item => Array.isArray(item.options);
const examChoice = item => examObjective(item) && (item.format === 'choice' || item.format === 'reading');
const examCorrect = (item,response) => examObjective(item) && item.options.some(value =>
  examNormalize(value) === examNormalize(response)) && (!examChoice(item) || examNormalize(item.model) === examNormalize(response));
function grammarExamItem(q) {
 return {id:q.id,version:q.version,topic:4,format:'gap',prompt:q.text.fi,options:q.answers,model:q.answers[0],hint:grammarData.rules[q.ruleId].text.fi,explanation:grammarData.rules[q.ruleId].text.fi,lexemeIds:q.lexemeIds,tags:q.tags,translations:[q.text.en,q.text.ru,q.text.uk],grammarId:q.id};
}
function validExamRecord(q){return q&&typeof q.id==='string'&&typeof q.prompt==='string'&&typeof q.model==='string'&&Number.isInteger(q.topic)&&q.topic>=0&&q.topic<7&&Array.isArray(q.lexemeIds)&&Array.isArray(q.tags)&&Array.isArray(q.translations)&&(q.options===null||Array.isArray(q.options)&&q.options.every(x=>typeof x==='string'));}
function loadExam() {
 try {
  const data=JSON.parse(localStorage.getItem(examStorageKey));
  if(data?.mode!=='exam')return null;
  if(!data.questions&&Array.isArray(data.responses)&&data.responses.length===21)data.questions=examItems;
  if(Array.isArray(data.questions)&&data.questions.length<=100&&data.questions.every(validExamRecord)&&Array.isArray(data.responses)&&data.responses.length===data.questions.length&&data.responses.every(v=>typeof v==='string')&&Number.isInteger(data.index)&&data.index>=0&&data.index<data.questions.length&&Number.isFinite(data.deadline))return {...data,checked:data.checked||[],assisted:data.assisted||[],recorded:!!data.recorded};
 } catch {}
 return null;
}
let examRun = loadExam();
function saveExam(){if(examRun?.mode==='exam')try{localStorage.setItem(examStorageKey,JSON.stringify(examRun));}catch{}}
function examQuestions(){return examRun.questions;}
function recordExamResults(){
 if(!examRun||examRun.recorded)return;
 for(const [i,item] of examRun.questions.entries()){
  const response=examRun.responses[i];if(!response.trim()||!examObjective(item)||examRun.checked[i])continue;
  const q=item.grammarId?grammarById.get(item.grammarId):{id:item.id,version:item.version,lexemeIds:item.lexemeIds,answers:examChoice(item)?[item.model]:item.options,tags:item.tags,primaryTags:item.tags.slice(0,1)};
  if(q)recordGrammar(q,response,!!examRun.assisted[i]);
 }
 examRun.recorded=true;
}
function expireExam() {
  if (examRun?.mode !== 'exam' || examRun.finished || Date.now()<examRun.deadline) return false;
  examRun.finished = true;
  examRun.expired = true;
  recordExamResults();
  saveExam();
  return true;
}
function examClock() {
  const left = Math.max(0,Math.ceil((examRun.deadline-Date.now())/1000));
  return `${Math.floor(left/60)}:${String(left%60).padStart(2,'0')}`;
}
function examPracticeAvailable(topic){return examRecords.filter(q=>q.topic===topic).length+(topic===4?grammarBank.length:0);}
function examStart(mode,topic) {
 let questions;
 if(mode==='exam') {
  const extra=['perus','taivutus','tyypit','aukot'].flatMap(m=>selectGrammar(grammarBank.filter(q=>q.mode===m),1).map(grammarExamItem));
  questions=[...examItems,...extra];
 } else if(topic==='mixed'){
  questions=examTopics.flatMap((_,i)=>selectGrammar(examRecords.filter(q=>q.topic===i).map(q=>({...q,primaryTags:q.tags.slice(0,1)})),1));
  questions.push(...selectGrammar(grammarData.gaps,3).map(grammarExamItem));
  const taken=new Set(questions.map(q=>q.id));
  questions.push(...selectGrammar(examRecords.filter(q=>!taken.has(q.id)),state.trainingSize-questions.length));
 } else {
  questions=shuffle(examRecords.filter(item=>item.topic===topic)).slice(0,state.trainingSize);
  if(topic===4)questions=[...questions,...selectGrammar(grammarBank,state.trainingSize-questions.length).map(grammarExamItem)];
 }
 examRun={mode,topic,questions,index:0,responses:questions.map(()=>''),checked:[],assisted:[],deadline:mode==='exam'?Date.now()+examLength:null,finished:false,recorded:false};
 saveExam();
}
const examLines = value => esc(value).replaceAll('\n','<br>');
function examReview(item,response) {
  const objective = examObjective(item);
  const correct = examCorrect(item,response);
  return `<div class="feedback${objective && response && !correct ? ' bad' : ''}"><strong>${!response.trim() ? 'Ei vastausta' : objective ? correct ? 'Oikein' : 'Tarkista vastaus' : 'Vertaa omaa vastaustasi malliin'}</strong>
    <p><strong>Oma vastaus:</strong> ${response.trim() ? examLines(response) : '—'}</p>
    <p><strong>${objective ? 'Mallivastaus' : 'Esimerkkivastaus'}:</strong><br>${examLines(item.model)}</p>
    <p>${esc(item.explanation || item.hint)}</p>${item.grammarId?translated(grammarData.rules[grammarById.get(item.grammarId)?.ruleId]?.text[currentLanguage()]):''}</div>`;
}
function examAnswerInput(item,response,locked) {
  if (examChoice(item)) return `<fieldset class="exam-options"><legend class="sr">Vastausvaihtoehdot</legend>${item.options.map(value=>`<label><input type="radio" name="exam-response" value="${esc(value)}"${value===response?' checked':''}${locked?' disabled':''}> ${esc(value)}</label>`).join('')}</fieldset>`;
  const attributes = 'id="exam-response" name="exam-response" lang="fi" autocomplete="off" autocapitalize="off" spellcheck="false"'+(locked?' readonly':'');
  return `<label for="exam-response">Oma vastaus</label>`+(examObjective(item)
    ? `<input type="text" ${attributes} value="${esc(response)}">`
    : `<textarea ${attributes} rows="${item.format==='writing'?7:3}">${esc(response)}</textarea>`);
}
function renderExam() {
  expireExam();
  if (!examRun) {
    main.innerHTML = heading('Koetreenit','Suomen kieli 1 · harjoittele kokeen tehtävätyyppejä.') +
      `<section class="panel stack"><h2>Harjoittele aiheittain</h2>${trainingSizeHTML('exam')}<p class="muted">Valinta koskee aiheharjoittelua ja sekoitusta. Harjoituskoe sisältää aina 25 tehtävää.</p><label for="exam-topic">Aihe</label><select id="exam-topic">${examTopics.map((topic,i)=>option(String(i),topic,'0')).join('')}</select><p class="muted" role="status" id="exam-availability">${trainingCountText(examPracticeAvailable(0))}</p>${button('exam-practice','Aloita harjoittelu',true)}</section>
      <section class="panel stack space"><h2>Harjoituskoe · 90 min</h2><p>${examItems.length+4} tehtävää. Voit palata aiempiin tehtäviin. Vastaukset ja palaute avautuvat kokeen päätyttyä. Aika kuluu myös, jos suljet sivun.</p>${button('exam-start','Aloita harjoituskoe',true)}</section>
      <section class="panel stack space"><h2 id="mixed-title">Sekoitus · ${state.trainingSize} tehtävää</h2>${button('exam-short','Aloita sekoitus',true)}<a href="#nominit">Nominien taivutus</a></section><p class="space"><a href="#harjoitukset">Takaisin sanasto- ja rektioharjoituksiin</a></p>`;
    return;
  }
  const questions = examQuestions(), {index,responses,checked,finished,mode} = examRun;
  if (finished) {
    const total = questions.filter(examObjective).length;
    const correct = questions.filter((item,i)=>examCorrect(item,responses[i])).length;
    const openCount = questions.length-total;
    main.innerHTML = heading('Tulokset',examRun.expired ? 'Koeaika päättyi. Vastaukset tallennettiin.' : 'Katso vastaukset ja perustelut.') +
      `<section class="panel stack"><p>Tarkistettavat tehtävät: <strong>${correct} / ${total}</strong></p><p>Itse arvioitavia vastauksia: ${openCount}. ${mode==='exam'?'Tulos ei ole kurssiarvosana.':''}</p><div class="actions">${button('exam-retry','Kertaa virheet',true)}${button('exam-reset','Takaisin koetreeneihin')}</div></section>
      <section class="panel space"><h2>Aiheittain</h2>${examTopics.map((topic,t)=>{const items=questions.map((q,i)=>({q,i})).filter(x=>x.q.topic===t&&examObjective(x.q));return `<p>${esc(topic)}: ${items.filter(x=>examCorrect(x.q,responses[x.i])).length} / ${items.length} automaattisesti tarkistettavaa</p>`;}).join('')}</section><div class="stack space">${questions.map((item,i)=>`<details class="panel"><summary>${i+1}. ${esc(item.prompt)}</summary>${item.topic===6?`<p class="space">${esc(readingPassage)}</p>`:''}${examReview(item,responses[i])}</details>`).join('')}</div>`;
    return;
  }
  const item = questions[index], locked = Boolean(checked[index]), test = mode==='exam';
  main.innerHTML = `<section class="panel stack exam-panel"><div class="exam-meta"><span>${index+1} / ${questions.length}</span><span>${test?`Aikaa <output id="exam-clock">${examClock()}</output>`:'Harjoittelu'}</span></div>
    <p class="muted">${esc(examTopics[item.topic])} · ${examTypes[item.format]}</p>
    ${item.topic===6?`<div class="exam-reading"><strong>Aminan suunnitelma</strong><p>${esc(readingPassage)}</p></div>`:''}
    <h2 id="exam-question" tabindex="-1">${esc(item.prompt)}</h2>
    ${examAnswerInput(item,responses[index],locked)}
    ${test?'':button('exam-translate','Käännä tehtävä') + (locked?examReview(item,responses[index]):button('exam-hint','Vinkki'))}
    <p id="exam-status" role="status"></p>
    <div class="actions exam-actions">
      ${index>0?button('exam-back','Edellinen'):''}
      ${!test&&!locked?button('exam-check','Tarkista',true):''}
      ${index<questions.length-1&&(test||locked)?button('exam-next','Seuraava',true):''}
      ${test||locked&&index===questions.length-1?button('exam-finish',test?'Palauta koe':'Näytä tulokset',!test):''}
      ${test?'':button('exam-reset','Takaisin aiheisiin')}
    </div></section>`;
}
main.addEventListener('input', event=>{
  if (screen!=='koetreenit' || event.target.name!=='exam-response' || !examRun || examRun.finished) return;
  if (expireExam()) { renderExam(); return; }
  examRun.responses[examRun.index]=event.target.value;
  saveExam();
});
main.addEventListener('click',event=>{
  const action=event.target.closest('button')?.dataset.action;
  if (screen!=='koetreenit' || !action?.startsWith('exam-')) return;
  if (expireExam()) { renderExam(); return; }
  if (action==='exam-practice') examStart('practice',Number(query('#exam-topic').value));
  if (action==='exam-start') examStart('exam',null);
  if (action==='exam-short') examStart('practice','mixed');
  if(action==='exam-retry'){const questions=examRun.questions.filter((q,i)=>examObjective(q)&&!examCorrect(q,examRun.responses[i]));if(!questions.length){openStudyHelp('Kertaus','<p>Ei automaattisesti tarkistettavia virheitä. Vertaa kirjoitustehtäviä mallivastauksiin.</p>');return;}examRun={mode:'practice',topic:'errors',questions,index:0,responses:questions.map(()=>''),checked:[],assisted:[],finished:false,recorded:false};}
  if (action==='exam-translate'||action==='exam-hint') { if(examRun.mode==='exam')return; const item=examQuestions()[examRun.index]; if(!examRun.checked[examRun.index])examRun.assisted[examRun.index]=true; openStudyHelp(action==='exam-translate'?'Käännös':'Vinkki',action==='exam-translate'?translated(item.translations[{en:0,ru:1,uk:2}[currentLanguage()]]):`<p>${esc(item.hint)}</p>${item.grammarId?translated(grammarData.rules[grammarById.get(item.grammarId).ruleId].text[currentLanguage()]):''}`); return; }
  if (action==='exam-reset') {
    if (examRun?.mode==='exam') {
      try { localStorage.removeItem(examStorageKey); } catch { /* storage unavailable */ }
    }
    examRun=null;
  }
  if (action==='exam-check') {
    const response=examRun.responses[examRun.index];
    if (!response.trim()) { query('#exam-status').textContent='Kirjoita tai valitse ensin vastaus.'; return; }
    const item=examQuestions()[examRun.index];
    if(examRun.checked[examRun.index])return;
    if(examObjective(item)) {
      const q=item.grammarId?grammarById.get(item.grammarId):{id:item.id,version:item.version,lexemeIds:item.lexemeIds,answers:examChoice(item)?[item.model]:item.options,tags:item.tags,primaryTags:item.tags.slice(0,1)};
      if(q)recordGrammar(q,response,!!examRun.assisted[examRun.index]);
    }
    examRun.checked[examRun.index]=true;
  }
  if (action==='exam-back') examRun.index--;
  if (action==='exam-next') examRun.index++;
  if (action==='exam-finish') {
    const unanswered=examRun.responses.filter(value=>!value.trim()).length;
    if (examRun.mode==='exam' && unanswered && !window.confirm(`Vastaamatta: ${unanswered}. Palautetaanko koe?`)) return;
    examRun.finished=true;
    recordExamResults();
  }
  saveExam();
  renderExam();
  query('#exam-question')?.focus({preventScroll:true});
});
setInterval(()=>{
  if (expireExam() && screen==='koetreenit') renderExam();
  const clock=query('#exam-clock');
  if (screen==='koetreenit' && examRun?.mode==='exam' && !examRun.finished && clock) clock.textContent=examClock();
},1000);
