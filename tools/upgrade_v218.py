"""Audit and consolidate the v2.1.7 shared vocabulary. Offline and reproducible."""
from pathlib import Path
import csv, json, re, hashlib
from upgrade_v214 import replace_once, embed
from upgrade_v217 import tsv, tr, unique, REUSE
TOOLS=Path(__file__).parent
LANGS=('ru','en','uk')
MERGES={'ala-aste':'alakoulu','yläaste':'yläkoulu','ammattikoulu':'ammattioppilaitos','opiskeluterveydenhuolto':'opiskelijaterveydenhuolto'}
EXTRA_ALIASES={'edelleen / vieläkin':['edelleen','vieläkin'],'ensimmäistä kertaa':['ekaa kertaa'],'koko ajan':['koko sen ajan'],'työn ohella':['työni ohella'],'välivuosi':['välivuosi opiskelusta'],'hops':['henkilökohtainen opintosuunnitelma'],'opintopiste':['op']}
# Exact target, three reviewed wrong forms and a visible instruction. Source sentences
# and translations remain in definitions_1012.tsv; do not generate a second translation.
LESSON_GAPS=[
 ('yhteishaussa',['yhteishaun','yhteishausta','yhteishakua'],'inessiivi (missä?)'),
 ('hakuaika',['hakuajan','hakuaikaa','hakuajassa'],'yksikön nominatiivi (imperatiivi, kokonaisobjekti)'),
 ('kandidaatin tutkinnon',['kandidaatin tutkintoon','kandidaatin tutkinnosta','kandidaatin tutkinnolla'],'genetiivi (kokonaisobjekti)'),
 ('korkeakoulututkintoa',['korkeakoulututkinnon','korkeakoulututkintoon','korkeakoulututkinnosta'],'partitiivi (edellyttää + mitä?)'),
 ('Oppivelvollisuus',['oppivelvollisuutta','oppivelvollisuuteen','oppivelvollisuudesta'],'nominatiivi (subjekti)'),
 ('Ammattikorkeakoulussa',['ammattikorkeakouluun','ammattikorkeakoulusta','ammattikorkeakoululla'],'inessiivi (missä?)'),
 ('Yliopistossa',['yliopistoon','yliopistosta','yliopiston'],'inessiivi (missä?)'),
 ('Oppilaitos',['oppilaitoksen','oppilaitosta','oppilaitoksessa'],'nominatiivi (subjekti)'),
 ('Valmentava koulutus',['valmentavaa koulutusta','valmentavan koulutuksen','valmentavassa koulutuksessa'],'nominatiivi (subjekti)'),
 ('toisen asteen koulutukseen',['toisen asteen koulutuksessa','toisen asteen koulutuksesta','toisen asteen koulutuksella'],'illatiivi (hakea + mihin?)'),
 ('ammatillisen perustutkinnon',['ammatilliseen perustutkintoon','ammatillisesta perustutkinnosta','ammatillisella perustutkinnolla'],'genetiivi (kokonaisobjekti)'),
 ('esiopetuksen',['esiopetukseen','esiopetuksesta','esiopetuksessa'],'genetiivi (kokonaisobjekti)'),
 ('Alakoulussa',['alakouluun','alakoulusta','alakoulun'],'inessiivi (missä?)'),
 ('Yläkoulussa',['yläkouluun','yläkoulusta','yläkoulun'],'inessiivi (missä?)'),
 ('Ammattioppilaitoksessa',['ammattioppilaitokseen','ammattioppilaitoksesta','ammattioppilaitoksen'],'inessiivi (missä?)'),
 ('Ylioppilastutkinnon',['ylioppilastutkintoon','ylioppilastutkinnosta','ylioppilastutkinnolla'],'genetiivi (kokonaisobjekti)'),
 ('Varhaiskasvatus',['varhaiskasvatusta','varhaiskasvatuksen','varhaiskasvatuksessa'],'nominatiivi (subjekti)'),
 ('Maisterin tutkinnon',['maisterin tutkintoa','maisterin tutkinnossa','maisterin tutkintoon'],'genetiivi (jälkeen + genetiivi)'),
 ('Aikuiskoulutus',['aikuiskoulutusta','aikuiskoulutuksen','aikuiskoulutuksessa'],'nominatiivi (subjekti)'),
 ('Lisensiaatin tutkinnon',['lisensiaatin tutkintoon','lisensiaatin tutkinnosta','lisensiaatin tutkinnolla'],'genetiivi (suorittaminen)'),
 ('Tohtorin tutkintoon',['tohtorin tutkinnosta','tohtorin tutkinnossa','tohtorin tutkinnolla'],'illatiivi (kuulua + mihin?)'),
 ('Korkea-asteen koulutus',['korkea-asteen koulutusta','korkea-asteen koulutuksen','korkea-asteen koulutuksessa'],'nominatiivi (subjekti)'),
]
# Restored exact examples from the earlier class sources; authored variants are marked.
# id, sentence, translations RU/EN/UK, target, form distractors, cue, meaning cue,
# verb lemmas (if any), same-form lexical distractors
VERB_EXAMPLES=[
 ('tykätä','En tykännyt koulunkäynnistä.',('Мне не нравилось ходить в школу.','I did not like going to school.','Мені не подобалося ходити до школи.'),'tykännyt',['tykkää','tykkäsin','tykätä'],'kielteinen imperfekti, minä (NUT-partisiippi)','Puhuja ei pitänyt koulunkäynnistä.',['tykätä','valmistua','riippua','selvitä'],['valmistunut','riippunut','selvinnyt']),
 ('tykätä','Tykkäsin erityisesti äidinkielestä ja liikunnasta.',('Мне особенно нравились родной язык и физкультура.','I especially liked mother tongue and physical education.','Мені особливо подобалися рідна мова й фізкультура.'),'Tykkäsin',['tykkään','tykkäät','tykkäsimme'],'imperfekti, minä','Puhuja piti erityisesti kahdesta oppiaineesta.',['tykätä','valmistua','tinkiä','johtua'],['valmistuin','tingin','johduin']),
 ('kiinnostua','Kiinnostuin alasta.',('Я заинтересовался этой специальностью.','I became interested in the field.','Я зацікавився цією галуззю.'),'Kiinnostuin',['kiinnostun','kiinnostuit','kiinnostumme'],'imperfekti, minä','Ala alkoi tuntua kiinnostavalta.',['kiinnostua','valmistua','tinkiä','huolehtia'],['valmistuin','tingin','huolehdin']),
 ('hakea','Hain ammattikouluun opiskelemaan kartoittajan ammattitutkintoa.',('Я подал заявление в профессиональное училище, чтобы получить квалификацию геодезиста.','I applied to a vocational school to study for a surveyor’s vocational qualification.','Я подав заяву до професійного училища, щоб здобути кваліфікацію геодезиста.'),'Hain',['haen','haimme','hakea'],'imperfekti, minä','Puhuja jätti hakemuksen oppilaitokseen.',['hakea','valmistua','tutkia','tinkiä'],['valmistuin','tutkin','tingin']),
 ('opiskella','Opiskelin vuoden verran musiikkiteatteria kansanopistossa Mikkelissä.',('Я около года изучал музыкальный театр в народном училище в Миккели.','I studied musical theatre for about a year at a folk high school in Mikkeli.','Я близько року вивчав музичний театр у народному училищі в Міккелі.'),'Opiskelin',['opiskelen','opiskelemme','opiskelit'],'imperfekti, minä','Puhuja hankki tietoa ja taitoja oppilaitoksessa.',['opiskella','tinkiä','valmistua','ilmoittautua'],['tingin','valmistuin','ilmoittauduin']),
 ('työskennellä','Työskentelin tarjoilijana.',('Я работал официантом.','I worked as a waiter.','Я працював офіціантом.'),'Työskentelin',['työskentelen','työskentelet','työskentelimme'],'imperfekti, minä','Puhuja teki työtä tarjoilijan ammatissa.',['työskennellä','valmistua','tutustua','perustua'],['valmistuin','tutustuin','perustuin']),
 ('tykätä','Tykkään tanssia.',('Мне нравится танцевать.','I like dancing.','Мені подобається танцювати.'),'Tykkään',['tykkäsin','tykkäät','tykkäämme'],'preesens, minä','Tanssiminen on puhujalle mieluisaa.',['tykätä','johtua','perustua','tinkiä'],['johdun','perustun','tingin']),
 ('käyttää tekoälyä tiedonhakuun','Käytän tekoälyä tiedonhakuun opintojeni aikana.',('Я использую ИИ для поиска информации во время учёбы.','I use AI to search for information during my studies.','Я використовую ШІ для пошуку інформації під час навчання.'),'Käytän',['käytin','käytät','käytämme'],'preesens, minä','Puhuja hyödyntää tekoälyä tiedon etsimisen välineenä.',['käyttää','valvoa','tulkita','tallentaa'],['valvon','tulkitsen','tallennan']),
 ('suorittaa tehtäviä','Tekoäly voi suorittaa tehtäviä nopeasti, mutta käyttäjän täytyy arvioida vastauksia kriittisesti.',('ИИ может быстро выполнять задания, но пользователь должен критически оценивать ответы.','AI can complete tasks quickly, but the user must critically evaluate the answers.','ШІ може швидко виконувати завдання, але користувач має критично оцінювати відповіді.'),'suorittaa',['suoritan','suoritti','suorittamaan'],'A-infinitiivi (voi + perusmuoto)','Tekoäly tekee annetut tehtävät.',['suorittaa','tinkiä','riippua','selvitä'],['tinkiä','riippua','selvitä']),
]
# Additional examples restored from Itsestä kertominen (2).docx. The source
# uses slashes between alternatives; each alternative is a complete sentence here.
SELF_VERBS=[
 ('osata','Osaan tehdä suomen kielen tehtäviä ja osaan opettaa suomen kieltä.',('Я умею выполнять задания по финскому языку и преподавать финский язык.','I can do Finnish-language exercises and teach Finnish.','Я вмію виконувати завдання з фінської мови та викладати фінську.'),'Osaan',['osasin','osaat','osaamme'],'preesens, minä','Puhujalla on taitoa tehdä tehtäviä ja opettaa kieltä.',['osata','valmistua','riippua','tinkiä'],['valmistun','riipun','tingin']),
 ('olla hyvä','Olen hyvä kirjoittamaan erilaisia tekstejä.',('Я хорошо умею писать разные тексты.','I am good at writing different kinds of texts.','Я добре вмію писати різні тексти.'),'Olen hyvä',['olet hyvä','olin hyvä','olemme hyviä'],'preesens, minä','Puhuja osaa kirjoittaa erilaisia tekstejä taitavasti.',['olla hyvä','olla riippuvainen','olla vastuussa','olla kiinnostunut'],['olen riippuvainen','olen vastuussa','olen kiinnostunut']),
 ('suorittaa','Olen suorittanut filosofian maisterin tutkinnon.',('Я получил степень магистра философии.','I have completed a Master of Arts degree.','Я здобув ступінь магістра філософії.'),'suorittanut',['suorittaa','suoritin','suorittaneet'],'perfekti, minä (NUT-partisiippi)','Puhuja on saanut tutkinnon valmiiksi.',['suorittaa','tinkiä','huolehtia','tutustua'],['tinkinyt','huolehtinut','tutustunut']),
 ('valmistua','Olen valmistunut filosofian maisteriksi.',('Я окончил обучение и получил степень магистра философии.','I have graduated with a Master of Arts degree.','Я закінчив навчання і здобув ступінь магістра філософії.'),'valmistunut',['valmistun','valmistuin','valmistuneet'],'perfekti, minä (NUT-partisiippi)','Puhuja on saanut uuden tutkinnon ja tutkintonimikkeen.',['valmistua','selvitä','tinkiä','tutustua'],['selvinnyt','tinkinyt','tutustunut']),
 ('työskennellä','Olen työskennellyt Itä-Suomen yliopistossa suomen kielen opettajana.',('Я работал преподавателем финского языка в Университете Восточной Финляндии.','I have worked as a Finnish-language teacher at the University of Eastern Finland.','Я працював викладачем фінської мови в Університеті Східної Фінляндії.'),'työskennellyt',['työskentelen','työskentelin','työskennelleet'],'perfekti, minä (NUT-partisiippi)','Puhujalla on kokemusta opettajan työstä.',['työskennellä','valmistua','perustua','tutustua'],['valmistunut','perustunut','tutustunut']),
 ('aikoa','Tulevaisuudessa aion opiskella lisää.',('В будущем я намерен продолжать учиться.','I intend to study more in the future.','У майбутньому я маю намір продовжувати навчання.'),'aion',['aikoo','aioin','aikovat'],'preesens, minä','Puhujalla on tulevaisuutta koskeva suunnitelma.',['aikoa','riippua','tinkiä','valmistua'],['riipun','tingin','valmistun']),
 ('haluta','Tulevaisuudessa haluan opiskella lisää.',('В будущем я хочу продолжать учиться.','I want to study more in the future.','У майбутньому я хочу продовжувати навчання.'),'haluan',['halusin','haluat','haluamme'],'preesens, minä','Puhujalla on oma toive jatkaa opiskelua.',['haluta','johtua','perustua','tinkiä'],['johdun','perustun','tingin']),
]
SELF_NOUNS=[
 ('viestintätaidot','Minulla on hyvät viestintätaidot.',('У меня хорошие навыки общения.','I have good communication skills.','У мене хороші комунікативні навички.'),'viestintätaidot',['viestintätaitoja','viestintätaitojen','viestintätaidoissa'],'monikon nominatiivi (hyvät)'),
 ('sosiaaliset taidot','Minulla on hyvät sosiaaliset taidot.',('У меня хорошие социальные навыки.','I have good social skills.','У мене хороші соціальні навички.'),'sosiaaliset taidot',['sosiaalisia taitoja','sosiaalisten taitojen','sosiaalisissa taidoissa'],'monikon nominatiivi (hyvät)'),
 ('koulutus','Minulla on humanistisen alan koulutus.',('У меня гуманитарное образование.','I have an education in the humanities.','Я маю гуманітарну освіту.'),'koulutus',['koulutuksen','koulutuksessa','koulutukseen'],'nominatiivi (omistuslause)'),
 ('maisteri','Olen koulutukseltani filosofian maisteri.',('По образованию я магистр философии.','I hold a Master of Arts degree.','За освітою я магістр філософії.'),'maisteri',['maisterin','maisterille','maisterista'],'nominatiivi (predikatiivi)'),
 ('opettaja','Olen koulutukseltani suomen kielen opettaja.',('По образованию я преподаватель финского языка.','I am a Finnish-language teacher by training.','За освітою я викладач фінської мови.'),'opettaja',['opettajaksi','opettajasta','opettajan'],'nominatiivi (predikatiivi)'),
]
TIME_WORDS=[
 ('vuoden verran','vuoden verran',['yhden vuoden'],'около года; в течение года','for about a year','близько року; протягом року','Opiskelin vuoden verran musiikkiteatteria kansanopistossa Mikkelissä.','vuoden verran',['vuotta verran','vuodessa verran','vuodesta verran'],'genetiivi + verran'),
 ('vuodesta … vuoteen …','vuodesta … vuoteen …',['vuodesta 2008 vuoteen 2011'],'с … года по … год','from … to … (years)','з … року до … року','Opiskelin siellä vuodesta 2008 vuoteen 2011.','vuodesta 2008 vuoteen 2011',['vuodessa 2008 vuodessa 2011','vuoteen 2008 vuodesta 2011','vuonna 2008 vuonna 2011'],'elatiivi + illatiivi (mistä lähtien – mihin asti?)')]
AI_NOUNS=[
 ('kehote','Hyvä kehote auttaa tekoälyä tuottamaan laadukkaita vastauksia.',('Хороший запрос помогает ИИ давать качественные ответы.','A good prompt helps AI produce high-quality answers.','Хороший запит допомагає ШІ давати якісні відповіді.'),'kehote',['kehotteen','kehotetta','kehotteeseen'],'nominatiivi (subjekti)'),
 ('tietosuoja','Tietosuoja ja tekijänoikeudet täytyy huomioida tekoälyä käytettäessä.',('При использовании ИИ необходимо учитывать защиту персональных данных и авторские права.','Data protection and copyright must be taken into account when using AI.','Під час використання ШІ потрібно враховувати захист персональних даних і авторські права.'),'Tietosuoja',['tietosuojaan','tietosuojassa','tietosuojasta'],'nominatiivi (täytyy-rakenne, kokonaisobjekti)')]

def canonical(id):return MERGES.get(id,id)
def norm(text):return text.strip().casefold()
def key(s):return hashlib.sha256(s.encode()).hexdigest()[:16]
def field_union(a,b):return unique([*a,*b])
def add_example(word,sentence,translation,h):
 old=h['sentences'].setdefault(sentence,translation)
 assert all(old.get(l) for l in LANGS),sentence
 if sentence not in word['examples'] and sentence not in word.get('definitionExamples',[]):
  word['examples'].append(sentence)
  word.setdefault('revisionExamples',[]).append(sentence)

def revise_data(entries,h):
 assert len(entries)==449 and len(h['definitions']['rows'])==184
 by={w['id']:w for w in entries}
 for old,new in MERGES.items():
  src,dst=by[old],by[new]
  assert not src.get('morphology') and not src.get('core') and not src.get('cardPattern') and not src['definitions']
  for field in ('aliases','ru','en','uk','topics','examples','forms','rections','definitionExamples','lessonAliases'):
   if field=='rections':
    assert not src[field],old
    continue
   if src.get(field):dst[field]=field_union(dst.get(field,[]),src[field])
  dst['aliases']=field_union(dst['aliases'],[src['fi']]);dst['lessonAliases']=field_union(dst.get('lessonAliases',[]),[src['fi']])
  dst.setdefault('revisionExamples',[]).extend(x for x in src['examples'] if x not in dst.get('revisionExamples',[]))
  dst.setdefault('sourceVariants',[]).append({'id':old,'phrase':src['phrase'],'source':src['source']})
  entries.remove(src);del by[old]
 # Keep all question IDs, remap only the shared word IDs. Legacy source files remain unchanged.
 for qs in [h['practice']['questions'],h['decemberPractice'],h['culture']['questions'],h['rektio']['questions']]:
  for q in qs:q[0]=canonical(q[0])
 for row in h['practice']['coverage']:row['lexemeId']=canonical(row['lexemeId'])
 for q in h['twoStage']:q['id']=canonical(q['id'])
 for row in h['definitions']['rows']:
  row['id']=canonical(row['id']);row['distractors']=[unique([canonical(id) for id in group if canonical(id)!=row['id']]) for group in row['distractors']];row['exclude']=unique([canonical(x) for x in row['exclude'] if canonical(x)!=row['id']])
 for q in h['grammar']['gaps']:q['lexemeIds']=unique([canonical(x) for x in q['lexemeIds']])
 for field in ('added','lexemeIds'):h['culture'][field]=unique([canonical(x) for x in h['culture'][field]])
 for ident,aliases in EXTRA_ALIASES.items():by[ident]['aliases']=field_union(by[ident]['aliases'],aliases)
 # Preserve the source definition, not an accidentally imported fragment of its heading.
 corrections={'monimuoto-opiskelu':'opiskelu – ','opinto-ohjaaja':'ohjaaja – ','vaihto-opinnot':'opinnot – ','avoin yliopisto':'– '}
 for row in h['definitions']['rows']:
  prefix=corrections.get(row['id'])
  if prefix and row['original'].startswith(prefix):
   old=row['original'];new=old[len(prefix):];row['importedOriginal']=old;row['original']=new
   word=by[row['id']];word['definitions']=[new if x==old else x for x in word['definitions']]
   if row['text'].startswith(prefix):row['text']=row['text'][len(prefix):]
 # A source phrase should also be visible in the correct study topic.
 for ident in ['tykätä','kiinnostua','hakea','opiskella','valmistua','tuntua','työskennellä']:
  by[ident]['topics']=field_union(by[ident]['topics'],['Itsestä kertominen'])
 by['välivuosi']['topics']=field_union(by['välivuosi']['topics'],['Korkeakouluopinnot'])
 # Fix the existing example for tykätä + A-infinitive; it was a rection example instead.
 for r in by['tykätä']['rections']:
  if r['pattern']=='A-infinitiivi':r['fi']='Tykkään tanssia.'
 # Build the revision's reviewed gap/verb rows. Legacy and December pools stay separate.
 questions=[];coverage=[];two_count=0
 def add(ident,sentence,target,wrong,form,source,kind='aukot',meaning=None,verbs=None,form_options=None):
  nonlocal two_count
  assert target in sentence,(ident,target,sentence)
  text=re.sub(r'(?<!\w)'+re.escape(target)+r'(?!\w)','___',sentence,flags=re.I);answer=target.lower();wrong=[x.lower() for x in wrong]
  assert len(set([answer,*wrong]))==4,(ident,answer,wrong)
  qid='audit218-'+kind+'-'+key(ident+'\0'+sentence+'\0'+target)
  assert qid not in h['quiz']
  translation=h['sentences'][sentence];label='Käytä muotoa: '+form
  if text.count('___')>1:label+=' · Täytä aukot samalla muodolla.'
  lemma=by[ident]['fi'];explanation=f'{lemma} → {answer}. {label}.'
  hint_fi=f'{label}. '+(meaning if kind=='verbi' and meaning else f'Vihjesana: {lemma}.')
  # The instruction is explicit in Finnish. The translated hint explains the
  # relevant form, without giving the actual answer before the choice.
  form_tr=FORM_TRANSLATIONS.get(form)
  assert form_tr,form
  hints={l:({'ru':'Используй форму: ','en':'Use the form: ','uk':'Використай форму: '}[l]+form_tr[i]+'. '+({'ru':'Начальное слово: ','en':'Dictionary entry: ','uk':'Початкове слово: '}[l]+lemma+'.' if kind=='aukot' else '')) for i,l in enumerate(LANGS)}
  h['quiz'][qid]={**translation,'sentence':sentence,'completed':dict(translation),'fullTranslation':True,'cue':meaning if kind=='verbi' else f'Vihjesana: {lemma}', 'requiredForm':label,'hintFi':hint_fi,**{'hint'+l.title():hints[l] for l in LANGS}}
  questions.append([ident,kind,text,answer,'|'.join(wrong),explanation,qid]);coverage.append({'questionId':qid,'lexemeId':ident,'source':key(sentence),'kind':kind,'origin':source})
  if kind=='verbi':
   # These phrases have explicit finite/infinitive target verbs, rather than
   # grammatical answers guessed from translated glosses.
   assert len(set(verbs))==4 and len(set([x.lower() for x in form_options]))==4 and answer in [x.lower() for x in form_options]
   h['twoStage'].append(dict(id=ident,questionId=qid,lemma=verbs[0],text=text,answer=answer,verbs=verbs,forms=[x.lower() for x in form_options],meaningCue=meaning,formCue=label,explanation=explanation));two_count+=1
 for row,(target,wrong,form) in zip(tsv('definitions_1012.tsv'),LESSON_GAPS,strict=True):
  ident=REUSE.get(row[0],row[0]);sentence=row[10];add(ident,sentence,target,wrong,form,'education-1012')
 for ident,sentence,translations,target,wrong,form,meaning,verbs,verb_wrong in VERB_EXAMPLES+SELF_VERBS:
  word=by[ident];source='Itsestä kertominen' if any(r[1]==sentence for r in SELF_VERBS) else 'Tekoälysanastoa' if ident in ('käyttää tekoälyä tiedonhakuun','suorittaa tehtäviä') else 'Tärkeät sanat tekstistä' if sentence!='Tykkään tanssia.' else 'SuomiOpas: rection example'
  add_example(word,sentence,tr(translations),h)
  add(ident,sentence,target,wrong,form,source)
  add(ident,sentence,target,verb_wrong,form,source,'verbi',meaning,verbs,[target,*wrong])
 good=by['olla hyvä'];good['cardPattern']='olla hyvä + missä? (-misessa/-misessä) / -maan/-mään'
 good['rections'].append(dict(pattern='-maan / -mään',fi='Olen hyvä kirjoittamaan erilaisia tekstejä.',ru=good['ru'][0],en=good['en'][0],uk=good['uk'][0],core=False))
 for ident,sentence,translations,target,wrong,form in SELF_NOUNS:
  by[ident]['topics']=field_union(by[ident]['topics'],['Itsestä kertominen'])
  add_example(by[ident],sentence,tr(translations),h);add(ident,sentence,target,wrong,form,'Itsestä kertominen')
 for ident,term,aliases,ru,en,uk,sentence,target,wrong,form in TIME_WORDS:
  assert ident not in by
  word=dict(id=ident,fi=term,aliases=aliases,ru=[ru],en=[en],uk=[uk],topics=['Aika ja ilmaukset'],examples=[],forms=[],definitions=[],rections=[],cardPattern='',source='Tärkeät sanat tekstistä',phrase={'fi':term})
  entries.append(word);by[ident]=word
  translations=h['sentences'].get(sentence) or tr(('Я учился там с 2008 по 2011 год.','I studied there from 2008 to 2011.','Я навчався там з 2008 до 2011 року.'))
  add_example(word,sentence,translations,h);add(ident,sentence,target,wrong,form,'Tärkeät sanat tekstistä')
 for ident,sentence,translations,target,wrong,form in AI_NOUNS:
  add_example(by[ident],sentence,tr(translations),h);add(ident,sentence,target,wrong,form,'Tekoälysanastoa')
 # The teacher's Opiskelusanastoa/Nominit sheet contains the entire noun
 # phrase, not only the adjective. Keep the adjective's own declension and
 # restore the compound with both exact source forms.
 independent=dict(id='itsenäinen työskentely',fi='itsenäinen työskentely',aliases=[],ru=['самостоятельная работа'],en=['independent work'],uk=['самостійна робота'],topics=['Opiskelusanat','Korkeakouluopinnot'],examples=[],forms=['P: itsenäistä työskentelyä | G: itsenäisen työskentelyn'],definitions=[],rections=[],cardPattern='',source='vastaukset nominit.docx',phrase={'fi':'itsenäinen työskentely','ru':'самостоятельная работа','en':'independent work','uk':'самостійна робота'})
 entries.append(independent);by[independent['id']]=independent
 sentence='Kurssilla tarvitaan itsenäistä työskentelyä.'
 add_example(independent,sentence,tr(('На курсе требуется самостоятельная работа.','The course requires independent work.','На курсі потрібна самостійна робота.')),h)
 add(independent['id'],sentence,'itsenäistä työskentelyä',['itsenäisen työskentelyn','itsenäinen työskentely','itsenäisessä työskentelyssä'],'partitiivi (tarvitaan + mitä?)','vastaukset nominit.docx')
 by['itsenäinen']['forms']=[f for f in by['itsenäinen']['forms'] if f!='P: itsenäistä työskentelyä | G: itsenäisen työskentelyn']+['P: itsenäistä | G: itsenäisen']
 nominal_source=['kampus','tutkinto','sisältö','lähiopetus','lukujärjestys','laajuus','opintopiste','tavoite','osaaminen','etäopetus','moodle','kurssiavain','lukukausi','ilmoittautuminen','arviointi','itsenäinen työskentely']
 for ident in nominal_source:by[ident]['topics']=field_union(by[ident]['topics'],['Opiskelusanat'])
 by['ilmoittautuminen']['forms']=field_union(by['ilmoittautuminen']['forms'],['P: ilmoittautumista | G: ilmoittautumisen'])
 # Same spelling and translations of aliases should no longer produce two cards.
 allnames={}
 for w in entries:
  for n in unique([w['id'],w['fi'],*w['aliases']]):
   normalized=norm(n);assert normalized not in allnames or allnames[normalized]==w['id'],(n,allnames.get(normalized),w['id']);allnames[normalized]=w['id']
 combined=h['practice']['questions']+h['decemberPractice']+questions
 gap_ids={q[0] for q in combined if q[1]=='aukot'}
 assert gap_ids==set(by),(set(by)-gap_ids,gap_ids-set(by))
 assert all(q[0] in by for q in combined)
 assert len({q[6] for q in combined})==len(combined)
 assert all(q['id'] in by for q in h['twoStage'])
 assert len(h['definitions']['rows'])==184 and sum(len(w['definitions']) for w in entries)==184
 h['revision']={'merges':MERGES,'questions':questions,'coverage':coverage,'dictionaryEntries':len(entries),'gapCoveredEntries':len(gap_ids),'restoredSourceExamples':len(VERB_EXAMPLES)-1+len(AI_NOUNS)+len(SELF_VERBS)+len(SELF_NOUNS),'authoredSourceExamples':3,'nominalSourceIds':nominal_source,'counts':{'aukot':sum(q[1]=='aukot' for q in questions),'verbi':sum(q[1]=='verbi' for q in questions),'twoStage':two_count}}
 return entries,h

FORM_TRANSLATIONS={
 'inessiivi (missä?)':('инессив (где?)','inessive (where?)','інесив (де?)'),
 'yksikön nominatiivi (imperatiivi, kokonaisobjekti)':('номинатив единственного числа (императив, полный объект)','singular nominative (imperative, total object)','називний відмінок однини (імператив, повний об’єкт)'),
 'genetiivi (kokonaisobjekti)':('генитив (полный объект)','genitive (total object)','родовий відмінок (повний об’єкт)'),
 'partitiivi (tarvitaan + mitä?)':('партитив (tarvitaan + mitä?)','partitive (tarvitaan + mitä?)','партитив (tarvitaan + mitä?)'),
 'partitiivi (edellyttää + mitä?)':('партитив (edellyttää + mitä?)','partitive (edellyttää + mitä?)','партитив (edellyttää + mitä?)'),
 'nominatiivi (subjekti)':('номинатив (подлежащее)','nominative (subject)','називний відмінок (підмет)'),
 'illatiivi (hakea + mihin?)':('иллатив (hakea + mihin?)','illative (hakea + mihin?)','ілатив (hakea + mihin?)'),
 'genetiivi (jälkeen + genetiivi)':('генитив перед jälkeen','genitive before jälkeen','родовий відмінок перед jälkeen'),
 'genetiivi (suorittaminen)':('генитив перед suorittaminen','genitive before suorittaminen','родовий відмінок перед suorittaminen'),
 'illatiivi (kuulua + mihin?)':('иллатив (kuulua + mihin?)','illative (kuulua + mihin?)','ілатив (kuulua + mihin?)'),
 'kielteinen imperfekti, minä (NUT-partisiippi)':('отрицательный имперфект, minä (NUT-причастие)','negative imperfect, minä (NUT participle)','заперечний імперфект, minä (NUT-дієприкметник)'),
 'imperfekti, minä':('имперфект, minä (я)','imperfect, minä (I)','імперфект, minä (я)'),
 'preesens, minä':('настоящее время, minä (я)','present tense, minä (I)','теперішній час, minä (я)'),
 'A-infinitiivi (voi + perusmuoto)':('А-инфинитив (voi + начальная форма)','A-infinitive (voi + dictionary form)','А-інфінітив (voi + початкова форма)'),
 'perfekti, minä (NUT-partisiippi)':('перфект, minä (NUT-причастие)','perfect, minä (NUT participle)','перфект, minä (NUT-дієприкметник)'),
 'monikon nominatiivi (hyvät)':('номинатив множественного числа (hyvät)','plural nominative (hyvät)','називний відмінок множини (hyvät)'),
 'nominatiivi (omistuslause)':('номинатив (конструкция обладания)','nominative (possessive clause)','називний відмінок (конструкція володіння)'),
 'nominatiivi (predikatiivi)':('номинатив (предикатив)','nominative (predicative)','називний відмінок (предикатив)'),
 'genetiivi + verran':('генитив + verran','genitive + verran','родовий відмінок + verran'),
 'elatiivi + illatiivi (mistä lähtien – mihin asti?)':('элатив + иллатив (с какого года по какой?)','elative + illative (from which year to which?)','елатив + ілатив (з якого року до якого?)'),
 'nominatiivi (täytyy-rakenne, kokonaisobjekti)':('номинатив (конструкция täytyy, полный объект)','nominative (täytyy construction, total object)','називний відмінок (конструкція täytyy, повний об’єкт)'),
}

def patch_runtime(js):
 js=replace_once(js,'let saved;',(TOOLS/'v218_runtime.js').read_text()+'\nlet saved;')
 js=replace_once(js,'progress: new Map(Object.entries(saved.progress ?? {}))','progress: migrateWordProgress(saved.progress ?? {})')
 js=replace_once(js,"let screen = '';", "if(Object.keys(learningHelp.revision.merges).some(id=>Object.hasOwn(saved.progress??{},id)))persist();\nlet screen = '';")
 js=replace_once(js,'const statsFor = id => state.progress.get(id)', 'const statsFor = id => state.progress.get(canonicalProgressId(id))')
 js=replace_once(js,'state.progress.set(id, {...statsFor(id), ...change});','state.progress.set(canonicalProgressId(id), {...statsFor(id), ...change});')
 js=replace_once(js,"const topicOptions = value => option('', 'Kaikki aiheet', value) + topics.map(t => option(t,t==='Korkeakouluopinnot'?'Korkeakoulusanasto':t,value)).join('');", "const topicCounts = new Map(topics.map(t=>[t,entries.filter(w=>w.topics.includes(t)).length]));\nconst topicOptions = value => option('', `Kaikki aiheet (${entries.length} sanaa)`, value) + topics.map(t => option(t,`${t==='Korkeakouluopinnot'?'Korkeakoulusanasto':t} (${topicCounts.get(t)})`,value)).join('');")
 js=replace_once(js,'${!isRection?`<button class="culture-shortcut" data-action="culture-topic">Uutta: Suomi ja perinteet</button>`:\'\'}','')
 js=js.replace('Hae sanalla tai käännöksellä','Hae sanaa, selitystä tai esimerkkiä')
 js=replace_once(js, "<div class=\"filters\"><select data-filter=\"${isRection ? 'pattern' : 'topic'}\"", "<div class=\"filters${isRection?'':' dictionary-filters'}\"><select data-filter=\"${isRection ? 'pattern' : 'topic'}\"")
 js=replace_once(js,"    const fields = [item.fi, ...item.aliases, ...item[state.language || 'en'], ...item.rections.map(r => r[state.language || 'en'])];\n    if (search && !fields.some(value => normalize(value).includes(search))) return false;", "    if (search && !(isRection?rectionSearchFields(item):dictionarySearchFields(item)).some(value => searchNormalize(value).includes(searchNormalize(search)))) return false;")
 js=replace_once(js,"  found.sort((a,b) => (f.sort === 'pattern'", "  found.sort((a,b) => (!isRection&&search?searchRank(a.item,search)-searchRank(b.item,search):0) || (f.sort === 'pattern'")
 js=replace_once(js,"sentenceExample(example), ...(item.decemberExamples||[]).filter(s=>s!==example).map(sentenceExample), ...inflections.map(form", "...dictionaryExamples(item).map(sentenceExample), ...inflections.map(form")
 js=replace_once(js,"const aliases=item.lessonAliases?.length?`<p><strong>Muut nimitykset:</strong> ${esc(item.lessonAliases.join(', '))}</p>`:'';", "const names=visibleAliases(item);\n const aliases=names.length?`<p><strong>Muut nimitykset:</strong> ${esc(names.join(', '))}</p>`:'';")
 js=replace_once(js,"return aliases+(item.definitionExamples||[]).map(sentenceExample).join('')+rows.map", "return aliases+rows.map")
 js=replace_once(js," if(!rows.length)return '';\n const aliases=item.lessonAliases?.length?`<span class=\"muted\">${esc(item.lessonAliases.join(', '))}</span>`:'';", " const names=visibleAliases(item);\n const aliases=names.length?`<span class=\"muted\">${esc(names.join(', '))}</span>`:'';")
 js=replace_once(js,"return aliases+(item.definitionExamples||[]).map(s=>", "return aliases+dictionaryExamples(item).slice(1).map(s=>")
 js=replace_once(js,"query('#more').innerHTML = found.length > f.limit ? button('more','Näytä lisää') : '';", "query('#more').innerHTML = found.length > f.limit ? `<p class=\"muted\">Näytetään ${f.limit} / ${found.length}</p><div class=\"actions\">${button('more',`Näytä lisää (${found.length-f.limit} jäljellä)`)}${button('show-all',`Näytä kaikki (${found.length})`)}</div>` : '';")
 js=replace_once(js,"  if(action==='culture-topic'){Object.assign(filters.sanastot,{topic:learningHelp.culture.topic,search:'',limit:36});renderDictionary(false);}","  if(action==='show-all'){filters[screen].limit=entries.length;renderResults(screen==='rektiot');}")
 js=replace_once(js,'examples.push(...learningHelp.decemberPractice);','examples.push(...learningHelp.decemberPractice);\nexamples.push(...learningHelp.revision.questions);')
 # The old backup importer used byId.has before alias resolution. Merge the
 # sanitized imported statistics too, so both existing storage and backups work.
 js=replace_once(js," for(const [id,s] of Object.entries(data.progress))if(byId.has(id)&&s&&typeof s==='object')progress[id]", " for(const [id,s] of Object.entries(data.progress))if(byId.has(canonicalProgressId(id))&&s&&typeof s==='object')progress[id]")
 js=replace_once(js,"trainingSize:validTrainingSize(data.trainingSize),progress};", "trainingSize:validTrainingSize(data.trainingSize),progress:Object.fromEntries(migrateWordProgress(progress))};")
 return js

def upgrade(root):
 root=Path(root);f=root/'index.html';page=f.read_text()
 def data(id):return json.loads(re.search(r'id="'+id+r'" type="application/json">(.*?)</script>',page,re.S).group(1))
 entries,h=revise_data(data('lexicon'),data('learning-help'))
 release=json.loads((TOOLS/'release.json').read_text());h['release']=release
 for id,obj in [('lexicon',entries),('learning-help',h)]:
  page,n=re.subn(r'(<script id="'+id+r'" type="application/json">)(.*?)(</script>)',lambda m:m[1]+embed(obj)+m[3],page,count=1,flags=re.S);assert n==1
 page,n=re.subn(r'<script>(.*?)</script>',lambda m:'<script>'+patch_runtime(m[1])+'</script>',page,count=1,flags=re.S);assert n==1
 page=replace_once(page,'</style>',(TOOLS/'v218_styles.css').read_text()+'</style>')
 page=page.replace('v2.1.7 · 10.12.2026','v2.1.8 · 10.12.2026').replace('Versio 2.1.7, julkaistu 10.12.2026','Versio 2.1.8, julkaistu 10.12.2026')
 assert 'v2.1.8 · 10.12.2026' in page
 f.write_text(page)
 sw=root/'sw.js';cache=sw.read_text().replace('v2.1.7-20261210','v2.1.8-20261210');assert 'v2.1.8-20261210' in cache;sw.write_text(cache)
 print('Audit release:',len(entries),'words;',h['revision']['counts'],'new tasks; all entries covered.')
