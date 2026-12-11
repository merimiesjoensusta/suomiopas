from build_v2 import enrich
from build_culture import enrich_culture
from build_rektio import build_rektio
from build_practice import build_practice
from datetime import date
import csv
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TOOLS = ROOT / 'tools'
labels = ['Mihin?','Mistä?','Miltä?','Missä?','Kenelle?','Keneltä?','Kenen kanssa?','A-infinitiivi','MA-infinitiivi','-ksi','-na / -nä','-misessa / -misessä','Objekti']
ru_missing = dict(zip(
    'kurssiavain|kansainväliset opinnot|opinto|projektiasiantuntija|aktiivinen opiskelu|opintojakson kuormitus|moodle|aikuisopiskelija|hops|opintojen eteneminen|opiskelijaterveydenhuolto|monimuoto|tki|erasmus+|vaihto|projektipäällikkö|soveltaminen|itsenäinen|opiskelija|opintopiste|opettaja|lukukausi|lukujärjestys'.split('|'),
    'ключ записи на курс|международное обучение|учебная дисциплина|специалист проекта|активное обучение|нагрузка по учебному курсу|учебная платформа Moodle|взрослый учащийся|индивидуальный учебный план|продвижение в учёбе|медицинское обслуживание студентов|смешанный формат|исследования, разработки и инновации|программа обмена Erasmus+|обмен|руководитель проекта|применение на практике|самостоятельный|студент|зачётная единица|преподаватель|учебный семестр|расписание занятий'.split('|'),
    strict=True,
))
aliases = {
    'opintopiste (op)': 'opintopiste',
    'henkilökohtainen opintosuunnitelma (hops)': 'hops',
    'tutkimus- kehittämis- ja innovaatiotoiminta (tki)': 'tki',
    'lukujärjestys / lukkari': 'lukujärjestys',
    'hyväksytty': 'hyväksytty',
}
extra = {
    'hakea': {'Mihin?': ('подавать документы на обучение', 'apply to a programme'), 'Objekti': ('подавать заявку на что-либо, искать', 'apply for; look for')},
    'valmistua': {'Mistä?': ('окончить учебное заведение', 'graduate from'), '-ksi': ('получить квалификацию', 'qualify as')},
    'vastata': {'Mihin?': ('отвечать на', 'reply to'), 'Mistä?': ('отвечать за', 'be responsible for')},
    'vaikuttaa': {'Mihin?': ('влиять на', 'affect'), 'Miltä?': ('казаться', 'seem')},
}
def patterns(source, word):
    r = source.lower().removeprefix(word + ' + ')
    found = []
    for token, label in zip(['mihin','mistä','miltä','missä','kenelle','keneltä','kenen kanssa','v1|a-infinitiivi','v-maan|-maan|tekemään','-ksi','-na|-nä','-misess','objek|объект|mitä|ketä|\\bp\\b|g/p/n'], labels, strict=True):
        if re.search(token,r):
            found.append(label)
    if word == 'saada':
        return ['Keneltä?', 'Objekti']
    if word == 'katsoa':
        return ['Objekti']
    if word == 'opiskella':
        return ['Objekti'] if source else []
    if word == 'olla hyvä' and source:
        return ['-misessa / -misessä']
    return found

categories = {
    'Tekoäly': 'tekoäly|ии|интеллект',
    'Kielen oppiminen': 'kielen|язык|обучение',
    'Itsestä kertominen': 'itsestä|интервью|навык|мотиваци|навыки',
    'Hakeminen': 'поступлен|отбор|hakeminen',
    'Työelämä': 'työura|работ|карьер|инженер',
    'Vuorovaikutus': 'общение|команд|vuorovaikutus',
    'Aika ja ilmaukset': 'время|связки',
}
def category(value):
    for name, rule in categories.items():
        if re.search(rule, value, re.I):
            return name
    return 'Korkeakouluopinnot'

def read_lexicon():
    en = read_help('translations.tsv', ['en', 'uk'])
    card_examples = read_help('card-examples.tsv', ['fi', 'en', 'ru', 'uk'])
    card_patterns = read_help('card-patterns.tsv', ['pattern'])
    entries = {}
    with (TOOLS / 'lexicon.csv').open(encoding='utf-8-sig', newline='') as f:
        for r in csv.DictReader(f):
            key = r['Avainsana']
            term = aliases.get(key, key)
            english = en[key]['en']
            ukrainian = en[key]['uk']
            item = entries.setdefault(term, dict(id=term, fi=r['Suomi'] if key == term else term, aliases=[], ru=[], en=[], uk=[], topics=[], examples=[], forms=[], definitions=[], rections=[]))
            if key != term and r['Suomi'] not in item['aliases']:
                item['aliases'].append(r['Suomi'])
            if key == term:
                item['fi'] = r['Suomi']
            item['en'].append(english)
            item['uk'].append(ukrainian)
            if r['Venäjä']:
                item['ru'].append(r['Venäjä'])
            if ru_missing.get(key):
                item['ru'].append(ru_missing[key])
            topic = category(r['Aihe'])
            core = r['Lähde'] == 'Verbit_ja_verbirektiot.docx'
            pattern = patterns(r['Rakenne_lähteessä'], term)
            if not core:
                item['topics'].append(topic)
            example = r['Esimerkki_fi']
            form = r['Taivutus_tai_ilmaus']
            fi_definition = r['Selite_fi']
            if term == 'toimia' and core:
                example = 'Ryhmä toimii hyvin.'
            if example:
                item['examples'].append(example)
            if form and not pattern:
                item['forms'].append(form)
            if fi_definition:
                item['definitions'].append(fi_definition)
            for subject in pattern:
                existing = next((v for v in item['rections'] if v['pattern'] == subject), None)
                ru, eng = extra.get(term, {}).get(subject, (r['Venäjä'] or '', english))
                pair_example = {
                    ('hakea','Mihin?'): 'Hain teatterikorkeakouluun.',
                    ('hakea','Objekti'): 'Haen opiskelupaikkaa.',
                    ('valmistua','Mistä?'): 'Valmistun ammattikorkeakoulusta.',
                    ('valmistua','-ksi'): 'Valmistuin kartoittajaksi vuonna 1993.',
                    ('vastata','Mihin?'): 'Vastaan kysymykseen.',
                    ('vastata','Mistä?'): 'Vastaan projektista.',
                    ('vaikuttaa','Mihin?'): 'Motivaatio vaikuttaa oppimiseen.',
                    ('vaikuttaa','Miltä?'): 'Se vaikuttaa hyvältä.',
                    ('pyrkiä','Mihin?'): 'Pyrin ammattikorkeakouluun.',
                    ('pystyä','Mihin?'): 'Pystyn vaativaan työhön.',
                    ('suostua','Mihin?'): 'Suostun ehdotukseen.',
                }.get((term,subject), example)
                variant = dict(pattern=subject, fi=pair_example, ru=ru, en=eng, uk={('hakea','Mihin?'):'подавати заявку на навчання', ('hakea','Objekti'):'подавати заявку на щось; шукати', ('vastata','Mihin?'):'відповідати на', ('vastata','Mistä?'):'відповідати за', ('vaikuttaa','Mihin?'):'впливати на', ('vaikuttaa','Miltä?'):'здаватися', ('valmistua','Mistä?'):'закінчувати навчання', ('valmistua','-ksi'):'здобувати кваліфікацію'}.get((term,subject), ukrainian), core=core)
                if existing is None:
                    item['rections'].append(variant)
                elif core or not existing['fi']:
                    existing.update(variant)
            if core:
                item['core'] = True
    for item in entries.values():
        card_example = card_examples.get(item['id'])
        if card_example and card_example['fi'] not in item['examples']:
            item['examples'].append(card_example['fi'])
        item['cardPattern'] = card_patterns.get(item['id'], {}).get('pattern', '')
        for field in ['ru','en','uk','topics','examples','forms','definitions']:
            item[field] = list(dict.fromkeys(item[field]))
        if not item['topics']:
            item['topics'] = ['Korkeakouluopinnot']
        assert item['en'] and item['ru'] and item['uk'], item['id']
        if not item['examples']:
            raise ValueError(f'Missing card example: {item["id"]}')
        if (item['rections'] or item.get('core')) and not item['cardPattern']:
            raise ValueError(f'Missing card pattern: {item["id"]}')
    unknown = (card_examples.keys() | card_patterns.keys()) - entries.keys()
    if unknown:
        raise ValueError(f'Unknown card entries: {sorted(unknown)}')
    return list(entries.values())

def read_help(filename, fields):
    records = {}
    for line in (TOOLS / filename).read_text().splitlines():
        if not line.strip():
            continue
        key, *values = line.split('|')
        if not key or key in records or any(not value for value in values):
            raise ValueError(f'Invalid or duplicate entry in {filename}: {key}')
        records[key] = dict(zip(fields, values, strict=True))
    return records


def embed_json(data):
    return json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c')


def build():
    template = (TOOLS / 'page.html').read_text()
    lexicon = read_lexicon()
    sentences = read_help('sentences.tsv', ['en', 'ru', 'uk'])
    for example in read_help('card-examples.tsv', ['fi', 'en', 'ru', 'uk']).values():
        translations = {lang: example[lang] for lang in ('en', 'ru', 'uk')}
        existing = sentences.setdefault(example['fi'], translations)
        if existing != translations:
            raise ValueError(f'Conflicting translations: {example["fi"]}')
    for item in lexicon:
        card_sentences = [item['examples'][0], *[r['fi'] for r in item['rections']]]
        for sentence in card_sentences:
            if not sentence or sentence not in sentences:
                raise ValueError(f'Missing translated example for {item["id"]}: {sentence}')
    grammar = enrich(lexicon, sentences)
    quiz_help = read_help('quiz-help.tsv', ['en', 'ru', 'hintEn', 'hintRu', 'uk', 'hintUk'])
    culture = enrich_culture(lexicon, sentences, quiz_help, patterns)
    rektio = build_rektio(lexicon, quiz_help, sentences)
    practice = build_practice(lexicon, quiz_help, sentences, rektio)
    release = json.loads((TOOLS / 'release.json').read_text())
    if not re.fullmatch(r'\d+\.\d+\.\d+', release['version']):
        raise ValueError('Invalid release version')
    # Reproduce the original v2.1.6 base before the final definition extension.
    release = {'version':'2.1.6','date':'2026-12-09'}
    release_date = date.fromisoformat(release['date'])
    result = (
        template.replace('__LEXICON__', embed_json(lexicon))
        .replace('__LEARNING_HELP__', embed_json(dict(sentences=sentences, quiz=quiz_help, grammar=grammar, culture=culture, rektio=rektio, practice=practice, release=release)))
        .replace('__VERSION__', release['version']).replace('__RELEASE_DATE__', release_date.strftime('%d.%m.%Y'))
        .replace('__STYLE__', (TOOLS / 'style.css').read_text())
        .replace('__APP__', (TOOLS / 'app.js').read_text().replace('__EXAM_MODULE__', '\n'.join((TOOLS / name).read_text() for name in ('grammar.js', 'exam-data.js', 'exam.js'))))
    )
    (ROOT / 'index.html').write_text(result)
    (ROOT / 'sw.js').write_text((TOOLS / 'sw.js').read_text().replace('__VERSION__', release['version']).replace('__CACHE_DATE__', release_date.strftime('%Y%m%d')))
    from upgrade_v214 import upgrade
    upgrade(ROOT)
    from upgrade_v217 import upgrade as upgrade_definitions
    upgrade_definitions(ROOT)
    from upgrade_v218 import upgrade as upgrade_audit
    upgrade_audit(ROOT)
    from upgrade_v219 import upgrade as upgrade_rections
    upgrade_rections(ROOT)
    from upgrade_v2110 import upgrade as upgrade_focus
    upgrade_focus(ROOT)


if __name__ == '__main__':
    build()
