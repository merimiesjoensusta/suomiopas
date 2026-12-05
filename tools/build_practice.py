"""Compile practice from every example in the shared dictionary.

The bank stores reviewed target spans and forms, not a second dictionary.
Sentences, translations, topics and progress IDs come from the shared lexicon.
A new or changed example must be annotated before a release can be built.
"""
import hashlib
import json
import re
from pathlib import Path

LANGS = ('en', 'ru', 'uk')
# Meanings in these groups can overlap in otherwise valid Finnish sentences.
# They are excluded even when the visible definition already narrows the task.
RELATED = [
    {'think','examine','sense','memory','meaning','learn'},
    {'act','work','change','support','use','learn'},
    {'plan','enter','seek','achieve','move','work'},
    {'communicate','agree','care','support'},
    {'emotion','communicate','ability'},
    {'give','take','seek'},
    {'cause','contain','need'},
]
FORM_LABELS = {
    'n': ('yksikön nominatiivi','singular nominative','номинатив единственного числа','називний відмінок однини'),
    'g': ('yksikön genetiivi','singular genitive','генитив единственного числа','родовий відмінок однини'),
    'p': ('yksikön partitiivi','singular partitive','партитив единственного числа','партитив однини'),
    'ine': ('yksikön inessiivi (missä?)','singular inessive (where, inside?)','инессив единственного числа (где, внутри?)','інесив однини (де, всередині?)'),
    'ela': ('yksikön elatiivi (mistä?)','singular elative (from where / about what?)','элатив единственного числа (откуда / о чём?)','елатив однини (звідки / про що?)'),
    'ill': ('yksikön illatiivi (mihin?)','singular illative (into what?)','иллатив единственного числа (куда?)','ілатив однини (куди?)'),
    'ade': ('yksikön adessiivi (millä?)','singular adessive (on / with what?)','адессив единственного числа (на чём / с помощью чего?)','адесив однини (на чому / за допомогою чого?)'),
    'abl': ('yksikön ablatiivi (miltä / keneltä?)','singular ablative (from what / whom?)','аблатив единственного числа (откуда / от кого?)','аблатив однини (звідки / від кого?)'),
    'all': ('yksikön allatiivi (mille / kenelle?)','singular allative (onto what / to whom?)','аллатив единственного числа (куда / кому?)','алатив однини (куди / кому?)'),
    'ess': ('yksikön essiivi (-na/-nä)','singular essive (-na/-nä)','эссив единственного числа (-na/-nä)','есив однини (-na/-nä)'),
    'tra': ('yksikön translatiivi (-ksi)','singular translative (-ksi)','транслатив единственного числа (-ksi)','транслатив однини (-ksi)'),
    'pn': ('monikon nominatiivi','plural nominative','номинатив множественного числа','називний відмінок множини'),
    'pp': ('monikon partitiivi','plural partitive','партитив множественного числа','партитив множини'),
    'pill': ('monikon illatiivi (mihin?)','plural illative (into what?)','иллатив множественного числа (куда?)','ілатив множини (куди?)'),
    'pela': ('monikon elatiivi (mistä?)','plural elative (from / about what?)','элатив множественного числа (откуда / о чём?)','елатив множини (звідки / про що?)'),
    'pine': ('monikon inessiivi (missä?)','plural inessive (where, inside?)','инессив множественного числа (где?)','інесив множини (де?)'),
    'pade': ('monikon adessiivi (millä?)','plural adessive (on / with what?)','адессив множественного числа (на чём / с помощью чего?)','адесив множини (на чому / за допомогою чого?)'),
    'inf': ('A-infinitiivi (perusmuoto)','A-infinitive (dictionary form)','A-инфинитив (начальная форма)','A-інфінітив (початкова форма)'),
    'pr1': ('preesens, minä','present tense, minä (I)','настоящее время, minä (я)','теперішній час, minä (я)'),
    'pr2': ('preesens, sinä','present tense, sinä (you)','настоящее время, sinä (ты)','теперішній час, sinä (ти)'),
    'pr3': ('preesens, hän/se','present tense, hän/se (he/she/it)','настоящее время, hän/se (он/она/оно)','теперішній час, hän/se (він/вона/воно)'),
    'pr4': ('preesens, me','present tense, me (we)','настоящее время, me (мы)','теперішній час, me (ми)'),
    'pr6': ('preesens, he/ne','present tense, he/ne (they)','настоящее время, he/ne (они)','теперішній час, he/ne (вони)'),
    'im1': ('imperfekti, minä','past tense, minä (I)','прошедшее время imperfekti, minä (я)','минулий час imperfekti, minä (я)'),
    'im3': ('imperfekti, hän/se','past tense, hän/se (he/she/it)','прошедшее время imperfekti, hän/se (он/она/оно)','минулий час imperfekti, hän/se (він/вона/воно)'),
    'im4': ('imperfekti, me','past tense, me (we)','прошедшее время imperfekti, me (мы)','минулий час imperfekti, me (ми)'),
    'part': ('NUT-partisiippi, yksikkö','past active participle, singular','активное причастие прошедшего времени, ед. число','активний дієприкметник минулого часу, однина'),
    'partpl': ('NUT-partisiippi, monikko','past active participle, plural','активное причастие прошедшего времени, мн. число','активний дієприкметник минулого часу, множина'),
    'neg': ('kielteinen preesens: pääverbin kieltomuoto','negative present: main verb without a personal ending','отрицательное настоящее время: форма основного глагола без личного окончания','заперечний теперішній час: форма основного дієслова без особового закінчення'),
    'imp': ('imperatiivi, sinä','imperative, sinä (you)','повелительное наклонение, sinä (ты)','наказовий спосіб, sinä (ти)'),
    'ma': ('MA-infinitiivin illatiivi (-maan/-mään)','MA-infinitive illative (-maan/-mään)','иллатив MA-инфинитива (-maan/-mään)','ілатив MA-інфінітива (-maan/-mään)'),
    'ref': ('referatiivirakenne: -va/-vä + -ni','reported clause: -va/-vä + -ni','реферативная конструкция: -va/-vä + -ni','реферативна конструкція: -va/-vä + -ni'),
    'pass': ('passiivin preesens','present passive','настоящее время пассива','теперішній час пасиву'),
}
POSSESSIVE = {
    'ni': (' + omistusliite -ni (minun)',' + possessive suffix -ni (my)',' + притяжательный суффикс -ni (мой)',' + присвійний суфікс -ni (мій)'),
    'mme': (' + omistusliite -mme (meidän)',' + possessive suffix -mme (our)',' + притяжательный суффикс -mme (наш)',' + присвійний суфікс -mme (наш)'),
    'ni-first': ('; opintojen → opintojeni (minun)','; opintojen → opintojeni (my studies)','; opintojen → opintojeni (моя учёба)','; opintojen → opintojeni (моє навчання)'),
}


def source_key(sentence):
    return hashlib.sha256(sentence.encode()).hexdigest()[:16]


def span_pattern(target):
    return re.compile(r'(?<![\w-])' + re.escape(target) + r'(?![\w-])', re.I)


def labels(form):
    name, *possessive = form.split('+')
    out = list(FORM_LABELS[name])
    for suffix in possessive:
        out = [x+y for x,y in zip(out,POSSESSIVE[suffix],strict=True)]
    return out


def choose(values, answer, seed):
    # Stable ordering makes content reviews reproducible; the UI still shuffles.
    others = sorted({v.lower() for v in values if v.lower()!=answer.lower()},
                    key=lambda v: hashlib.sha256((seed+v).encode()).hexdigest())
    if len(others)<3:
        raise ValueError(f'Not enough distinct reviewed alternatives: {seed}')
    return others[:3]


def build_practice(lexicon, quiz_help, sentences, rektio):
    bank = json.loads((Path(__file__).parent/'practice-bank.json').read_text())
    if bank['version']!=1:
        raise ValueError('Unsupported practice bank version')
    by_id={word['id']:word for word in lexicon}
    if set(bank['lexemes'])!=set(by_id):
        raise ValueError('Practice annotations must cover the whole shared dictionary')
    source_map={}
    for word in lexicon:
        for sentence in [*word['examples'],*[r['fi'] for r in word['rections']]]:
            if not sentence: continue
            source_map.setdefault(source_key(sentence),{'sentence':sentence,'owners':set()})['owners'].add(word['id'])
    annotation_keys=[a['source']for a in bank['sources']]
    if len(set(annotation_keys))!=len(annotation_keys) or set(annotation_keys)!=set(source_map):
        raise ValueError(f'Sentence coverage mismatch: {set(source_map)^set(annotation_keys)}')

    questions=[]; coverage=[]; verb_ids={w['id']for w in lexicon if w.get('cardPattern')}
    if any(not isinstance(bank['lexemes'][ident]['forms'],dict) for ident in verb_ids):
        raise ValueError('Every verb entry needs reviewed conjugations')

    def add(ident,kind,sentence,target,form,qid,origin,override=None):
        word=by_id[ident];spec=bank['lexemes'][ident]
        answer=target.lower(); pattern=span_pattern(target)
        if not pattern.search(sentence):
            raise ValueError(f'Target not found in source: {qid}')
        text=pattern.sub('___',sentence)
        if sentence not in sentences or any(not sentences[sentence].get(l) for l in LANGS):
            raise ValueError(f'Missing source translation: {qid}')
        if qid in quiz_help:
            raise ValueError(f'Duplicate practice ID: {qid}')
        is_verb=ident in verb_ids
        semantic=kind=='verbi' or form=='expression'
        definition=spec.get('definition','')
        if override:
            alternatives=override['alternatives'];cue=override['cue'];explanation=override['explanation']
        elif semantic:
            if not definition:
                raise ValueError(f'Missing meaning cue: {qid}')
            cue='Merkitys: '+definition
            if form=='expression':
                values=spec['forms'].values() if isinstance(spec['forms'],dict) else spec['forms']
            else:
                # Same grammatical form, different meanings. Related verbs and
                # expressions with the same base verb are excluded as distractors.
                values=[s['forms'][form]for other,s in bank['lexemes'].items()
                        if other in verb_ids and form in s['forms']
                        and s.get('family')!=spec.get('family')
                        and not any({s.get('family'),spec.get('family')}<=group for group in RELATED)
                        and s['lemma'].split()[0]!=spec['lemma'].split()[0]
                        and not span_pattern(s['lemma'].split()[0]).search(definition)
                        and ' ' not in s['forms'][form]]
            alternatives=choose(values,answer,qid)
            explanation=f'{spec["lemma"]}: {definition}'
        else:
            label=labels(form)[0]
            cue=f'Vihjesana: {spec["lemma"]} · {label}'
            forms=spec['forms'].values() if is_verb else spec['forms']
            alternatives=choose(forms,answer,qid)
            explanation=f'Ohjeen mukainen muoto: {label}. {spec["lemma"]} → {answer}.'
        if is_verb:
            explanation+=' Rakenne: '+word['cardPattern']+'.'
        if text.count('___')>1:
            cue+=' Täytä aukot samalla muodolla.'
        help_item={'sentence':sentence,'completed':dict(sentences[sentence]),'fullTranslation':True,'cue':cue}
        for ix,lang in enumerate(LANGS,1):
            help_item[lang]=sentences[sentence][lang]
            gloss='; '.join(word[lang])
            if override:
                hint=override['hints'][lang]
            elif semantic:
                hint={'en':f'The intended meaning is “{gloss}”.',
                      'ru':f'Искомое значение: «{gloss}».',
                      'uk':f'Потрібне значення: «{gloss}».'}[lang]
            else:
                form_label=labels(form)[ix]
                hint={'en':f'Use {form_label}. Dictionary form: {spec["lemma"]}.',
                      'ru':f'Нужна форма: {form_label}. Начальная форма: {spec["lemma"]}.',
                      'uk':f'Потрібна форма: {form_label}. Початкова форма: {spec["lemma"]}.'}[lang]
                if not is_verb:
                    chain=' → '.join(spec['forms'][:3])
                    hint+=' '+{'en':'Compare the forms: ','ru':'Сравни формы: ','uk':'Порівняй форми: '}[lang]+chain+'.'
            if is_verb:
                hint+=' '+{'en':'Pattern: ','ru':'Конструкция: ','uk':'Конструкція: '}[lang]+word['cardPattern']+'.'
            help_item['hint'+lang.title()]=hint
        quiz_help[qid]=help_item
        questions.append([ident,kind,text,answer,'|'.join(alternatives),explanation,qid])
        coverage.append({'questionId':qid,'lexemeId':ident,'source':source_key(sentence),'kind':kind,'origin':origin})

    for annotation in bank['sources']:
        ident=annotation['lexemeId']; source=annotation['source'];sentence=source_map[source]['sentence']
        if ident not in source_map[source]['owners']:
            raise ValueError(f'Wrong source owner: {ident}/{source}')
        spec=bank['lexemes'][ident];form=annotation['form']
        if ident in verb_ids and form!='expression' and spec['forms'].get(form,'').lower()!=annotation['target'].lower():
            raise ValueError(f'Verb form does not match the instruction: {ident}/{source}')
        if ident not in verb_ids and form in ('n','g','p','ine') and spec['forms'][('n','g','p','ine').index(form)].lower()!=annotation['target'].lower():
            raise ValueError(f'Nominal form does not match the instruction: {ident}/{source}')
        for kind in (('aukot','verbi') if ident in verb_ids else ('aukot',)):
            add(ident,kind,sentence,annotation['target'],annotation['form'],f'lexicon-{kind}-{source}','dictionary')

    # All supplementary rection examples participate too. Each completed
    # sentence is included once per mode, even when it also occurs on a card.
    covered={(row['kind'],row['source'])for row in coverage}
    for row in rektio['questions']:
        ident,_,text,answer,alternatives,explanation,qid=row
        help_item=quiz_help[qid]; sentence=help_item['sentence'];source=source_key(sentence)
        if ('aukot',source) not in covered:
            override={'alternatives':alternatives.split('|'),'cue':'Valitse lauseeseen sopiva muoto.',
                      'explanation':explanation,'hints':{lang:help_item['hint'+lang.title()]for lang in LANGS}}
            # Visible case instruction in the original näkyä questions is kept.
            if 'Käytä inessiiviä' in text: override['cue']+=' Käytä inessiiviä (missä?).'
            add(ident,'aukot',sentence,answer,None,f'lexicon-aukot-{source}','rection',override)
            covered.add(('aukot',source))
        if ('verbi',source) not in covered:
            spec=bank['lexemes'][ident]
            matches=[(form,value)for form,value in spec['forms'].items() if span_pattern(value).search(sentence)]
            if not matches: raise ValueError(f'Missing verb form: {sentence}')
            matches.sort(key=lambda pair:-len(pair[1]))
            form,target=matches[0]
            if sentence.startswith(('En ','Emme ')) and any(f=='neg' for f,v in matches):form,target=next((f,v)for f,v in matches if f=='neg')
            if sentence.startswith('Liitä '):form,target='imp','liitä'
            if ident=='ottaa vastuu':form,target='pr3','ottaa vastuun'
            add(ident,'verbi',sentence,target,form,f'lexicon-verbi-{source}','rection')
            covered.add(('verbi',source))

    if {r['lexemeId']for r in coverage if r['kind']=='aukot'}!=set(by_id):
        raise ValueError('Not all dictionary entries are practised')
    if {r['lexemeId']for r in coverage if r['kind']=='verbi'}!=verb_ids:
        raise ValueError('Not all verbs are practised')
    return {'questions':questions,'coverage':coverage,'dictionaryEntries':len(by_id),
            'dictionarySentences':len(source_map),'verbEntries':len(verb_ids),
            'counts':{kind:sum(q[1]==kind for q in questions)for kind in ('aukot','verbi')}}
