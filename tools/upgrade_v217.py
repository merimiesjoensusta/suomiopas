"""Add original definitions from 10.12 and AI course, and two-way definition training.
The original text is retained verbatim; question-specific clarifications are separate.
No network calls, no git writes. Run after upgrade_v214.
"""
from pathlib import Path
import csv, json, re, hashlib
from upgrade_v214 import replace_once, embed
TOOLS=Path(__file__).parent
LANGS=('ru','en','uk')
TOPIC='Korkeakouluopinnot'
SOURCE='Mariia Baliasina (2021), Suomen koulutusjärjestelmä maahanmuuttajien silmin; tehtävä 10.12.2026'
# Existing IDs are preserved so progress never has to be reset.
REUSE={'esiopetus':'esikoulu','lisensiaatin tutkinto':'lisensiaatti'}
CORRECT_OWNER={'monimuoto':'monimuoto-opiskelu','opinto':'opinto-ohjaaja','vaihto':'vaihto-opinnot'}
# Closely related families and true near-synonyms are explicit, not guessed from spelling.
FAMILIES=[
 'yhteishaku|hakuaika|hakukohde|erillishaku|lisähaku',
 'kandidaatin tutkinto|maisterin tutkinto|lisensiaatti|tohtorin tutkinto|korkeakoulututkinto|ammatillinen perustutkinto|ylioppilastutkinto',
 'ammattikorkeakoulu (amk)|yliopisto|korkeakoulu|ammattioppilaitos|oppilaitos|avoin ammattikorkeakoulu|avoin yliopisto',
 'oppivelvollisuus|esikoulu|varhaiskasvatus|alakoulu|yläkoulu|toisen asteen koulutus|korkea-asteen koulutus|valmentava koulutus|aikuiskoulutus',
 'oppilaitos|oppivelvollisuus|korkeakoulututkinto|korkea-asteen koulutus|toisen asteen koulutus|valmentava koulutus|aikuiskoulutus',
 'opiskelija|aikuisopiskelija|aikuiskoulutus|opettaja|lehtori|professori|yliopettaja|tutkija|amanuenssi|kuraattori|opinto-ohjaaja|projektiasiantuntija|projektipäällikkö',
 'aktiivinen opiskelu|itsenäinen opiskelu|itseopiskelu|etäopiskelu|päiväopiskelu|monimuoto-opiskelu|ryhmätyö|soveltaminen|harjoittelu',
 'opintosuunnitelma|hops|opintopiste|opintojakso|opintojakson kuormitus|opintojen eteneminen|täydentävät opinnot|sivuaine',
 'arviointi|vertaisarviointi|arvosana|hyväksytty|hylätty|tentti|välikoe|suoritusmerkintä|harjoitustyö',
 'opintotuki|stipendi|opiskelijahuolto|opiskelijaterveydenhuolto|opiskelijakunta|kuraattori',
 'opiskeluvaihto|vaihto-opinnot|harjoitteluvaihto|kansainväliset opinnot|erasmus+',
 'opinnäytetyö|tutkielma|harjoitustyö|tki|työelämäyhteistyö|seminaari|luento',
 'kehote|tietokanta|tietosuoja|työkalu|sääntely|ohjeistus|kyky|tietokone|robotti|yhteistyötaidot',
 'kansanlaulu|kansantanssi|runo|ooppera|karaoke|nokkahuilu|tosi-tv|sanaleikki|kalajuttu',
 'homejuusto|sushi|kalakukko|jaffa|salmiakki|sieni',
 'kanootti|vesibussi|sukellusvene|traktori|teltta|laskuvarjo|kalaverkko|sateenvarjo',
 'metsä|kallio|kukkula|tähdenlento|sieni|kyyhky',
 'kirjahylly|heteka|myrna-kahvikuppi|nappikuulokkeet|tietokone|villasukka|kangaspuut|tavara',
 'mölkky|sudoku|kertotaulu|kisakatsomo|karaoke|selfie|tosi-tv',
 'sauna|torikahvila|ostoskeskus|kisakatsomo|museokortti|passi|neiti aika',
 'nukahtaa|nukkua|istua|viihtyä|halata|tykätä',
 'meloa|ajaa|matkustaa|hypätä|eksyä|kadottaa|kerätä|ravustaa|laskea kalaverkot veteen',
 'viheltää|laulaa|soittaa|tanssia|pelata|matkia|kuvata|kirjoittaa|jutella|pitää puhe',
 'luottaa|liittyä|lisätä|ilmoittaa|keksiä|kokeilla|nähdä|matkia|jutella',
]
PRIORITY=[
 {'yhteishaku','hakuaika'}, {'kandidaatin tutkinto','maisterin tutkinto'},
 {'lisensiaatti','tohtorin tutkinto'}, {'korkeakoulututkinto','korkea-asteen koulutus'},
 {'oppilaitos','oppivelvollisuus'}, {'ammattikorkeakoulu (amk)','ammattioppilaitos'},
 {'ammatillinen perustutkinto','ylioppilastutkinto'}, {'esikoulu','varhaiskasvatus'},
]
EXCLUDE=[
 {'opiskeluvaihto','vaihto-opinnot'}, # overlap in original source
 {'itseopiskelu','itsenäinen opiskelu'}, # close, not always mutually exclusive
 {'lehtori','professori','yliopettaja'}, # original teaching role definitions overlap
 {'korkeakoulu','korkea-asteen koulutus'}, # institution versus level, can overlap in broad terms
 {'opintosuunnitelma','hops'}, # HOPS is one kind of opintosuunnitelma
 {'opinnäytetyö','tutkielma'}, # some theses are both
 {'kansainväliset opinnot','vaihto-opinnot','opiskeluvaihto'},
 {'kyky','yhteistyötaidot'},
 {'jutella','pitää puhe'}, # broad conversational hints differ but may overlap
]

def tsv(name):
 return list(csv.reader((TOOLS/name).open(encoding='utf-8'),delimiter='|'))
def tr(values): return dict(zip(LANGS,values,strict=True))
def unique(values): return list(dict.fromkeys(values))
def hashid(prefix,ident,definition): return prefix+'-'+hashlib.sha256((ident+'\0'+definition).encode()).hexdigest()[:14]
def add_term_example(word,example,translation,help_data):
 old=help_data['sentences'].setdefault(example,translation)
 if old!=translation: raise ValueError(f'Conflicting sentence translation {example}')
 if example not in word['examples']:
  word.setdefault('definitionExamples',[]).append(example)

def hint_from_example(word,help_data):
 # Use an existing reviewed gap as a contextual hint, not a second definition.
 candidate=next((q for q in help_data['practice']['questions'] if q[0]==word['id'] and q[1]=='aukot'),None)
 if candidate:
  qh=help_data['quiz'][candidate[6]]
  # The Finnish gap is useful; existing translations of the sentence give meaning.
  return {'fi':'Esimerkki: '+candidate[2],**{l:qh.get(l) or word[l][0] for l in LANGS}}
 example=word['examples'][0]
 return {'fi':'Esimerkki: '+example,**help_data['sentences'].get(example,tr([word[l][0] for l in LANGS]))}

def extend_data(entries,help_data,bank):
 assert len(entries)==443
 words={x['id']:x for x in entries}
 originals=[(w['id'],d) for w in entries for d in w['definitions']]
 assert len(originals)==155
 legacy_tr={int(x[0]):tr(x[1:]) for x in tsv('definitions_legacy_translations.tsv')}
 variants={int(x[0]):(x[1],tr(x[2:])) for x in tsv('definitions_legacy_quiz.tsv')}
 assert set(legacy_tr)==set(range(1,156))
 # Check data integrity against the exact v2.1.6 source (ordered original records).
 source_hash=hashlib.sha256(json.dumps(originals,ensure_ascii=False,separators=(',',':')).encode()).hexdigest()
 expected=(TOOLS/'definitions_legacy.sha256').read_text().strip()
 assert source_hash==expected, 'Original definitions changed; remap reviewed translations by ID before release.'
 rows=[]
 for n,(old_id,original) in enumerate(originals,1):
  ident=CORRECT_OWNER.get(old_id,old_id);word=words[ident]
  if ident!=old_id:
   words[old_id]['definitions'].remove(original)
   if original not in word['definitions']:word['definitions'].append(original)
  text,translations=variants.get(n,(original.strip(),legacy_tr[n]))
  rows.append(dict(id=ident,questionId=hashid('def-legacy',ident,original),original=original,text=text,originalTranslations=legacy_tr[n],translations=translations,hints=hint_from_example(word,help_data),source='Aiempi SuomiOpas v2.1.6',origin='legacy'))
 assert len(rows)==155
 # The latest lesson keeps its exact original Finnish wording on the card.
 # Only a genuinely ambiguous quiz gets a separate clarified prompt.
 for line in tsv('definitions_1012.tsv'):
  assert len(line)==18,line[0]
  ident,term,aliases,original,*fields=line
  ident=REUSE.get(ident,ident)
  gloss=tr(fields[:3]); orig_tr=tr(fields[3:6]);example=fields[6];ex_tr=tr(fields[7:10]);hints={'fi':fields[10],**tr(fields[11:14])}
  aliases=aliases.split(';') if aliases else []
  if ident not in words:
   word=dict(id=ident,fi=term,aliases=[],ru=[gloss['ru']],en=[gloss['en']],uk=[gloss['uk']],topics=[TOPIC],examples=[example],forms=[],definitions=[],rections=[],cardPattern='',source=SOURCE,phrase={'fi':term})
   entries.append(word);words[ident]=word
  else:
   word=words[ident]
   if ident in REUSE.values():
    aliases=unique([word['fi'],*aliases]);word['fi']=term
   # Preserve original glosses as alternatives, but show lesson wording first.
   for lang in LANGS:word[lang]=unique([gloss[lang],*word[lang]])
  word['topics']=unique([*word['topics'],TOPIC]);word['aliases']=unique([*word['aliases'],*aliases]);word['lessonAliases']=unique([*word.get('lessonAliases',[]),*aliases]);word['definitions']=unique([*word['definitions'],original]);word['definitionLesson']=True
  add_term_example(word,example,ex_tr,help_data)
  text,translations=original,orig_tr
  if ident=='yhteishaku':
   text=original+' Samalla hakulomakkeella voi hakea useaan hakukohteeseen.'
   translations={**orig_tr,'fi':text,'ru':orig_tr['ru']+' Одним заявлением можно подать документы на несколько программ.','en':orig_tr['en']+' One application form can be used for several study programmes.','uk':orig_tr['uk']+' Однією заявою можна податися на кілька програм.'}
  if ident=='hakuaika':
   text=original+' Kyse on hakemuksen jättämisen määräajasta, ei hakutavasta.'
   translations={**orig_tr,'ru':orig_tr['ru']+' Речь о сроке подачи, а не о способе приёма.','en':orig_tr['en']+' This is the period for submission, not the application procedure.','uk':orig_tr['uk']+' Ідеться про строк подання, а не спосіб вступу.'}
  rows.append(dict(id=ident,questionId=hashid('def-1012',ident,original),original=original,text=text,originalTranslations=orig_tr,translations=translations,hints=hints,source=SOURCE,origin='lesson',term=term))
 assert len(rows)==177 and len(entries)==449
 ai_hints={
 'kehote':('Ohje annetaan tekoälylle ennen vastausta.','Инструкцию дают ИИ до ответа.','The instruction is given to AI before its reply.','Інструкцію дають ШІ перед відповіддю.'),
 'tietokanta':('Ajattele järjestettyä paikkaa, josta tietoa voi hakea.','Подумай об организованном хранилище, из которого можно извлекать данные.','Think of an organised store from which data can be retrieved.','Подумай про організоване сховище, з якого можна отримувати дані.'),
 'tietosuoja':('Henkilötietojen turvallinen käsittely, ei tiedon tallennuspaikka.','Безопасная обработка личных данных, не место хранения.','Safe processing of personal data, not a storage location.','Безпечна обробка персональних даних, а не місце зберігання.'),
 'työkalu':('Auttaa tekemään työn; digitaalinen väline.','Помогает выполнять работу; цифровой инструмент.','Helps do the work; a digital instrument.','Допомагає виконувати роботу; цифровий інструмент.'),
 'sääntely':('Viralliset säännöt, esimerkiksi lainsäädäntö.','Официальные правила, например законодательство.','Official rules, for example legislation.','Офіційні правила, наприклад законодавство.'),
 'ohjeistus':('Kertoo, miten toimitaan; ei välttämättä laki.','Объясняет порядок действий; не обязательно закон.','Tells people how to act; not necessarily a law.','Пояснює порядок дій; не обов’язково закон.'),
 'kyky':('Osaamista tai valmiutta tehdä jotain.','Умение или готовность выполнить что-либо.','Skill or capacity to do something.','Уміння або готовність виконати щось.')}
 for ident,original,*values in tsv('definitions_ai.tsv'):
  word=words[ident];word['definitions']=unique([*word['definitions'],original]);orig_tr=tr(values);text=original;translations=orig_tr
  if ident=='kyky':
   text='Ominaisuus tai valmius, jonka avulla ihminen pystyy tekemään jotakin hyvin.'
   translations=tr(['Свойство или способность, позволяющие человеку хорошо выполнять что-либо.','A quality or capacity enabling a person to do something well.','Властивість або здатність, що дає людині змогу добре виконувати щось.'])
  hints=ai_hints[ident];rows.append(dict(id=ident,questionId=hashid('def-ai',ident,original),original=original,text=text,originalTranslations=orig_tr,translations=translations,hints={'fi':hints[0],**tr(hints[1:])},source='Tekoälysanastoa, Yhdistä sana ja selitys',origin='ai'))
 assert len(rows)==184
 candidates=unique([r['id'] for r in rows])
 # Use existing conjugation annotations to distinguish verbs from nominal terms.
 def isverb(id):return isinstance(bank['lexemes'].get(id,{}).get('forms'),dict) or bool(words[id].get('cardPattern'))
 groups=[set(f.split('|')) for f in FAMILIES]
 for r in rows:
  ident=r['id'];exclude=set().union(*(g for g in EXCLUDE if ident in g))-{ident}
  # Exact duplicates or actual aliases must never appear as alternatives.
  own=words[ident];ownnames={own['fi'].casefold(),*(a.casefold() for a in own['aliases'])}
  for other in candidates:
   if other==ident:continue
   ow=words[other];othernames={ow['fi'].casefold(),*(a.casefold() for a in ow['aliases'])}
   if ownnames&othernames:exclude.add(other)
  close=set().union(*(g for g in groups if ident in g))-{ident}-exclude
  eligible=[x for x in candidates if x!=ident and x not in exclude]
  same_topic=lambda x:bool(set(own['topics'])&set(words[x]['topics']))
  same_pos=lambda x:isverb(ident)==isverb(x)
  priority=set().union(*(g for g in PRIORITY if ident in g))-{ident}-exclude
  buckets=[[],[],[],[],[]]
  for x in eligible:
   rank=0 if x in priority else 1 if x in close else 2 if same_topic(x) and same_pos(x) else 3 if same_pos(x) else 4
   buckets[rank].append(x)
  assert len(eligible)>=7
  r['distractors']=buckets;r['exclude']=sorted(exclude)
  assert all(r['translations'][l] and r['originalTranslations'][l] and r['hints'][l] for l in LANGS)
 assert len({r['questionId'] for r in rows})==184
 assert len({r['text'].strip().casefold() for r in rows})==184, 'Identical quiz definitions'
 help_data['definitions']={'rows':rows,'counts':{'legacy':155,'lesson':22,'ai':7,'total':184},'source':SOURCE}
 return entries,help_data

def patch_runtime(js):
 js=replace_once(js,'const kinds = {sekoitus:',(TOOLS/'v217_runtime.js').read_text()+'\nconst kinds = {sekoitus:')
 js=replace_once(js,"verbi_muoto:'Valitse sopiva verbi ja taivuta se oikein'};","verbi_muoto:'Valitse sopiva verbi ja taivuta se oikein', selitys:'Yhdistä selitys ja sana'};")
 js=replace_once(js,'function quizAvailable(kind,topic) {','function quizAvailable(kind,topic) {\n  if(kind===DEF_KIND)return definitionPool(topic).length;')
 js=replace_once(js,'function buildQuiz(kind, topic, review = false) {','function buildQuiz(kind, topic, review = false) {\n  if(kind===DEF_KIND)return definitionBuild(kind,topic,review);')
 js=replace_once(js,'  if(isTwoStageKind(quiz.kind)&&twoStageRender())return;','  if(quiz.kind===DEF_KIND&&definitionRender())return;\n  if(isTwoStageKind(quiz.kind)&&twoStageRender())return;')
 js=replace_once(js,"${Object.entries(kinds).map(([v,l])=>option(v,l,quiz?.kind)).join('')}</select><label for=\"quiz-topic\">", "${Object.entries(kinds).map(([v,l])=>option(v,l,quiz?.kind)).join('')}</select>${definitionMenu()}<label for=\"quiz-topic\">")
 js=replace_once(js,"  if(['quiz-kind','quiz-topic','exam-topic'].includes(target.id))updateTrainingAvailability();", "  if(target.id==='quiz-kind')definitionMenuChange();\n  if(target.id==='definition-direction')definitionDirection=target.value==='reverse'?'reverse':'direct';\n  if(['quiz-kind','quiz-topic','exam-topic'].includes(target.id))updateTrainingAvailability();")
 js=replace_once(js,"  if (action === 'start') {\n    buildQuiz", "  if (action === 'start') {\n    if(query('#quiz-kind').value===DEF_KIND)definitionDirection=query('#definition-direction').value==='reverse'?'reverse':'direct';\n    buildQuiz")
 js=replace_once(js,"  if (action === 'review-quiz') {buildQuiz('sekoitus','',true); location.hash='harjoitukset';}","  if (action === 'review-definitions') {buildQuiz(DEF_KIND,'',true); location.hash='harjoitukset';}\n  if (action === 'review-quiz') {buildQuiz('sekoitus','',true); location.hash='harjoitukset';}")
 js=replace_once(js,"${button('review-cards','Kertaa korteilla')}","${button('review-cards','Kertaa korteilla')}${definitionPool('',true).length?button('review-definitions','Kertaa selitykset'):''}")
 js=replace_once(js,"definition && `<p class=\"muted\">${esc(definition)}</p>`", "definitionDetails(item)")
 js=replace_once(js,"${exampleContent}\n    </button>","${exampleContent}\n      ${cards.flipped&&!r?definitionCardDetails(item):''}\n    </button>")
 # Display existing high-education category under the requested label. The
 # stored topic ID remains unchanged, so previous filters and tests are stable.
 js=replace_once(js,"topics.map(t => option(t,t,value))", "topics.map(t => option(t,t==='Korkeakouluopinnot'?'Korkeakoulusanasto':t,value))")
 return js

def upgrade(root):
 root=Path(root);pagefile=root/'index.html';page=pagefile.read_text()
 def data(id):return json.loads(re.search(r'id="'+id+r'" type="application/json">(.*?)</script>',page,re.S).group(1))
 bank=json.loads((TOOLS/'practice-bank.json').read_text())
 entries,help_data=extend_data(data('lexicon'),data('learning-help'),bank)
 release=json.loads((TOOLS/'release.json').read_text());help_data['release']=release
 for id,obj in [('lexicon',entries),('learning-help',help_data)]:
  pattern=r'(<script id="'+id+r'" type="application/json">)(.*?)(</script>)';page,n=re.subn(pattern,lambda m:m[1]+embed(obj)+m[3],page,count=1,flags=re.S);assert n==1
 page,n=re.subn(r'<script>(.*?)</script>',lambda m:'<script>'+patch_runtime(m[1])+'</script>',page,count=1,flags=re.S);assert n==1
 page=replace_once(page,'</style>',(TOOLS/'v217_styles.css').read_text()+'</style>')
 page=page.replace('v2.1.6 · 09.12.2026','v2.1.7 · 10.12.2026').replace('Versio 2.1.6, julkaistu 09.12.2026','Versio 2.1.7, julkaistu 10.12.2026')
 assert 'v2.1.7 · 10.12.2026' in page
 pagefile.write_text(page)
 sw=root/'sw.js';cache=sw.read_text().replace('v2.1.6-20261209','v2.1.7-20261210');assert 'v2.1.7-20261210' in cache;sw.write_text(cache)
 print('Definition release:',len(entries),'dictionary records;',len(help_data['definitions']['rows']),'definitions')

if __name__=='__main__':upgrade(TOOLS.parent)
