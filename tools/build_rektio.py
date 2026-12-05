"""Compile rection practice and translations from one editable question bank."""
import json
import re
from pathlib import Path

LANGUAGES = ('en', 'ru', 'uk')


def build_rektio(lexicon, quiz_help, sentences):
    bank = json.loads((Path(__file__).parent / 'rektio-bank.json').read_text())
    if bank['version'] != 1:
        raise ValueError('Unsupported rection bank schema')
    lexeme_ids = {word['id'] for word in lexicon}
    questions, seen = [], set()

    def require_text(value, label, blank=False):
        if not isinstance(value, str) or not value.strip() or re.search(r'\[\d+\]', value):
            raise ValueError(f'Invalid rection text: {label}')
        if blank and value.count('___') != 1:
            raise ValueError(f'Expected one gap: {label}')
        return value

    for group in bank['groups']:
        lexeme_id = group['lexemeId']
        if lexeme_id not in lexeme_ids:
            raise ValueError(f'Unknown rection lexeme: {lexeme_id}')
        text = require_text(group['text'], lexeme_id, blank=True)
        for variant in group['variants']:
            question_id = variant['id']
            if not re.fullmatch(r'rektio-bank-\d{3,}', question_id) or question_id in seen or question_id in quiz_help:
                raise ValueError(f'Invalid or duplicate question ID: {question_id}')
            seen.add(question_id)
            answer = require_text(variant['answer'], question_id)
            choices = [answer, *variant['alternatives']]
            if len(choices) != 4 or len(set(choices)) != 4:
                raise ValueError(f'Expected four distinct choices: {question_id}')
            for choice in choices:
                require_text(choice, question_id)
            rule = variant.get('rule', group['rule'])
            explanation = require_text(rule['fi'], question_id) + f' Oikea muoto: {answer}.'
            sentence = group.get('sentence', text).replace('___', answer)
            help_item = {'sentence': sentence, 'completed': {}}
            for lang in LANGUAGES:
                prompt = require_text(variant.get('translations', {}).get(lang, group['translations'].get(lang)), f'{question_id}/{lang}', blank=True)
                completion = require_text(variant['completion'].get(lang), f'{question_id}/{lang}/answer')
                if '___' in completion:
                    raise ValueError(f'Untranslated answer: {question_id}/{lang}')
                full_template = variant.get('sentenceTranslations', {}).get(lang, prompt)
                require_text(full_template, f'{question_id}/{lang}/sentence', blank=True)
                help_item[lang] = prompt
                help_item['hint' + lang.title()] = require_text(rule.get(lang), f'{question_id}/{lang}/hint')
                help_item['completed'][lang] = full_template.replace('___', completion)
            # Reuse the canonical translation if the same sentence already occurs on a card.
            help_item['completed'] = sentences.setdefault(sentence, help_item['completed'])
            quiz_help[question_id] = help_item
            questions.append([lexeme_id, 'rektio', text, answer, '|'.join(variant['alternatives']), explanation, question_id])
    return {'questions': questions}
