"""Chromium smoke test for all seven views at phone sizes. Optional Playwright."""
from pathlib import Path
import json, tempfile
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).parent.parent
OUT=Path('/mnt/data/v219-mobile-checks');OUT.mkdir(exist_ok=True)
results=[]
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
 for width,height in [(360,640),(430,932)]:
  context=browser.new_context(viewport={'width':width,'height':height},is_mobile=True,has_touch=True,device_scale_factor=1,service_workers='block')
  page=context.new_page();errors=[];page.on('pageerror',lambda e: errors.append(str(e)))
  # Render the local build directly; use a session-scoped storage shim on about:blank.
  bootstrap="""<script>const mobileStorage=new Map([['suomiopas-v1',JSON.stringify({language:'ru',theme:'dark',trainingSize:10,progress:{}})]]);Object.defineProperty(window,'localStorage',{value:{getItem:k=>mobileStorage.get(k)??null,setItem:(k,v)=>mobileStorage.set(k,String(v)),removeItem:k=>mobileStorage.delete(k)}});location.hash='rektiot';</script>"""
  page.set_content((ROOT/'index.html').read_text().replace('<head>','<head>'+bootstrap,1),wait_until='domcontentloaded');page.wait_for_selector('#result-count')
  def no_overflow(label):
   actual=page.evaluate('document.documentElement.scrollWidth');assert actual<=width+1,(width,label,actual);results.append({'viewport':[width,height],'screen':label,'scrollWidth':actual})
  def route(hash):
   page.evaluate('(h)=>location.hash=h',hash);page.wait_for_timeout(80)
  assert page.locator('#result-count').inner_text()=='160 ilmausta · 220 rakennetta'
  assert not page.locator('[data-filter=core]').is_checked();assert '220' in page.locator('[data-filter=pattern] option').first.inner_text()
  page.locator('[data-filter=core]').check();assert page.locator('#result-count').inner_text()=='46 ilmausta · 50 rakennetta';assert '50' in page.locator('[data-filter=pattern] option').first.inner_text()
  page.locator('[data-filter=core]').uncheck();page.locator('[data-filter=pattern]').select_option('MA-infinitiivi');assert 'rakennetta' in page.locator('#result-count').inner_text();page.locator('[data-filter=pattern]').select_option('')
  page.locator('#lookup').fill('luottaa');assert 'luottaa' in page.locator('#entries').inner_text();assert page.locator('.rection-target').count()>0
  no_overflow('Rektiot filtered');page.screenshot(path=str(OUT/f'{width}-rektio-search.png'))
  page.locator('#lookup').fill('');no_overflow('Rektiot');page.screenshot(path=str(OUT/f'{width}-rektio.png'))
  route('sanastot');assert page.locator('#result-count').inner_text()=='448 tulosta';assert not page.get_by_text('Uutta: Suomi ja perinteet').count();no_overflow('Sanastot')
  route('kortit');page.locator('#card-mode').select_option('rektiot_all');assert page.locator('.count').inner_text()=='1 / 220';assert '___' in page.locator('.flip').inner_text();no_overflow('Kortit front');page.locator('.flip').click();no_overflow('Kortit back');page.screenshot(path=str(OUT/f'{width}-kortit.png'))
  page.locator('[data-action=next-card]').click();assert page.locator('.count').inner_text()=='2 / 220';page.locator('#card-mode').select_option('rektiot');assert page.locator('.count').inner_text()=='1 / 50'
  route('harjoitukset');page.locator('#quiz-kind').select_option('rektio');assert '464' in page.locator('#quiz-availability').inner_text();page.locator('[data-action=start]').click();no_overflow('Harjoitukset rektio')
  # Pin a long audited question to exercise real mobile controls and feedback.
  page.evaluate("""()=>{const row=learningHelp.rectionAudit.questions.find(q=>q[0]==='luottaa');const [id,kind,text,answer,alts,explanation,questionId]=row;quiz={questions:[{id,kind,text,answer,options:[answer,...alts.split('|')],explanation,questionId}],index:0,correct:0,selected:null,kind,topic:'',review:false,language:'ru',hasTranslation:false};renderQuiz();}""")
  page.locator('[data-answer="1"]').click();assert 'Väärin' in page.locator('.feedback').inner_text();assert 'lääkäriin' in page.locator('.feedback').inner_text();no_overflow('Harjoitukset feedback');page.screenshot(path=str(OUT/f'{width}-quiz-error.png'))
  route('kertaus');assert page.get_by_role('button',name='Kertaa rektiot').count()==1;no_overflow('Kertaus');page.get_by_role('button',name='Kertaa rektiot').click();page.wait_for_timeout(80);assert page.evaluate('quiz.questions.every(q=>q.id===\'luottaa\')');assert page.evaluate('quiz.kind')=='rektio'
  route('nominit');no_overflow('Nominien taivutus menu');page.locator('#gram-mode').select_option('mixed');page.locator('[data-action=gram-start]').click();no_overflow('Nominien taivutus exercise');q=page.evaluate('grammarRun.questions[0].answers[0]');page.locator('#gram-response').fill(q);page.locator('[data-action=gram-check]').click();assert 'Oikein' in page.locator('.feedback').inner_text();no_overflow('Nominien taivutus feedback')
  route('koetreenit');no_overflow('Koetreenit menu');page.locator('[data-action=exam-practice]').click();no_overflow('Koetreenit exercise');assert page.get_by_role('button',name='Vinkki').count()==1
  assert not errors,errors
  context.close()
 browser.close()
(OUT/'mobile-report.json').write_text(json.dumps(results,indent=2,ensure_ascii=False))
print('PASS: '+str(len(results))+' mobile screen states; no horizontal overflow or JavaScript errors.')
