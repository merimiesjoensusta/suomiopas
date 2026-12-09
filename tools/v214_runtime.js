// SuomiOpas v2.1.5: two-stage verb practice. No network or new storage.
const TWO_STAGE = 'verbi_muoto';
const TWO_STAGE_LESSON = 'verbi_muoto_0912';
const isTwoStageKind = kind=>kind===TWO_STAGE||kind===TWO_STAGE_LESSON;
function twoStagePool(topic,kind=TWO_STAGE) {
  return learningHelp.twoStage.filter(q => (!topic || byId.get(q.id)?.topics.includes(topic)) && (kind!==TWO_STAGE_LESSON || q.questionId.startsWith('oppimateriaali-2026-12-09-')));
}
function twoStageBuild(kind,topic, review=false) {
  const pool = twoStagePool(topic,kind).filter(q=>!review || statsFor(q.id).due);
  const questions = shuffle(pool).slice(0,state.trainingSize).map(q=>({...q,options:shuffle(q.forms),verbs:shuffle(q.verbs),verbChoice:null,errorRecorded:false}));
  quiz={questions,index:0,correct:0,selected:null,kind,topic,review,language:currentLanguage(),hasTranslation:false};
}
function twoStageRender() {
  const q=quiz.questions[quiz.index];
  if(!q) return false;
  const wrongVerb=q.verbChoice!==null&&q.verbChoice!==q.lemma;
  const done=wrongVerb||quiz.selected!==null, second=q.verbChoice===q.lemma, lang=quiz.language;
  const help=learningHelp.quiz[q.questionId];
  const correct=done&&q.verbChoice===q.lemma&&quiz.selected===q.answer;
  const choices=(values,attribute,chosen,expected,locked)=>values.map((v,i)=>`<button type="button" ${attribute}="${i}"${locked?` disabled class="${v===expected?'correct':v===chosen?'bad':''}"`:''}>${esc(v)}</button>`).join('');
  const step1=wrongVerb?`<details class="quiz-answered"><summary>Näytä verbivaihtoehdot</summary><div class="choices">${choices(q.verbs,'data-verb-choice',q.verbChoice,q.lemma,true)}</div></details>`:second?`<p class="two-stage-summary${q.verbChoice===q.lemma?'':' bad'}" role="status">${q.verbChoice===q.lemma?'✓ Oikea verbi: ':'Oikea verbi: '}<strong>${esc(q.lemma)}</strong>${q.verbChoice!==q.lemma?` · Valitsit: ${esc(q.verbChoice)}`:''}</p>`:`<div class="choices two-stage-choices">${choices(q.verbs,'data-verb-choice',null,q.lemma,false)}</div>`;
  const step2=second?`${done?`<details class="quiz-answered"><summary>Näytä vastausvaihtoehdot</summary><div class="choices">${choices(q.options,'data-form-choice',quiz.selected,q.answer,true)}</div></details>`:`<div class="choices two-stage-choices">${choices(q.options,'data-form-choice',null,q.answer,false)}</div>`}`:'';
  const helpHtml=support('Käännä lause',translated(help.completed?.[lang]||help[lang],lang))+(!done?support('Vinkki',(help.hintFi?`<p lang="fi">${esc(help.hintFi)}</p>`:'')+translated(help['hint'+lang[0].toUpperCase()+lang.slice(1)],lang)):'');
  const feedback=done?`<div class="feedback${correct?'':' bad'}" tabindex="-1" role="status"><strong>${correct?'Oikein':'Väärin'}</strong>${wrongVerb?`<p>Valitsit: ${esc(q.verbChoice)}</p><p>Oikea verbi: <strong>${esc(q.lemma)}</strong></p>`:!correct?`<p>Valitsit: ${esc(quiz.selected)}</p><p>Oikea muoto: <strong>${esc(q.answer)}</strong></p>`:''}<p class="completed-sentence">${esc(help.sentence||q.text.replaceAll('___',q.answer))}</p><p class="result-form">${esc(q.formCue)}</p></div>`:'';
  const explanation=done?support('Perustelu',`<p>${esc(q.explanation)}</p>`):'';
  main.innerHTML=`<div class="quiz-running"><div class="quiz-heading">${heading('Harjoitukset','Valitse sopiva verbi ja taivuta se oikein.')}</div><section class="panel quiz-panel${done&&!correct?' two-stage-error':''}"><div class="muted">${quiz.index+1} / ${quiz.questions.length} · Vaihe ${second?2:1}/2</div><progress class="quiz-progress" max="${quiz.questions.length}" value="${quiz.index+Number(done)}" aria-label="Eteneminen"></progress>${done?`${feedback}<div class="learning-help">${helpHtml}${explanation}</div>${wrongVerb?step1:step2}<div class="actions space quiz-next">${button('next-question',quiz.index+1===quiz.questions.length?'Näytä tulos':'Seuraava kysymys',true)}</div>`:`<p class="muted">${second?'2. Valitse oikea muoto':'1. Valitse sopiva verbi'}</p>${q.meaningCue?`<p class="quiz-cue">${esc(q.meaningCue)}</p>`:''}<p class="required-form">${esc(q.formCue)}</p><h2 class="question" tabindex="-1">${esc(q.text)}</h2>${step1}${step2}<div class="learning-help">${helpHtml}</div>`}</section><div class="space quiz-exit">${button('new-quiz','Valitse toinen harjoitus')}</div></div>`;
  return true;
}
function twoStageChooseVerb(index) {
  const q=quiz?.questions[quiz.index];
  if(!isTwoStageKind(quiz?.kind)||!q||q.verbChoice!==null||!q.verbs[index])return;
  q.verbChoice=q.verbs[index];
  if(q.verbChoice!==q.lemma){const previous=statsFor(q.id);updateStats(q.id,{errors:previous.errors+1,streak:0,due:true});q.errorRecorded=true;}
  renderQuiz();
  query(q.verbChoice===q.lemma?'.question':'.feedback')?.focus({preventScroll:true});
}
function twoStageChooseForm(index) {
  const q=quiz?.questions[quiz.index];
  if(!isTwoStageKind(quiz?.kind)||!q||q.verbChoice!==q.lemma||quiz.selected!==null||!q.options[index])return;
  quiz.selected=q.options[index];
  const previous=statsFor(q.id);
  if(q.verbChoice===q.lemma&&quiz.selected===q.answer){quiz.correct++;const streak=previous.streak+1;updateStats(q.id,{streak,due:previous.due&&streak<2});}
  else if(!q.errorRecorded){updateStats(q.id,{errors:previous.errors+1,streak:0,due:true});q.errorRecorded=true;}
  renderQuiz();
  query('.feedback')?.focus({preventScroll:true});
}
