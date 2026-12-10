"""v2.1.9 — curated rection and construction audit on the shared lexicon.
All new exercises are derived from reviewed examples/target spans, not generated inflections.
"""
from pathlib import Path
import csv, json, re, hashlib, collections
from upgrade_v214 import replace_once, embed
TOOLS=Path(__file__).parent
LANGS=('en','ru','uk')
PATTERNS={'A':'A-infinitiivi','O':'Objekti','D':'Kenelle?','MA':'MA-infinitiivi','I':'Mihin?','F':'Mistä?','HOW':'Miten?','L':'Missä?','WITH':'Kenen kanssa?','TIME':'Kuinka kauan?','FEEL':'Miltä?','FROM':'Keneltä?','ESS':'-na / -nä','MIN':'-misessa / -misessä','MA2':'-maan / -mään','TRA':'-ksi','TOOL':'Millä?'}
# Distinguish freely selectable modifiers from objects and lexical complements.
ADJUNCTS={'Miten?','Kuinka kauan?','Millä?'}
PLACE_ADJUNCTS={('nukkua','Missä?'),('ravustaa','Missä?'),('istua','Missä?'),('työskennellä','Missä?'),('viihtyä','Missä?'),('hakea tietoa','Mistä?'),('kerätä','Mistä?'),('hypätä','Mistä?'),('hypätä','Mihin?'),('matkustaa','Mihin?'),('nukahtaa','Mihin?'),('eksyä','Mihin?'),('tanssia','Kenen kanssa?'),('viihtyä','Kenen kanssa?'),('kirjoittaa','Mistä?')}
FORM_LABELS={
 'P':('partitiivi','partitive','партитив','партитив'),
 'G':('genetiivi (kokonaisobjekti)','genitive (total object)','генитив (полный объект)','генітив (повний об’єкт)'),
 'NPL':('monikon nominatiivi (kokonaisobjekti)','plural nominative (total object)','номинатив мн. числа (полный объект)','називний відмінок множини (повний об’єкт)'),
 'ACC':('persoonapronominin akkusatiivi','personal-pronoun accusative','аккузатив личного местоимения','знахідний відмінок особового займенника'),
 'TOTAL':('kokonaisobjekti, omistusliite','total object with possessive suffix','полный объект с притяжательным суффиксом','повний об’єкт із присвійним суфіксом'),
}
HINTS={
 'A':('Verbin perusmuoto (tehdä).','Use the A-infinitive (dictionary form).','Нужен А-инфинитив, начальная форма глагола.','Потрібен А-інфінітив, початкова форма дієслова.'),
 'MA':('MA-infinitiivin illatiivi (-maan/-mään).','Use the MA-infinitive in the illative (-maan/-mään).','Нужен MA-инфинитив в иллативе (-maan/-mään).','Потрібен MA-інфінітив в ілативі (-maan/-mään).'),
 'I':('Kohde tai suunta: mihin? / kehen? Usein illatiivi tai allatiivi.','Target or direction: into/to what or whom? Often illative or allative.','Цель или направление: куда, к кому? Обычно иллатив или аллатив.','Мета або напрям: куди, до кого? Зазвичай ілатив або аллатив.'),
 'F':('Aihe, syy tai lähtökohta: mistä? / kenestä? Elatiivi tai lähtöpaikan ablatiivi.','Topic, reason or source: from/about what? Elative or ablative of source.','Тема, причина или источник: о чём, откуда? Элатив либо аблатив источника.','Тема, причина або джерело: про що, звідки? Елатив або аблатив джерела.'),
 'L':('Missä? Olo tai toiminta paikassa: inessiivi tai adessiivi.','Where? Location: inessive or adessive.','Где? Местонахождение: инессив или адессив.','Де? Місцеперебування: інесив або адесив.'),
 'D':('Kenelle? Vastaanottaja: allatiivi (-lle).','Recipient: allative (-lle).','Получатель: аллатив (-lle).','Одержувач: аллатив (-lle).'),
 'FROM':('Keneltä? Henkilö, jolta saadaan tai kysytään: ablatiivi (-lta/-ltä).','Person from whom something is received or requested: ablative (-lta/-ltä).','Лицо, от которого получают или у которого спрашивают: аблатив (-lta/-ltä).','Особа, від якої отримують або в якої питають: аблатив (-lta/-ltä).'),
 'WITH':('Kenen kanssa? Genetiivi + kanssa.','With whom? Genitive + kanssa.','С кем? Генитив + kanssa.','З ким? Генiтив + kanssa.'),
 'FEEL':('Miltä? Vaikutelma: ablatiivi (-lta/-ltä).','Impression: ablative (-lta/-ltä).','Впечатление: аблатив (-lta/-ltä).','Враження: аблатив (-lta/-ltä).'),
 'ESS':('Missä roolissa tai millaisena? Essiivi (-na/-nä).','Role or state: essive (-na/-nä).','В какой роли или качестве? Эссив (-na/-nä).','У якій ролі або якості? Есив (-na/-nä).'),
 'TRA':('Miksi (ammatti, tulos tai uusi rooli)? Translatiivi (-ksi).','Result or new role: translative (-ksi).','Результат или новая роль: транслатив (-ksi).','Результат або нова роль: транслятив (-ksi).'),
 'MIN':('Olla hyvä + -misessa/-misessä: taito ilmaistaan inessiivissä.','With olla hyvä, the skill can be expressed in the inessive (-misessa/-misessä).','После olla hyvä навык можно выразить инессивом (-misessa/-misessä).','Після olla hyvä навичку можна виразити інесивом (-misessa/-misessä).'),
 'TOOL':('Millä? Väline tai kulkutapa: adessiivi (-lla/-llä).','Instrument or means: adessive (-lla/-llä).','Чем, на чём? Средство или транспорт: адессив (-lla/-llä).','Чим, на чому? Засіб або транспорт: адесив (-lla/-llä).'),
 'HOW':('Miten? Tavan adverbi, ei verbin pakollinen rektio.','Manner adverb, not an obligatory verb complement.','Как? Наречие образа действия, не обязательная рекция глагола.','Як? Прислівник способу дії, не обов’язкове керування дієслова.'),
 'TIME':('Kuinka kauan? Keston ilmaus; lukusanan jälkeen yksikön partitiivi.','Duration; after a numeral, singular partitive.','Как долго? Выражение длительности; после числительного партитив ед. числа.','Як довго? Вираз тривалості; після числівника партитив однини.'),
}
HINTS['MA2']=HINTS['MA']
# Semantic instructions for questions with alternative legitimate case meanings.
VISIBLE={'I':'Ilmaise kohde tai suunta.','F':'Ilmaise aihe, syy tai lähtökohta.','L':'Ilmaise paikka tai toiminnan alue.','D':'Ilmaise vastaanottaja.','FROM':'Ilmaise, keneltä asia saadaan tai vaaditaan.','WITH':'Ilmaise, kenen kanssa.','FEEL':'Ilmaise vaikutelma.','ESS':'Ilmaise rooli tai olotila essiivissä.','TRA':'Ilmaise tulos tai uusi rooli translatiivissa.','TOOL':'Ilmaise väline tai kulkutapa.','HOW':'Ilmaise toiminnan tapa.','TIME':'Ilmaise kesto.'}

def table(name):
 return [r for r in csv.reader((TOOLS/name).read_text().splitlines(),delimiter='|') if r and not r[0].startswith('#')]
def audit(entries,h):
 by={w['id']:w for w in entries}; old_rows={(w['id'],r['pattern']):dict(r) for w in entries for r in w['rections']}; changes=[]
 for id,pattern,sentence,en,ru,uk,operation in table('rection-examples-v219.tsv'):
  w=by[id]; rows=w['rections']; oldpattern=operation.split(':',1)[1] if operation.startswith('rename:') else pattern
  existing=next((r for r in rows if r['pattern']==oldpattern),None)
  if operation=='remove':
   assert existing; rows.remove(existing);changes.append({'id':id,'pattern':pattern,'old':existing,'action':'removed wrong duplicate label'});continue
  if en or ru or uk:
   assert all((en,ru,uk)); translations=dict(en=en,ru=ru,uk=uk)
   assert sentence not in h['sentences'] or h['sentences'][sentence]==translations,(sentence,h['sentences'].get(sentence),translations)
   h['sentences'][sentence]=translations
  assert all(h['sentences'].get(sentence,{}).get(l) for l in LANGS),(id,sentence)
  if operation.startswith(('set','rename:')):
   assert existing,(id,pattern); changes.append({'id':id,'pattern':pattern,'old':dict(existing),'action':'corrected'});existing.update(pattern=pattern,fi=sentence)
  else:
   assert not existing,(id,pattern);existing={'pattern':pattern,'fi':sentence,'core':operation=='add-core',**{l:w[l][0] for l in LANGS}};rows.append(existing);changes.append({'id':id,'pattern':pattern,'action':'added'})
 # Keep all old examples on cards and do not replace original exercise banks.
 # Only the misleading rection label/example is repaired; source sentences remain in learningHelp.
 by['luottaa']['rections'][0]['label']='Mihin? / keneen?'
 by['lisätä']['cardPattern']='lisätä + objekti + mihin?'
 # Contextual words still carry their own progress IDs. Distinguish general constructions from fixed government.
 targets={(id,PATTERNS[k]):(k,target,alts.split(';'),cue) for id,k,target,alts,cue in table('rection-targets-v219.tsv')}
 assert len(targets)==len(table('rection-targets-v219.tsv'))
 questions=[]; coverage=[]; types=collections.Counter(); reviewed=set()
 old_questions={(q[0],q[2],q[3]):q for q in h['rektio']['questions']+h['culture']['questions'] if q[1]=='rektio'}
 sentence_rows={}; reused=[]
 for w in entries:
  for r in w['rections']:
   id=w['id']; pattern=r['pattern']; pair=(id,pattern);assert pair in targets,pair
   k,target,alts,cue=targets[pair];reviewed.add(pair)
   typ='object' if k=='O' else 'modifier' if pattern in ADJUNCTS or pair in PLACE_ADJUNCTS else 'complement'
   r['constructionType']=typ; types[typ]+=1
   sentence=r['fi']; span=re.compile(r'(?<![\w-])'+re.escape(target)+r'(?![\w-])')
   text,n=span.subn('___',sentence,count=1);assert n==1,(pair,sentence,target)
   assert len({x.casefold() for x in [target,*alts]})==4,(pair,target,alts)
   qid='rektio-audit-'+hashlib.sha256((id+'\0'+pattern).encode()).hexdigest()[:16]
   assert qid not in h['quiz'];
   if k=='O':
    form=FORM_LABELS[cue]; hints=('Objekti: '+form[0]+'. Objektin sija riippuu myös lauseen merkityksestä ja kielteisyydestä.', 'Use '+form[1]+'. Object case also depends on the meaning and negation.', 'Нужна форма: '+form[2]+'. Падеж объекта зависит также от смысла и отрицания.', 'Потрібна форма: '+form[3]+'. Відмінок об’єкта залежить також від змісту й заперечення.')
    visible='Käytä muotoa: '+form[0]+'.'
   else:
    hints=HINTS[k];visible=VISIBLE.get(k,'')
   if id=='mä oon samaa mieltä':visible='Puhekieli. '+visible
   if pair in PLACE_ADJUNCTS or pattern in ADJUNCTS:
    hints=tuple(x+y for x,y in zip(hints,(' Tämä on tässä merkityksessä myös lauserakenne, ei aina kiinteä rektio.',' This is a sentence construction, not necessarily fixed government.',' Это также конструкция предложения, не обязательно фиксированная рекция.',' Це також конструкція речення, не обов’язково фіксоване керування.'))) if k!='HOW' else hints
   explanation=f'{w["fi"]} · {r.get("label",pattern)}. {hints[0]} Oikea muoto: {target}.'
   full=h['sentences'][sentence]; help_item={**full,'sentence':sentence,'completed':dict(full),'fullTranslation':True,'cue':visible,'hintFi':hints[0],'hintEn':hints[1],'hintRu':hints[2],'hintUk':hints[3]}
   oldq=old_questions.get((id,text,target))
   if oldq:
    qid=oldq[6]; reused.append(qid)
   else:
    h['quiz'][qid]=help_item
    questions.append([id,'rektio',text,target,'|'.join(alts),explanation,qid])
   sentence_rows.setdefault((id,sentence),([id,'aukot',text,target,'|'.join(alts),explanation,qid],help_item))
   r['auditQuestion']=qid;r['exampleGap']=text;r['exampleTarget']=target
   coverage.append({'id':id,'pattern':pattern,'questionId':qid,'type':typ})
 assert reviewed==set(targets),(set(targets)-reviewed,reviewed-set(targets))
 assert all(w['rections'] for w in entries if w.get('cardPattern'))
 extra_questions,extra_coverage=integrate_examples(entries,h,sentence_rows)
 h['rectionAudit']={'questions':questions,'exampleQuestions':extra_questions,'exampleCoverage':extra_coverage,'reusedQuestions':reused,'coverage':coverage,'changes':changes,'wordCount':sum(bool(w['rections']) for w in entries),'rowCount':len(coverage),'typeCounts':dict(types),'coreWordCount':sum(any(r['core'] for r in w['rections']) for w in entries),'coreRowCount':sum(r['core'] for w in entries for r in w['rections']),'oldRowCount':len(old_rows),'sources':['Verbit ja verbirektiot','SuomiOpas v2.1.8','Kielitoimiston ohjepankki: https://kielitoimistonohjepankki.fi/ohje/rektioita-mita-rektio-on/','Kielitoimiston ohjepankki: https://kielitoimistonohjepankki.fi/ohje/rektioita-pystyy-tekemaan-vai-pystyy-tehda/']}
 return entries,h

VERB_FORMS={
 'pr1':('preesens, minä','present tense, minä (I)','настоящее время, minä (я)','теперішній час, minä (я)'),
 'pr3':('preesens, hän/se','present tense, hän/se','настоящее время, hän/se','теперішній час, hän/se'),
 'pr4':('preesens, me','present tense, me (we)','настоящее время, me (мы)','теперішній час, me (ми)'),
 'im1':('imperfekti, minä','past tense, minä (I)','имперфект, minä (я)','імперфект, minä (я)'),
 'im3':('imperfekti, hän','past tense, hän','имперфект, hän','імперфект, hän'),
 'col1':('puhekieli, preesens, mä','colloquial present tense, mä (I)','разговорная форма настоящего времени, mä (я)','розмовна форма теперішнього часу, mä (я)'),
}
def integrate_examples(entries,h,sentence_rows):
 def key(s):return hashlib.sha256(s.encode()).hexdigest()[:16]
 by={w['id']:w for w in entries}
 existing={(c['kind'],c['source']) for c in h['practice']['coverage']+h['revision']['coverage']}
 existing.update((q[1],key(h['quiz'][q[6]]['sentence'])) for q in h['decemberPractice'])
 verbs={(row[0],row[1]):row[2:] for row in table('rection-verbs-v219.tsv')}
 extra=[]; coverage=[]; used=set()
 for (id,sentence),(gap_row,gap_help) in sentence_rows.items():
  source=key(sentence)
  if ('aukot',source) not in existing:
   qid='audit219-aukot-'+key(id+'\0'+sentence)
   row=gap_row[:];row[6]=qid;h['quiz'][qid]=dict(gap_help);extra.append(row)
   coverage.append(dict(questionId=qid,lexemeId=id,source=source,kind='aukot',origin='rection-audit'));existing.add(('aukot',source))
  if ('verbi',source) not in existing and by[id].get('cardPattern'):
   target,lemma,form,wrong_lemmas,wrong_verbs,wrong_forms,meaning=verbs[id,sentence];used.add((id,sentence));labels=VERB_FORMS[form]
   text,n=re.subn(r'(?<![\w-])'+re.escape(target)+r'(?![\w-])','___',sentence,count=1);assert n==1
   answer=target.lower();wrong=wrong_verbs.split(';');forms=[answer,*wrong_forms.split(';')];lemmas=[lemma,*wrong_lemmas.split(';')]
   assert all(len(set(a))==4 for a in ([answer,*wrong],forms,lemmas)),(id,sentence)
   assert text.replace('___',answer).casefold()==sentence.casefold()
   qid='audit219-verbi-'+key(id+'\0'+sentence);cue='Käytä muotoa: '+labels[0];explanation=f'{lemma} → {answer}. {cue}.'
   tr=h['sentences'][sentence]; h['quiz'][qid]={**tr,'completed':dict(tr),'sentence':sentence,'fullTranslation':True,'cue':meaning,'requiredForm':cue,'hintFi':cue+'. '+meaning,'hintEn':'Use '+labels[1]+'.','hintRu':'Нужна форма: '+labels[2]+'.','hintUk':'Потрібна форма: '+labels[3]+'.'}
   extra.append([id,'verbi',text,answer,'|'.join(wrong),explanation,qid]);coverage.append(dict(questionId=qid,lexemeId=id,source=source,kind='verbi',origin='rection-audit'))
   h['twoStage'].append(dict(id=id,questionId=qid,lemma=lemma,text=text,answer=answer,verbs=lemmas,forms=forms,meaningCue=meaning,formCue=cue,explanation=explanation));existing.add(('verbi',source))
 assert used==set(verbs),(set(verbs)-used,used-set(verbs))
 return extra,coverage

def patch_runtime(js):
 js=replace_once(js,"example:true, core:true}","example:true, core:false}")
 js=replace_once(js,"const rections = [...new Set(entries.flatMap(item => item.rections.map(r => r.pattern)))].sort(sorting.compare);", "const rectionGroup=r=>r.pattern==='-maan / -mään'?'MA-infinitiivi':r.pattern;\nconst rections=[...new Set(entries.flatMap(item=>item.rections.map(rectionGroup)))].sort(sorting.compare);")
 js=replace_once(js,"option('', 'Kaikki rakenteet', f.pattern) + rections.map(t => option(t,t,f.pattern)).join('')", "rectionOptions(f)")
 js=replace_once(js,"[['translation','Käännös'],['patternVisible','Rakenne'],['example','Esimerkki'],['core','46 keskeistä ilmausta']]", "[['translation','Käännös'],['patternVisible','Rakenne'],['example','Esimerkki'],['core','Vain 46 keskeistä ilmausta']]")
 js=replace_once(js,"'Harjoittele verbien rakenteita ja niihin liittyviä sijamuotoja.'", "'Rektiot, objektit ja muut verbien rakenteet. Kaikki näkyvät oletuksena.'")
 js=replace_once(js,"<div class=\"filters${isRection?'':' dictionary-filters'}\">", "<div class=\"filters dictionary-filters${isRection?' rection-filters':''}\">")
 js=replace_once(js,"return isRection ? item.rections.some(r => (!f.core || r.core) && (!f.pattern || f.pattern === r.pattern)) || (item.id === 'toimia' && !f.pattern) : !f.topic || item.topics.includes(f.topic);", "return isRection ? item.rections.some(r=>rectionMatches(r,f)) : !f.topic || item.topics.includes(f.topic);")
 js=replace_once(js,"forms:item.rections.filter(r => (!f.core || r.core) && (!f.pattern || f.pattern === r.pattern))", "forms:item.rections.filter(r=>rectionMatches(r,f))")
 js=replace_once(js,"query('#result-count').textContent = `${found.length} ${found.length === 1 ? 'tulos' : 'tulosta'}`;", "query('#result-count').textContent = isRection?`${found.length} ilmausta · ${found.reduce((n,x)=>n+x.forms.length,0)} rakennetta`:`${found.length} ${found.length === 1 ? 'tulos' : 'tulosta'}`;")
 start=js.index('      const rows = forms.map(r =>');end=js.index('\n    }',start)
 js=js[:start]+'''      const rows=forms.map(r=>`<div class="detail">${f.patternVisible?`<span class="tag">${esc(r.label||r.pattern)}</span> <span class="muted construction-type">${esc(rectionTypeLabel(r))}</span>`:''}${f.translation?`<p lang="${currentLanguage()}">${esc(r[currentLanguage()]||translation(item))}</p>`:''}${f.example?(f.translation?rectionExample(r):highlightRectionExample(r)):''}</div>`).join('');
      return `<article class="term"><h3>${esc(item.fi)}</h3>${rows}</article>`;'''+js[end:]
 js=replace_once(js,"function renderDictionary(isRection) {",(TOOLS/'v219_runtime.js').read_text()+'\nfunction renderDictionary(isRection) {')
 js=replace_once(js,"if (cards.mode === 'rektiot') return item.rections.filter(r=>r.core).map(r=>({item, r}));", "if(isRectionDeck())return item.rections.filter(r=>cards.mode==='rektiot_all'||r.core).map(r=>({item,r}));")
 js=replace_once(js,"['rektiot','Keskeiset rektiot']", "['rektiot_all',`Kaikki rektiot ja rakenteet (${learningHelp.rectionAudit.rowCount})`],['rektiot',`Keskeiset rakenteet (${learningHelp.rectionAudit.coreRowCount})`]")
 js=replace_once(js,"cards.mode === 'rektiot' ? '' : button('direction'", "isRectionDeck() ? '' : button('direction'")
 js=replace_once(js,"const name = fi ? item.fi : r ? r.pattern : foreign;", "const name = r?(cards.flipped?(r.label||r.pattern):searchNormalize(item.fi).includes(searchNormalize(r.exampleTarget))?'Täydennä lause':item.fi):fi?item.fi:foreign;")
 js=replace_once(js,"${cards.flipped && r ? `<span lang=\"fi\">${esc(item.fi)}</span>` : ''}", "${r&&!cards.flipped?`<span class=\"card-example\"><span class=\"card-label\">Mikä muoto sopii?</span><span lang=\"fi\">${esc(r.exampleGap)}</span>${learningHelp.quiz[r.auditQuestion]?.cue?`<span class=\"muted\">${esc(learningHelp.quiz[r.auditQuestion].cue)}</span>`:''}</span>`:''}${cards.flipped&&r?`<span lang=\"fi\">${esc(item.fi)}</span><span class=\"muted\">${esc(rectionTypeLabel(r))}</span>`:''}")
 js=replace_once(js,"examples.push(...learningHelp.revision.questions);", "examples.push(...learningHelp.revision.questions);\nexamples.push(...learningHelp.rectionAudit.questions);\nexamples.push(...learningHelp.rectionAudit.exampleQuestions);")
 # Reset selector after toggling core so dropdown counts always match the selected subset.
 js=replace_once(js,"    renderResults(screen === 'rektiot');\n  }\n  if (target.id === 'card-topic'", "    if(screen==='rektiot'&&name==='core'){if(filters.rektiot.pattern&&!entries.some(w=>w.rections.some(r=>rectionMatches(r,filters.rektiot))))filters.rektiot.pattern='';renderDictionary(true);query('[data-filter=core]')?.focus({preventScroll:true});}else renderResults(screen==='rektiot');\n  }\n  if (target.id === 'card-topic'")
 js=replace_once(js,"${button('review-cards','Kertaa korteilla')}${definitionPool", "${button('review-cards','Kertaa korteilla')}${pending.some(([id])=>examples.some(q=>q[0]===id&&q[1]==='rektio'))?button('review-rections','Kertaa rektiot'):''}${definitionPool")
 js=replace_once(js,"  if (action === 'review-definitions')", "  if(action==='review-rections'){buildQuiz('rektio','',true);location.hash='harjoitukset';}\n  if (action === 'review-definitions')")
 # Translations and hints for every audited exercise are available in the selected language; retain FI hints too.
 js=replace_once(js,"? translated(help[{en:'hintEn', ru:'hintRu', uk:'hintUk'}[quiz.language]], quiz.language)", "? (help.hintFi?`<p lang=\"fi\">${esc(help.hintFi)}</p>`:'')+translated(help[{en:'hintEn', ru:'hintRu', uk:'hintUk'}[quiz.language]], quiz.language)")
 # Search in Rektiot covers translations of full examples and exact spelling is ranked first.
 js=replace_once(js,"...item.rections.flatMap(r=>[r.pattern,r.fi,r.en,r.ru,r.uk])", "...item.rections.flatMap(r=>[r.pattern,r.label,r.fi,r.en,r.ru,r.uk,...Object.values(learningHelp.sentences[r.fi]||{})])")
 js=replace_once(js,"(!isRection&&search?searchRank(a.item,search)-searchRank(b.item,search):0)", "(search?searchRank(a.item,search)-searchRank(b.item,search):0)")
 # Correct optional language handling and safe index guard on ordinary quiz choices.
 js=replace_once(js,"  if (!quiz || quiz.selected !== null) return;\n  const q = quiz.questions[quiz.index];\n  quiz.selected = q.options[index];", "  if (!quiz || quiz.selected !== null) return;\n  const q = quiz.questions[quiz.index];\n  if(!q||!Number.isInteger(index)||index<0||index>=q.options.length)return;\n  quiz.selected = q.options[index];")
 return js

def upgrade(root):
 root=Path(root); f=root/'index.html';page=f.read_text()
 def data(id):return json.loads(re.search(r'id="'+id+r'" type="application/json">(.*?)</script>',page,re.S).group(1))
 entries,h=audit(data('lexicon'),data('learning-help'));release=json.loads((TOOLS/'release.json').read_text());h['release']=release
 for id,obj in [('lexicon',entries),('learning-help',h)]:
  page,n=re.subn(r'(<script id="'+id+r'" type="application/json">)(.*?)(</script>)',lambda m:m[1]+embed(obj)+m[3],page,count=1,flags=re.S);assert n==1
 page,n=re.subn(r'<script>(.*?)</script>',lambda m:'<script>'+patch_runtime(m[1])+'</script>',page,count=1,flags=re.S);assert n==1
 page=replace_once(page,'</style>',(TOOLS/'v219_styles.css').read_text()+'</style>')
 page=page.replace('v2.1.8 · 10.12.2026','v2.1.9 · 10.12.2026').replace('Versio 2.1.8, julkaistu 10.12.2026','Versio 2.1.9, julkaistu 10.12.2026');assert 'v2.1.9 · 10.12.2026' in page
 f.write_text(page)
 sw=root/'sw.js';cache=sw.read_text().replace('v2.1.8-20261210','v2.1.9-20261210');assert 'v2.1.9-20261210' in cache;sw.write_text(cache)
 print('Rection audit:',h['rectionAudit']['wordCount'],'entries,',h['rectionAudit']['rowCount'],'structures;',len(h['rectionAudit']['questions']),'new tasks; types',h['rectionAudit']['typeCounts'])
