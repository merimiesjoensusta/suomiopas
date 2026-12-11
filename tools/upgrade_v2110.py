"""Final focused nominal practice layer; preserves the existing inflection bank."""
from pathlib import Path
import re
TOOLS=Path(__file__).parent

def patch_runtime(js):
 def rep(a,b):
  nonlocal js
  assert js.count(a)==1, (a,js.count(a))
  js=js.replace(a,b,1)
 rep("const grammarModes={perus:","const grammarModes={muunnos:'Genetiivi, partitiivi ja monikko (8 vaihtoehtoa)',perus:")
 rep("let grammarFilter={mode:'perus',type:'',tag:'',format:'input',selection:'balanced'};","let grammarFilter={mode:'perus',type:'',tag:'',format:'input',selection:'balanced',focusCase:''};")
 rep("const grammarBank=buildGrammarBank();",(TOOLS/'v2110_runtime.js').read_text()+"\nconst grammarBank=buildGrammarBank();")
 rep("(f.mode==='mixed'||q.mode===f.mode)","(f.mode==='muunnos'?focusMatches(q,f):f.mode==='mixed'||q.mode===f.mode)")
 rep("(!f.tag||q.tags.includes(f.tag))","(f.mode==='muunnos'||!f.tag||q.tags.includes(f.tag))")
 rep(".map(q=>({...q,options:grammarOptions(q)}));\n grammarRun={questions,index:0,", ".map(q=>({...q,options:grammarFilter.mode==='muunnos'&&focusMatches(q,grammarFilter)?focusChoices(q):grammarOptions(q)}));\n grammarRun={focusMode:grammarFilter.mode==='muunnos'&&questions.every(q=>focusMatches(q,grammarFilter)),questions,index:0,")
 rep("function grammarExplanation(q){\n", "function grammarExplanation(q){\n if(grammarRun?.focusMode&&focusForms.includes(q.form))return focusExplanation(q);\n")
 rep('<label>Kielioppi<select id="gram-tag">${option(\'\',\'Kaikki kategoriat\',f.tag)+tags.map(t=>option(t,t,f.tag)).join(\'\')}</select></label>', '${f.mode===\'muunnos\'?`<label>Muoto<select id="gram-focusCase">${focusCaseOptions.map(([v,l])=>option(v,l,f.focusCase||\'\')).join(\'\')}</select></label>`:`<label>Kielioppi<select id="gram-tag">${option(\'\',\'Kaikki kategoriat\',f.tag)+tags.map(t=>option(t,t,f.tag)).join(\'\')}</select></label>`}')
 rep('<label>Vastaaminen<select id="gram-format">${option(\'input\',\'Kirjoita itse\',f.format)+option(\'choice\',\'Valitse vastaus\',f.format)}</select></label>', '${f.mode===\'muunnos\'?\'<p class="muted">8 vastausvaihtoehtoa</p>\':`<label>Vastaaminen<select id="gram-format">${option(\'input\',\'Kirjoita itse\',f.format)+option(\'choice\',\'Valitse vastaus\',f.format)}</select></label>`}')
 rep("${button('gram-original','Oppitunnin 24 perusmuotoa')}${button('gram-gaps','Oppitunnin 8 lausetta')}","${f.mode==='muunnos'?'':button('gram-original','Oppitunnin 24 perusmuotoa')+button('gram-gaps','Oppitunnin 8 lausetta')}")
 rep('${grammarModes[q.mode]}</span>','${run.focusMode?\'Taivuta sana\':grammarModes[q.mode]}</span>')
 rep("grammarFilter.format==='choice'?`<div class=\"choices gram-options\">", "(run.focusMode||grammarFilter.format==='choice')?`<div class=\"choices gram-options\">")
 rep("${grammarFilter.format==='input'?button('gram-check','Tarkista',true):''}","${!run.focusMode&&grammarFilter.format==='input'?button('gram-check','Tarkista',true):''}")
 rep("if(e.target.id.startsWith('gram-')&&e.target.id.slice(5) in grammarFilter){grammarFilter[e.target.id.slice(5)]=e.target.value;updateTrainingAvailability();}","if(e.target.id==='gram-mode'){grammarFilter.mode=e.target.value;grammarFilter.tag='';grammarFilter.focusCase='';renderGrammar();}else if(e.target.id.startsWith('gram-')&&e.target.id.slice(5) in grammarFilter){grammarFilter[e.target.id.slice(5)]=e.target.value;updateTrainingAvailability();}")
 rep("  r.hints=Math.min(3,r.hints+1);", "  if(grammarRun.focusMode){r.hints=1;openStudyHelp('Vinkki',focusHint(q));return;}\n  r.hints=Math.min(3,r.hints+1);")
 return js

def upgrade(root):
 root=Path(root);f=root/'index.html';page=f.read_text()
 page,n=re.subn(r'<script>(.*?)</script>',lambda m:'<script>'+patch_runtime(m[1])+'</script>',page,count=1,flags=re.S);assert n==1
 page=page.replace('v2.1.9 · 10.12.2026','v2.1.10 · 11.12.2026').replace('Versio 2.1.9, julkaistu 10.12.2026','Versio 2.1.10, julkaistu 11.12.2026')
 assert 'v2.1.10 · 11.12.2026' in page
 f.write_text(page)
 sw=root/'sw.js';cache=sw.read_text().replace('v2.1.9-20261210','v2.1.10-20261211');assert 'v2.1.10-20261211' in cache;sw.write_text(cache)
