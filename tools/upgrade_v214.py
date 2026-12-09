"""Deterministic post-build integration for SuomiOpas 2.1.3 -> 2.1.5.
Keeps original data, source IDs, review and all legacy quiz modes intact.
No network calls, no git writes. Run from build.py after base build.
"""
from pathlib import Path
import json, re, hashlib
from build_practice import FORM_LABELS
TOOLS=Path(__file__).parent
LANGS=('en','ru','uk')
RELEASE={'version':'2.1.5','date':'2026-12-09'}
# Four choices of the same verb, including the reviewed answer. For the new
# exercise, tense is made explicit even where the paper permits another tense.
NEW_FORMS=[
('luotan','luottaa','luottavat','luotti'),('lisään','lisätä','lisää','lisättiin'),('ilmoitan','ilmoittaa','ilmoittavat','ilmoitti'),('keskustellaan','keskusteltiin','keskustelen','keskustelevat'),
('pääsen','pääsin','pääsee','päästä'),('selvisit','selviät','selvisi','selvitä'),('huolehtia','huolehdin','huolehtii','huolehdittiin'),('valmistaudutaan','valmistauduttiin','valmistaudun','valmistautua'),
('neuvotella','neuvottelen','neuvotellaan','neuvotteli'),('liittyy','liityn','liittyä','liittyi'),('johtuu','johtuvat','johtua','johtui'),('kuuluu','kuuluvat','kuulua','kuului'),
('vaikuttaa','vaikuttavat','vaikutti','vaikutetaan'),('valmistun','valmistuin','valmistuu','valmistua'),('Osallistuitko','Osallistutko','Osallistuiko','Osallistuvatko'),('pystyä','pystyn','pystyy','pystyttiin'),
('perustuu','perustuvat','perustua','perustui'),('tarkastellaan','tarkasteltiin','tarkastelee','tarkastella'),('jaetaan','jaettiin','jakaa','jakavat'),('sitoutua','sitoudun','sitoutuu','sitouduttiin'),
('testaa','testasi','testataan','testata'),('paneutuu','paneutuvat','paneutua','paneutui'),('keskusteltiin','keskustellaan','keskustelivat','keskustella'),('on riippuvainen','oli riippuvainen','ovat riippuvaisia','olla riippuvainen'),
('huolehtia','huolehtii','huolehtivat','huolehdittiin'),('tinkiä','tingin','tinkii','tingittiin'),('pyrin','pyrkii','pyrkiä','pyritään'),('pääse käsiksi','pääsevät käsiksi','päästä käsiksi','pääsi käsiksi'),
('kuuluu','kuuluvat','kuulua','kuului'),('näy','näkyy','näkyä','näkyi'),('otti vastuun','ottaa vastuun','ottavat vastuun','ottaa vastuu'),('pysty','pystyvät','pystyä','pystyi')]
# Same-form distractors for the existing one-step verb exercise, selected from
# the paper's groups wherever the form can fit. Cues disambiguate meanings.
SINGLE_DISTRACTORS=[
('keskustella','lisätä','selvitä'),('huolehtia','ilmoittaa','luottaa'),('lisää','keskustelee','luottaa'),('ilmoitetaan','lisätään','huolehditaan'),
('luotan','huolehdin','selviän'),('keskustelit','luotit','huolehdit'),('keskustella','lisätä','selvitä'),('neuvotellaan','valmistutaan','vaikutetaan'),
('valmistautua','liittyä','vaikuttaa'),('kuuluu','vaikuttaa','johtuu'),('liittyy','kuuluu','vaikuttaa'),('liittyy','valmistuu','johtuu'),
('liittyy','kuuluu','johtuu'),('neuvottelen','vaikutan','valmistaudun'),('Sitouduitko','Pystyitkö','Jaoitko'),('sitoutua','jakaa','osallistua'),
('liittyy','kuuluu','vaikuttaa'),('jaetaan','osallistutaan','sitoudutaan'),('tarkastellaan','testataan','arvioidaan'),('pystyä','osallistua','tarkastella'),
('tarkastelee','jakaa','paneutuu'),('testaa','pyrkii','huolehtii'),('paneuduttiin','tingittiin','testattiin'),('on kiinnostunut','on hyvä','on vastuussa'),
('keskustella','paneutua','testata'),('keskustella','huolehtia','paneutua'),('testaan','paneudun','tingin'),('näy','pysty','kuulu'),
('näkyy','vaikuttaa','perustuu'),('kuulu','pysty','pääse'),('pääsi käsiksi','kuului','pystyi'),('pääse','näy','kuulu')]
NEW_LABELS=['inf','inf','pr3','pass','pr1','im2','inf','pass','inf','pr3','pr3','pr3','pr3','pr1','im2q','inf','pr3','pass','pass','inf','pr3','pr3','passpast','pr3','inf','inf','pr1','neg','pr3','neg','im3','neg']
LABELS={k:v[0] for k,v in FORM_LABELS.items()}
LABELS.update(im2='imperfekti, sinä',im2q='imperfekti, sinä, kysymys -ko/-kö',passpast='passiivin imperfekti')
NEW_WORDS={
 'luottaa':('доверять','trust','довіряти','Luottaa + mihin? / keneen?','Uskoa jonkun luotettavuuteen.'),
 'lisätä':('добавлять','add','додавати','Lisätä + objekti + mihin?','Ottaa mukaan jotakin uutta.'),
 'ilmoittaa':('сообщать, уведомлять','inform, notify','повідомляти','Ilmoittaa + mistä?','Antaa tieto toiselle.'),
 'liittyä':('относиться, присоединяться','relate to, join','стосуватися, приєднуватися','Liittyä + mihin?','Olla yhteydessä johonkin.')}
NEW_TOPIC='Korkeakouluopinnot'
LESSON_TOPIC='Oppitunti 9.12.2026'
NEW_PHRASES={
'luottaa':{'fi':'luottaa lääkäriin','en':'trust the doctor','ru':'доверять врачу','uk':'довіряти лікарю'},
'lisätä':{'fi':'lisätä joku Moodleen','en':'add someone to Moodle','ru':'добавить кого-то в Moodle','uk':'додати когось до Moodle'},
'ilmoittaa':{'fi':'ilmoittaa aikataulusta','en':'inform about the schedule','ru':'сообщить о расписании','uk':'повідомити про розклад'},
'liittyä':{'fi':'liittyä aiheeseen','en':'relate to the topic','ru':'относиться к теме','uk':'стосуватися теми'}}
def embed(x): return json.dumps(x,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')
def unique(xs): return list(dict.fromkeys(xs))
def sample(xs,seed,n): return sorted(unique(xs),key=lambda x:hashlib.sha256((seed+'|'+x).encode()).hexdigest())[:n]
def replace_once(text,old,new):
    if text.count(old)!=1: raise ValueError(f'Expected exactly one patch anchor: {old[:100]!r}; got {text.count(old)}')
    return text.replace(old,new,1)
def form_cue(spec,answer,question,annotation=None):
    # Use the reviewed source annotation rather than guessing from the spelling.
    matches=[k for k,v in spec['forms'].items() if v.lower()==answer.lower()]
    if not matches: raise ValueError(f'Unreviewed verb form {answer}: {question}')
    if annotation is not None:
        if annotation not in matches: raise ValueError((question,annotation,matches))
        chosen=annotation
    elif len(matches)==1:
        chosen=matches[0]
    # Supplementary rection sentences use reviewed finite/infinitive templates.
    elif question.startswith(('En ','Emme ')) and 'neg' in matches: chosen='neg'
    elif question.startswith('___ kuva ') and 'imp' in matches: chosen='imp'
    elif question.startswith('Hän ') and 'pr3' in matches: chosen='pr3'
    elif question.startswith('Tämä voi ') and 'inf' in matches: chosen='inf'
    elif 'pr1' in matches and 'im1' in matches: chosen='pr1'
    else: raise ValueError(f'Ambiguous supplementary template: {question}: {matches}')
    return 'Käytä muotoa: '+LABELS.get(chosen, 'puhekielinen ilmaus' if chosen=='expression' else chosen)
def extend_data(entries,help_data,bank,source):
    assert len(entries)==439, 'Expected original 439 entries'
    assert help_data['practice']['counts']=={'aukot':695,'verbi':412}
    by_id={x['id']:x for x in entries}; qhelp=help_data['quiz']; sentences=help_data['sentences']; groups={g['group']:g['lemmas'] for g in source['source_groups']}
    two=[]; new_questions=[]
    # First derive 412 additional form questions from the verified v2.1.3 bank.
    # Convert original distractors to lemmas when uniquely recognizable; for
    # collisions choose unrelated families from the same existing bank.
    annotations={a['source']:a['form'] for a in bank['sources']}
    coverage={c['questionId']:c for c in help_data['practice']['coverage']}
    specs=bank['lexemes']; verb_specs={k:v for k,v in specs.items() if isinstance(v.get('forms'),dict)}
    for ident,kind,text,answer,alts,explanation,qid in help_data['practice']['questions']:
        if kind!='verbi': continue
        spec=verb_specs[ident]; qh=qhelp[qid]; lemma=spec['lemma']
        related=[]
        for alt in alts.split('|'):
            candidates=[s['lemma'] for k,s in verb_specs.items() if k!=ident and s.get('family')!=spec.get('family') and alt in s['forms'].values() and s['lemma']!=lemma]
            related.extend(sample(candidates,qid+alt,1))
        pool=[s['lemma'] for k,s in verb_specs.items() if k!=ident and s.get('family')!=spec.get('family') and s['lemma']!=lemma and s['lemma'].split()[0]!=lemma.split()[0]]
        verbs=unique([lemma,*related,*sample(pool,qid,12)])[:4]
        forms=[answer,*sample([v for v in spec['forms'].values() if v.lower()!=answer.lower()],qid,3)]
        c=coverage[qid]
        label=form_cue(spec,answer,text,annotations[c['source']] if c['origin']=='dictionary' else None)
        meaning=qh.get('cue','')
        qh['requiredForm']=label
        two.append(dict(id=ident,questionId=qid,lemma=lemma,text=text,answer=answer,verbs=verbs,forms=forms,meaningCue=meaning,formCue=label,explanation=explanation))
    assert len(two)==412
    for n,item in enumerate(source['items']):
        ident=item['lemma']; answer=item['answer']; sentence=item['sentence']; text=item['prompt']; pattern=item['rection']; translations=item['translations']; hint=item['vinkki']; qid=item['id']; forms=list(NEW_FORMS[n]); label=LABELS[NEW_LABELS[n]]
        if n==18: # Correct numeral agreement; preserve unedited source JSON.
            text=text.replace('viiteen toisiaan seuraaviin vaiheisiin','viiteen toisiaan seuraavaan vaiheeseen')
            sentence=sentence.replace('viiteen toisiaan seuraaviin vaiheisiin','viiteen toisiaan seuraavaan vaiheeseen')
        assert len(set(forms))==4 and answer in forms and text.replace('___',answer)==sentence,(qid,text,answer,sentence)
        if ident not in by_id:
            ru,en,uk,card,definition=NEW_WORDS[ident]
            word=dict(id=ident,fi=ident,aliases=[],ru=[ru],en=[en],uk=[uk],topics=[NEW_TOPIC],examples=[],forms=[],definitions=[definition],rections=[],cardPattern=card,source='Valmentava: 9.12.2026',phrase={'fi':ident})
            entries.append(word);by_id[ident]=word
        word=by_id[ident]
        if sentence not in word['examples']:word['examples'].append(sentence)
        if LESSON_TOPIC not in word['topics']:word['topics'].append(LESSON_TOPIC)
        word.setdefault('decemberExamples',[]).append(sentence)
        if not word['rections'] and ident in NEW_WORDS:
            word['rections'].append(dict(pattern=pattern[0].upper()+pattern[1:],fi=sentence,ru=word['ru'][0],en=word['en'][0],uk=word['uk'][0],core=False))
            word['phrase']=NEW_PHRASES[ident].copy()
        if sentence in sentences and sentences[sentence]!=translations: raise ValueError(f'Translation conflict: {sentence}')
        sentences[sentence]=dict(translations)
        # Explicit tense/person labels make the answer unique in a multiple-choice exercise.
        formcue='Käytä muotoa: '+label
        explain=f'{ident} → {answer}. {formcue}. Rektio: {pattern}.'
        semantic=hint['fi'].split('. ')[0].rstrip('.')+'.'
        # A few hints contain the exact target. The paper's sentence and original group
        # are always visible; avoid putting answer-revealing hints in the visible cue.
        if re.search(r'(?<!\w)'+re.escape(ident)+r'(?!\w)',semantic,re.I): semantic='Valitse merkitykseen sopiva verbi.'
        base_help=dict(sentence=sentence,completed=dict(translations),fullTranslation=True,**translations)
        base_help.update(hintEn=hint['en'],hintRu=hint['ru'],hintUk=hint['uk'],hintFi=hint['fi'])
        # Existing gap and single-step verb modes retain their four-choice contract.
        for kind in ('aukot','verbi'):
            key=qid+'-'+kind
            if kind=='aukot': alternatives=[v for v in forms if v!=answer]; cue=f'Vihjesana: {ident} · {label}'
            else:
                # Use distinct verbs in this legacy meaning-only mode. Avoid showing a
                # different grammatical form of the target as a distractor.
                alternatives=list(SINGLE_DISTRACTORS[n]);cue=semantic+' '+formcue
            assert len(set(alternatives))==3 and answer not in alternatives
            qhelp[key]={**base_help,'cue':semantic if kind=='verbi' else f'Vihjesana: {ident}', 'requiredForm':formcue}
            new_questions.append([ident,kind,text,answer,'|'.join(alternatives),explain,key])
        two.append(dict(id=ident,questionId=qid+'-verbi',lemma=ident,text=text,answer=answer,verbs=list(groups[item['group']]),forms=forms,meaningCue=semantic,formCue=formcue,explanation=explain))
    assert len(entries)==443 and len(two)==444 and len(new_questions)==64
    for q in two:
        assert q['lemma'] in q['verbs'] and len(set(q['verbs']))==len(q['verbs']) and len(q['verbs'])>=4 and len(q['forms'])==len({v.lower() for v in q['forms']})==4 and q['answer'] in q['forms'],q
        assert q['questionId'] in qhelp
    help_data['twoStage']=two
    help_data['decemberPractice']=new_questions
    help_data['release']=RELEASE.copy()
    return entries,help_data

def patch_runtime(js):
    runtime=(TOOLS/'v214_runtime.js').read_text()
    js=replace_once(js,"const kinds = {sekoitus:",runtime+"\nconst kinds = {sekoitus:")
    js=replace_once(js,"verbi:'Valitse sopiva verbi'};","verbi:'Valitse sopiva verbi', verbi_muoto:'Valitse sopiva verbi ja taivuta se oikein', verbi_muoto_0912:'Oppitunnin tehtävät 9.12. (32)'};")
    js=replace_once(js, 'sentenceExample(example), ...inflections.map(form', 'sentenceExample(example), ...(item.decemberExamples||[]).filter(s=>s!==example).map(sentenceExample), ...inflections.map(form')
    js=replace_once(js,'examples.push(...learningHelp.practice.questions);','examples.push(...learningHelp.practice.questions);\nexamples.push(...learningHelp.decemberPractice);')
    js=replace_once(js,'function quizAvailable(kind,topic) {','function quizAvailable(kind,topic) {\n  if(isTwoStageKind(kind))return twoStagePool(topic,kind).length;')
    js=replace_once(js,'function buildQuiz(kind, topic, review = false) {','function buildQuiz(kind, topic, review = false) {\n  if(isTwoStageKind(kind))return twoStageBuild(kind,topic,review);')
    js=replace_once(js,'  const done = quiz.selected !== null, correct = quiz.selected === q.answer;','  if(isTwoStageKind(quiz.kind)&&twoStageRender())return;\n  const done = quiz.selected !== null, correct = quiz.selected === q.answer;')
    js=replace_once(js,'${help?.cue ? `<p class="quiz-cue">${esc(help.cue)}</p>` : \'\'}<h2 class="question"','${help?.cue ? `<p class="quiz-cue">${esc(help.cue)}</p>` : \'\'}${help?.requiredForm ? `<p class="required-form">${esc(help.requiredForm)}</p>` : \'\'}<h2 class="question"')
    js=replace_once(js,"  if (target.dataset.answer !== undefined) return answer(Number(target.dataset.answer));","  if (target.dataset.verbChoice !== undefined) return twoStageChooseVerb(Number(target.dataset.verbChoice));\n  if (target.dataset.formChoice !== undefined) return twoStageChooseForm(Number(target.dataset.formChoice));\n  if (target.dataset.answer !== undefined) return answer(Number(target.dataset.answer));")
    js=replace_once(js,"      cards.index = (cards.index + (action === 'previous' ? n-1 : 1)) % n;","""      if (!n) return;
      if (action === 'next-card' && cards.index === n-1) {
        const last=cards.deck[cards.index];
        buildDeck();
        if(cards.deck.length>1&&cards.deck[0].item.id===last.item.id&&cards.deck[0].r?.pattern===last.r?.pattern){
          const swap=cards.deck.findIndex(c=>c.item.id!==last.item.id||c.r?.pattern!==last.r?.pattern);
          if(swap>0)[cards.deck[0],cards.deck[swap]]=[cards.deck[swap],cards.deck[0]];
        }
      } else cards.index=(cards.index+(action==='previous'?n-1:1))%n;""")
    return js

def upgrade_page(page,bank,source):
    def data(id):return json.loads(re.search(r'id="'+id+r'" type="application/json">(.*?)</script>',page,re.S).group(1))
    entries,help_data=extend_data(data('lexicon'),data('learning-help'),bank,source)
    for id,obj in [('lexicon',entries),('learning-help',help_data)]:
        pattern=r'(<script id="'+id+r'" type="application/json">)(.*?)(</script>)'
        page,n=re.subn(pattern,lambda m:m[1]+embed(obj)+m[3],page,count=1,flags=re.S);assert n==1
    page,n=re.subn(r'<script>(.*?)</script>',lambda m:'<script>'+patch_runtime(m[1])+'</script>',page,count=1,flags=re.S);assert n==1
    page=replace_once(page,'</style>',(TOOLS/'v214_styles.css').read_text()+'</style>')
    page=page.replace('v2.1.3 · 05.12.2026','v2.1.5 · 09.12.2026').replace('Versio 2.1.3, julkaistu 05.12.2026','Versio 2.1.5, julkaistu 09.12.2026')
    return page

def upgrade(root):
    root=Path(root);page=root/'index.html'
    bank=json.loads((root/'tools/practice-bank.json').read_text());source=json.loads((TOOLS/'verbirektiot-2026-12-09.json').read_text())
    old=page.read_text();new=upgrade_page(old,bank,source);page.write_text(new)
    sw=root/'sw.js';cache=sw.read_text().replace('v2.1.3-20261205','v2.1.5-20261209');assert 'v2.1.5-20261209' in cache;sw.write_text(cache)
if __name__=='__main__':
    upgrade(TOOLS.parent)
