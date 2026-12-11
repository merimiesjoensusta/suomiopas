"""Focused inflection practice smoke test, real mobile-sized Chromium."""
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).parent.parent
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
 for w,h in [(360,640),(430,932)]:
  context=browser.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,device_scale_factor=1,service_workers='block');page=context.new_page();errors=[];page.on('pageerror',lambda e: errors.append(str(e)))
  bootstrap="""<script>const mobileStorage=new Map([['suomiopas-v1',JSON.stringify({language:'ru',theme:'dark',trainingSize:10,progress:{}})]]);Object.defineProperty(window,'localStorage',{value:{getItem:k=>mobileStorage.get(k)??null,setItem:(k,v)=>mobileStorage.set(k,String(v)),removeItem:k=>mobileStorage.delete(k)}});location.hash='nominit';</script>"""
  page.set_content((ROOT/'index.html').read_text().replace('<head>','<head>'+bootstrap,1),wait_until='domcontentloaded');page.wait_for_selector('#gram-mode')
  page.locator('#gram-mode').select_option('muunnos');assert '172' in page.locator('#gram-availability').inner_text();page.locator('#gram-focusCase').select_option('plural');assert '102' in page.locator('#gram-availability').inner_text();page.locator('#gram-focusCase').select_option('sg.gen');assert '35' in page.locator('#gram-availability').inner_text()
  page.locator('[data-action=gram-start]').click();assert page.locator('[data-gram-choice]').count()==8
  assert page.evaluate('document.documentElement.scrollWidth')<=w+1
  page.locator('[data-action=gram-hint]').click();assert page.locator('#study-help').is_visible();assert 'Genetiivin pääte' in page.locator('#study-help-body').inner_text();page.locator('#study-help-close').click()
  wrong=page.evaluate('grammarRun.questions[0].options.findIndex(o=>!gramCorrect(grammarRun.questions[0],o))');page.locator(f'[data-gram-choice="{wrong}"]').click();assert page.locator('.feedback.bad').count()==1;assert 'Vartalo + pääte' in page.locator('.feedback').inner_text();assert page.locator('[data-action=gram-next]').is_visible();assert page.evaluate('document.documentElement.scrollWidth')<=w+1
  page.screenshot(path=f'/mnt/data/Suomiopas-v2110-mobile-{w}.png');page.locator('[data-action=gram-next]').click();assert page.locator('[data-gram-choice]').count()==8
  correct=page.evaluate('grammarRun.questions[1].options.findIndex(o=>gramCorrect(grammarRun.questions[1],o))');page.locator(f'[data-gram-choice="{correct}"]').click();assert 'Oikein' in page.locator('.feedback').inner_text();assert not errors,errors
  context.close()
 browser.close()
print('PASS: 360 x 640 and 430 x 932, focus controls, 8 options, hint, wrong/correct feedback and next.')
