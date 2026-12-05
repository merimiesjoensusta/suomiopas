"""One shared lexicon: cultural vocabulary and exercises refer to canonical ids."""
import json
from build_v2 import HERE, rows


def enrich_culture(entries, sentences, quiz_help, pattern_labels):
    source = json.loads((HERE / 'culture-sources.json').read_text())
    by_id = {item['id']: item for item in entries}
    added = []
    for fi, en, ru, uk, phrase, pe, pr, pu, example, ee, er, eu, pattern, definition in rows('culture-words.tsv', 14):
        key = fi.casefold()
        if key in by_id:
            raise ValueError('Culture word already exists; use its canonical id: ' + key)
        item = dict(id=key, fi=fi, en=[en], ru=[ru], uk=[uk], aliases=[], topics=[source['topic']],
                    examples=[example], forms=[], definitions=[definition], rections=[],
                    phrase=dict(fi=phrase, en=pe, ru=pr, uk=pu), cardPattern='' if pattern == '—' else pattern,
                    source=source['source'])
        if pattern != '—':
            labels = pattern_labels(pattern, key)
            if 'millä?' in pattern:
                labels.append('Millä?')
            for label in dict.fromkeys(labels):
                item['rections'].append(dict(pattern=label, fi=example, en=en, ru=ru, uk=uk, core=False))
            if not item['rections']:
                raise ValueError('Unclassified usage pattern: ' + key)
        translations = dict(en=ee, ru=er, uk=eu)
        if example in sentences and sentences[example] != translations:
            raise ValueError('Conflicting sentence translation: ' + example)
        sentences[example] = translations
        entries.append(item)
        by_id[key] = item
        added.append(key)
    refs = {key for sheet in source['sheets'] for question in sheet['questions'] for key in question}
    if not set(added) <= refs:
        raise ValueError('Unreferenced culture words: ' + str(set(added) - refs))
    for key in refs:
        if key not in by_id:
            raise ValueError('Unknown source reference: ' + key)
        by_id[key]['topics'] = list(dict.fromkeys(by_id[key]['topics'] + [source['topic']]))
    questions = []
    for key, kind, fi, answer, alternatives, explanation, en, ru, uk, he, hr, hu in rows('culture-quiz.tsv', 12):
        if key not in refs or fi in quiz_help:
            raise ValueError('Invalid culture exercise: ' + key)
        choices = [answer, *alternatives.split('~')]
        if len(choices) != 4 or len(set(choices)) != 4 or kind not in ('aukot', 'rektio', 'verbi'):
            raise ValueError('Invalid choices: ' + key)
        questions.append([key, kind, fi, answer, '|'.join(choices[1:]), explanation])
        quiz_help[fi] = dict(en=en, ru=ru, uk=uk, hintEn=he, hintRu=hr, hintUk=hu)
    return dict(topic=source['topic'], source=source['source'], url=source['url'], note=source['note'],
                references=source['references'], added=added, lexemeIds=sorted(refs), questions=questions)
