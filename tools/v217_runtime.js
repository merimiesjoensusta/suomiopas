// Definition practice uses the existing quiz, answer and progress machinery.
const DEF_KIND='selitys';
let definitionDirection='direct';
const definitionRows=learningHelp.definitions.rows;
const definitionById=new Map(definitionRows.map(r=>[r.questionId,r]));
const definitionByWord=new Map();
for(const r of definitionRows){if(!definitionByWord.has(r.id))definitionByWord.set(r.id,[]);definitionByWord.get(r.id).push(r);}
function definitionPool(topic,review=false){
 return definitionRows.filter(r=>(!topic||byId.get(r.id).topics.includes(topic))&&(!review||statsFor(r.id).due));
}
function definitionTerm(r){return r.term||byId.get(r.id).fi;}
function definitionQuestion(r,direction){
 const reverse=direction==='reverse', limit=reverse?4:8;
 const ids=new Set([r.id]), values=new Set([normalize(reverse?r.text:definitionTerm(r))]);
 const alternatives=[];
 const forbidden=new Set(r.exclude||[]);
 // The build produces reviewed thematic ranks. Shuffle only within ranks so
 // meaningful distractors are preferred but their ordering varies each round.
 const groups=r.distractors;
 for(const rank of groups){
  for(const id of shuffle(rank)){
   if(ids.has(id)||forbidden.has(id))continue;
   const rows=definitionByWord.get(id)||[];
   const usable=shuffle(rows).filter(x=>!values.has(normalize(reverse?x.text:definitionTerm(x))));
   if(!usable.length)continue;
   const other=usable[0],value=reverse?other.text:definitionTerm(other);
   ids.add(id);values.add(normalize(value));alternatives.push(value);
   if(alternatives.length===limit-1)break;
  }
  if(alternatives.length===limit-1)break;
 }
 if(alternatives.length!==limit-1)throw Error('Missing distractors: '+r.questionId);
 const answer=reverse?r.text:definitionTerm(r);
 return {id:r.id,questionId:r.questionId,kind:DEF_KIND,text:reverse?definitionTerm(r):r.text,answer,options:shuffle([answer,...alternatives]),explanation:r.text,direction};
}
function definitionBuild(kind,topic,review=false){
 const questions=shuffle(definitionPool(topic,review)).slice(0,state.trainingSize).map(r=>definitionQuestion(r,definitionDirection));
 quiz={questions,index:0,correct:0,selected:null,kind,topic,review,language:currentLanguage(),hasTranslation:false};
}
function definitionMenu(){
 return `<div id="definition-direction-wrap"${quiz?.kind===DEF_KIND?'':' hidden'}><label for="definition-direction">Harjoitustapa</label><select id="definition-direction" aria-label="Harjoitustapa">${option('direct','Selitys → sana (8 vaihtoehtoa)',definitionDirection)}${option('reverse','Sana → selitys (4 vaihtoehtoa)',definitionDirection)}</select></div>`;
}
function definitionMenuChange(){
 const menu=query('#definition-direction-wrap');if(menu)menu.hidden=query('#quiz-kind').value!==DEF_KIND;
}
function definitionDetails(item){
 const rows=definitionByWord.get(item.id)||[];
 const aliases=item.lessonAliases?.length?`<p><strong>Muut nimitykset:</strong> ${esc(item.lessonAliases.join(', '))}</p>`:'';
 if(!rows.length&&!aliases)return '';
 return aliases+(item.definitionExamples||[]).map(sentenceExample).join('')+rows.map(r=>`<div class="definition-detail"><p class="card-label">Selitys</p><p lang="fi">${esc(r.original)}</p>${support('Käännä selitys',translated(r.originalTranslations[currentLanguage()]))}${support('Vinkki',`<p lang="fi">${esc(r.hints.fi)}</p>${translated(r.hints[currentLanguage()])}`)}</div>`).join('');
}
function definitionCardDetails(item){
 const rows=definitionByWord.get(item.id)||[];
 if(!rows.length)return '';
 const aliases=item.lessonAliases?.length?`<span class="muted">${esc(item.lessonAliases.join(', '))}</span>`:'';
 // No nested interactive elements inside the flip button.
 return aliases+(item.definitionExamples||[]).map(s=>`<span class="card-example"><span class="card-label">Esimerkki</span><span lang="fi">${esc(s)}</span><span class="muted" lang="${currentLanguage()}">${esc(sentenceTranslation(s))}</span></span>`).join('')+rows.map(r=>`<span class="card-example definition-on-card"><span class="card-label">Selitys</span><span lang="fi">${esc(r.original)}</span><span class="muted" lang="${currentLanguage()}">${esc(r.originalTranslations[currentLanguage()])}</span><span class="card-label">Vinkki</span><span lang="fi">${esc(r.hints.fi)}</span><span class="muted" lang="${currentLanguage()}">${esc(r.hints[currentLanguage()])}</span></span>`).join('');
}
function definitionRender(){
 const q=quiz.questions[quiz.index];if(!q)return false;
 const r=definitionById.get(q.questionId), reverse=q.direction==='reverse',lang=quiz.language;
 const done=quiz.selected!==null, correct=quiz.selected===q.answer;
 const label=reverse?'Valitse oikea selitys':'Valitse selitykseen sopiva sana';
 const options=q.options.map((v,i)=>`<button type="button" data-answer="${i}"${done?` disabled class="${v===q.answer?'correct':v===quiz.selected?'bad':''}"`:''}>${reverse?`<span class="muted">${i+1}. </span>`:''}${esc(v)}</button>`).join('');
 const optionClass=reverse?'definition-reverse':'definition-direct';
 const translations=reverse?translated(byId.get(r.id)[lang].join(' · '),lang):translated(r.translations[lang],lang);
 const translatedOptions=reverse?support('Käännä vaihtoehdot',q.options.map((value,i)=>`<p>${i+1}. ${esc(definitionRows.find(row=>row.text===value)?.translations[lang]||'')}</p>`).join('')):'';
 const helpHtml=support(reverse?'Käännä sana':'Käännä selitys',translations)+translatedOptions+(!done?support('Vinkki',`<p lang="fi">${esc(r.hints.fi)}</p>${translated(r.hints[lang],lang)}`):'');
 const explanation=`<p class="definition-correct-context">${reverse?`<strong>${esc(definitionTerm(r))}</strong>`:esc(r.text)}</p><p>${esc(r.hints.fi)}</p>${support('Käännä selitys',translated(r.translations[lang],lang))}${support('Käännä perustelu',translated(r.hints[lang],lang))}`;
 const feedback=done?`<div class="feedback${correct?'':' bad'}" tabindex="-1" role="status"><strong>${correct?'Oikein':'Väärin'}</strong><p>Oikea vastaus: <strong>${esc(q.answer)}</strong></p>${explanation}${!correct?support('Valitsit',`<p>${esc(quiz.selected)}</p>`):''}</div>`:'';
 main.innerHTML=`<div class="quiz-running"><div class="quiz-heading">${heading('Harjoitukset','Yhdistä selitys ja sana.')}</div><section class="panel quiz-panel definition-panel${done&&!correct?' two-stage-error':''}"><div class="muted">${quiz.index+1} / ${quiz.questions.length}</div><progress class="quiz-progress" max="${quiz.questions.length}" value="${quiz.index+Number(done)}" aria-label="Eteneminen"></progress>${!done?`<p class="muted">${label}</p><h2 class="question" tabindex="-1">${esc(q.text)}</h2>`:''}${done?`${feedback}<details class="quiz-answered"><summary>Näytä vastausvaihtoehdot</summary><div class="choices ${optionClass}">${options}</div></details><div class="actions space quiz-next">${button('next-question',quiz.index+1===quiz.questions.length?'Näytä tulos':'Seuraava kysymys',true)}</div>`:`<div class="choices ${optionClass}">${options}</div><div class="learning-help">${helpHtml}</div>`}</section><div class="space quiz-exit">${button('new-quiz','Valitse toinen harjoitus')}</div></div>`;
 return true;
}
