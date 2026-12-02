"""Shared lexical enrichment. All tasks refer to canonical lexical ids."""
from pathlib import Path
import json
HERE=Path(__file__).parent
LANGS=('fi','en','ru','uk')
def rows(name,count):
    seen=set()
    for line in (HERE/name).read_text().splitlines():
        if not line.strip(): continue
        values=line.split('|')
        if len(values)!=count or not all(values) or values[0] in seen:
            raise ValueError(f'{name}: malformed/duplicate {values[0]} ({len(values)} fields, expected {count})')
        seen.add(values[0]); yield values

def enrich(entries,sentences):
    by_id={x['id']:x for x in entries}
    for x in entries:
        x['source']='Valmentava: aiemmat sanastot'
    for key,en,ru,uk,phrase,pe,pr,pu,example,ee,er,eu in rows('v2-words.tsv',12):
        if key in by_id: raise ValueError('Duplicate new lemma '+key)
        item=dict(id=key,fi=key,en=[en],ru=[ru],uk=[uk],aliases=[],topics=['Opiskelusanat'],examples=[example],forms=[],definitions=[],rections=[],cardPattern='',phrase={'fi':phrase,'en':pe,'ru':pr,'uk':pu},source='Täydennä lause / Sanatyypit · 1.12.2026')
        entries.append(item);by_id[key]=item;sentences[example]=dict(en=ee,ru=er,uk=eu)
    for key,phrase in rows('phrases.tsv',2):
        if key not in by_id: raise ValueError('Unknown phrase '+key)
        by_id[key]['phrase']={'fi':phrase}
    new_patterns={'tarvita':'tarvita + objekti (avaimen / apua)','tarjota':'tarjota + objekti + kenelle?','tavata':'tavata + objekti (opiskelijan / opiskelijoita)','lukea':'lukea + objekti (kirjan / kirjaa)'}
    for key,pattern in new_patterns.items():
        x=by_id[key];x['cardPattern']=pattern
        x['rections']=[dict(pattern='Objekti',fi=x['examples'][0],en=x['en'][0],ru=x['ru'][0],uk=x['uk'][0],core=False)]
    rules={}
    for filename,prefix in [('nominal-rules.tsv',''),('gap-rules.tsv','gap-')]:
        for key,label,fi,en,ru,uk in rows(filename,6):
            rules[prefix+key]={'id':prefix+key,'label':label,'text':dict(zip(LANGS,[fi,en,ru,uk]))}
    form_keys=['sg.gen','sg.par','sg.ill','sg.ine','sg.tra','pl.nom','pl.gen','pl.par','pl.ill']
    for row in rows('nominals.tsv',16):
        key,typ,source,*data=row
        forms={k:v.split('~') for k,v in zip(form_keys,data[:9]) if v!='—'}
        strong,weak,cons,grade=data[9:]
        x=by_id[key]
        if key=='moodle': x['fi']='Moodle'
        forms['sg.nom']=[x['fi']]
        # Productive local singular cases use the verified genitive stem.
        base=forms['sg.gen'][0][:-1];a=forms['sg.ine'][0][-1]
        for k,end in [('ela','st'+a),('ade','ll'+a),('abl','lt'+a),('all','lle')]: forms['sg.'+k]=[base+end]
        forms['sg.ess']=[strong+'n'+a]
        x['morphology']={'type':typ,'sourceForm':source,'forms':forms,'stems':{'vowel':base,'strong':strong,'weak':weak,'consonant':cons},'gradation':grade}
        x['topics']=list(dict.fromkeys(x['topics']+['Nominien taivutus']))
    original_keys=[r[0] for r in rows('nominals.tsv',16)][:24]
    for key in original_keys: by_id[key]['morphology']['original']=True
    gaps=[]
    for key,ids,fi,en,ru,uk,answers,rule,tags,form in rows('nominal-gaps.tsv',10):
        refs=ids.split(',')
        if any(i not in by_id for i in refs): raise ValueError('Unknown gap reference '+key)
        gaps.append(dict(id=key,version=1,mode='aukot',lexemeIds=refs,text=dict(zip(LANGS,[fi,en,ru,uk])),answers=answers.split('~'),ruleId='gap-'+rule,tags=list(dict.fromkeys(tags.split(',')+['Sanatyypit'])),primaryTags=tags.split(','),form=None if key=='class-2' else form,source='Oppitunti · 1.12.2026' if key.startswith('class') else 'SuomiOpas · lisäharjoitus'))
    for x in entries:
        if not x.get('phrase',{}).get('fi') or not x['examples'] or x['examples'][0] not in sentences: raise ValueError('Incomplete card '+x['id'])
        if any(not x[lang] for lang in ('en','ru','uk')): raise ValueError('Missing gloss '+x['id'])
    return {'version':2,'rules':rules,'gaps':gaps,'originalKeys':original_keys,'sources':[
      ['Kotus · s-loppuiset sanat','https://kielitoimistonohjepankki.fi/ohje/taivutustyyppeja-s-loppuiset-sanat-kolmas-valmis-varis/'],
      ['Kotus · objektin sijamuoto','https://kielitoimistonohjepankki.fi/ohje/objekti-han-luki-kirjaa-kirjan-milloin-partitiivi-milloin-ei/'],
      ['Uusi kielemme · monikon partitiivi','https://uusikielemme.fi/finnish-grammar/finnish-cases/grammatical-cases/the-partitive-plural-monikon-partitiivi'],
      ['Uusi kielemme · monikon genetiivi','https://uusikielemme.fi/finnish-grammar/finnish-cases/grammatical-cases/the-genitive-plural-monikon-genetiivi']
    ]}
