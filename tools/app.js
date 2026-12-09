'use strict';
const entries = JSON.parse(document.querySelector('#lexicon').textContent);
const learningHelp = JSON.parse(document.querySelector('#learning-help').textContent);
const byId = new Map(entries.map(item => [item.id, item]));
const sections = ['sanastot', 'rektiot', 'kortit', 'harjoitukset', 'kertaus', 'koetreenit', 'nominit'];
const sorting = new Intl.Collator('fi');
const topics = [...new Set(entries.flatMap(item => item.topics))].sort(sorting.compare);
const rections = [...new Set(entries.flatMap(item => item.rections.map(r => r.pattern)))].sort(sorting.compare);
const key = 'suomiopas-v1';
const query = selector => document.querySelector(selector);
const main = query('#main');
const languageSelect = query('#language');
const welcome = query('#welcome');
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const shuffle = values => {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};
let saved;
try { saved = JSON.parse(localStorage.getItem(key)) ?? {}; } catch { saved = {}; }
const validTrainingSize = value => [10,20,30].includes(value) ? value : 10;
const state = {language: ['en','ru','uk'].includes(saved.language) ? saved.language : '', theme: saved.theme, trainingSize:validTrainingSize(saved.trainingSize), progress: new Map(Object.entries(saved.progress ?? {}))};
let screen = '';
let quiz = null;
let cards = {topic:'', mode:'kaikki', direction:'fi', onlyMistakes:false, index:0, flipped:false, deck:[]};
const filters = {
  sanastot: {search:'', topic:'', sort:'az', limit:36},
  rektiot: {search:'', pattern:'', sort:'az', limit:36, translation:true, patternVisible:true, example:true, core:true},
};
function persist() {
  try { localStorage.setItem(key, JSON.stringify({...state, progress:Object.fromEntries(state.progress)})); } catch { /* works for this session */ }
}
const translation = item => item[state.language || 'en'].join(' · ');
const currentLanguage = () => state.language || 'en';
const translated = (text, language = currentLanguage()) =>
  text ? `<p class="translated" lang="${language}">${esc(text)}</p>` : '';
const support = (label, content) =>
  content ? `<details class="support"><summary>${esc(label)}</summary><div>${content}</div></details>` : '';
const sentenceTranslation = sentence => learningHelp.sentences[sentence]?.[currentLanguage()];
function sentenceExample(sentence) {
  if (!sentence) return '';
  return `<p>${esc(sentence)}</p>` + support('Käännä esimerkki', translated(sentenceTranslation(sentence)));
}

const statsFor = id => state.progress.get(id) ?? {known:false, errors:0, streak:0, due:false};
function updateStats(id, change) {
  state.progress.set(id, {...statsFor(id), ...change});
  persist();
}
const option = (value, label, selected) => `<option value="${esc(value)}"${value === selected ? ' selected' : ''}>${esc(label)}</option>`;
const heading = (title, detail) => `<h1>${esc(title)}</h1><p class="lead">${esc(detail)}</p>`;
const topicOptions = value => option('', 'Kaikki aiheet', value) + topics.map(t => option(t,t,value)).join('');
const button = (id, text, primary = false) => `<button type="button" data-action="${id}"${primary ? ' class="primary"' : ''}>${esc(text)}</button>`;
function trainingSizeHTML(prefix) {
  return `<fieldset class="training-size"><legend>Tehtäviä harjoituksessa</legend><div>${[10,20,30].map(n=>`<label><input type="radio" name="${prefix}-size" data-training-size value="${n}"${state.trainingSize===n?' checked':''}><span>${n}</span></label>`).join('')}</div></fieldset>`;
}
const trainingCountText = available => `Harjoitus: ${Math.min(state.trainingSize,available)} tehtävää. Valinnassa on ${available} tehtävää.${available < state.trainingSize ? ' Tehtäviä ei toisteta kierroksella.' : ''}`;
function setTrainingSize(value) { state.trainingSize=validTrainingSize(value); persist(); }
function updateTrainingAvailability() {
  if(screen==='harjoitukset'&&(!quiz||!quiz.questions.length)) query('#quiz-availability').textContent=trainingCountText(quizAvailable(query('#quiz-kind').value,query('#quiz-topic').value));
  if(screen==='nominit'&&!grammarRun) query('#gram-availability').textContent=trainingCountText(filteredGrammarPool().length);
  if(screen==='koetreenit'&&!examRun){
    query('#exam-availability').textContent=trainingCountText(examPracticeAvailable(Number(query('#exam-topic').value)));
    query('#mixed-title').textContent=`Sekoitus · ${state.trainingSize} tehtävää`;
  }
}
const normalize = str => str.normalize('NFC').toLowerCase().trim();
function setLanguage(language) {
  state.language = language;
  languageSelect.value = language;
  persist();
  // Translation quizzes are built in the language selected at their start.
  if (quiz?.hasTranslation && quiz.language !== language) quiz = null;
  else if (quiz) quiz.language = language;
  render();
}
function theme() {
  const dark = state.theme ? state.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  query('meta[name=theme-color]').content = dark ? '#121b17' : '#f4f6f3';
  query('#theme').textContent = dark ? '☀' : '☾';
  query('#theme').setAttribute('aria-label', dark ? 'Vaihda vaaleaan teemaan' : 'Vaihda tummaan teemaan');
}
query('#theme').addEventListener('click', () => {
  state.theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  theme();
  persist();
});
theme();
languageSelect.addEventListener('change', e => setLanguage(e.target.value));
welcome.addEventListener('cancel', e => e.preventDefault());
welcome.addEventListener('click', e => {
  const choice = e.target.closest('[data-language]');
  if (!choice) return;
  setLanguage(choice.dataset.language);
  welcome.close();
});
if (state.language) languageSelect.value = state.language;
else welcome.showModal();

function route() {
  const requested = location.hash.slice(1);
  screen = sections.includes(requested) ? requested : 'sanastot';
  document.querySelectorAll('.nav a').forEach(a => {
    if (a.hash === '#' + screen || (['koetreenit','nominit'].includes(screen) && a.hash === '#harjoitukset')) a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  });
  render();
}
function render() {
  if (screen === 'sanastot' || screen === 'rektiot') renderDictionary(screen === 'rektiot');
  if (screen === 'kortit') renderCards();
  if (screen === 'harjoitukset') renderQuiz();
  if (screen === 'kertaus') renderReview();
  if (screen === 'koetreenit') renderExam();
  if (screen === 'nominit') renderGrammar();
}
window.addEventListener('hashchange', () => { route(); window.scrollTo(0,0); main.focus({preventScroll:true}); });
function renderDictionary(isRection) {
  const f = filters[screen];
  const selectOptions = isRection
    ? option('', 'Kaikki rakenteet', f.pattern) + rections.map(t => option(t,t,f.pattern)).join('')
    : topicOptions(f.topic);
  const sort = option('az', 'A–Ö', f.sort) + option('za', 'Ö–A', f.sort) + (isRection ? option('pattern', 'Rakenteen mukaan', f.sort) : '');
  const fields = [['translation','Käännös'],['patternVisible','Rakenne'],['example','Esimerkki'],['core','46 keskeistä ilmausta']];
  main.innerHTML = heading(isRection ? 'Verbirektiot' : 'Sanastot', isRection ? 'Harjoittele verbien rakenteita ja niihin liittyviä sijamuotoja.' : 'Valmentavan koulutuksen sanoja ja ilmauksia.') +
    `${!isRection?`<button class="culture-shortcut" data-action="culture-topic">Uutta: Suomi ja perinteet</button>`:''}<div class="controls"><label class="sr" for="lookup">Hae sanalla tai käännöksellä</label><input id="lookup" type="search" data-filter="search" placeholder="Hae sanalla tai käännöksellä" value="${esc(f.search)}"><div class="filters"><select data-filter="${isRection ? 'pattern' : 'topic'}" aria-label="${isRection ? 'Rakenne' : 'Aihe'}">${selectOptions}</select><select data-filter="sort" aria-label="Järjestys">${sort}</select></div>${isRection ? `<fieldset><legend>Näytä</legend><div class="checks">${fields.map(([name,label]) => `<label><input type="checkbox" data-filter="${name}"${f[name] ? ' checked' : ''}>${label}</label>`).join('')}</div></fieldset>` : ''}</div><div id="culture-source"></div><p class="count muted" role="status" id="result-count"></p><div class="term-grid" id="entries"></div><div class="space" id="more"></div>`;
  renderResults(isRection);
}
function renderResults(isRection) {
  const f = filters[screen];
  const search = normalize(f.search);
  const culture=learningHelp.culture;
  query('#culture-source').innerHTML=!isRection&&f.topic===culture.topic?`<details class="culture-source"><summary>Aihe ja lähteet</summary><p>${esc(culture.note)}</p><p><a href="${esc(culture.url)}" target="_blank" rel="noopener noreferrer">${esc(culture.source)}</a></p>${culture.references.map(([label,url])=>`<p><a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a></p>`).join('')}</details>`:'';
  const found = entries.filter(item => {
    const fields = [item.fi, ...item.aliases, ...item[state.language || 'en'], ...item.rections.map(r => r[state.language || 'en'])];
    if (search && !fields.some(value => normalize(value).includes(search))) return false;
    return isRection ? item.rections.some(r => (!f.core || r.core) && (!f.pattern || f.pattern === r.pattern)) || (item.id === 'toimia' && !f.pattern) : !f.topic || item.topics.includes(f.topic);
  }).map(item => ({item, forms:item.rections.filter(r => (!f.core || r.core) && (!f.pattern || f.pattern === r.pattern)).sort((a,b)=>sorting.compare(a.pattern,b.pattern))}));
  found.sort((a,b) => (f.sort === 'pattern' ? sorting.compare(a.forms[0]?.pattern ?? '—', b.forms[0]?.pattern ?? '—') : 0) || sorting.compare(a.item.fi,b.item.fi) * (f.sort === 'za' ? -1 : 1));
  query('#result-count').textContent = `${found.length} ${found.length === 1 ? 'tulos' : 'tulosta'}`;
  const html = found.slice(0,f.limit).map(({item,forms}) => {
    if (isRection) {
      const rows = forms.map(r => `<div class="detail">${f.patternVisible ? `<span class="tag">${esc(r.pattern)}</span>` : ''}${f.translation ? `<p lang="${state.language || 'en'}">${esc(r[state.language || 'en'] || translation(item))}</p>` : ''}${f.example ? (f.translation ? sentenceExample(r.fi) : r.fi ? `<p>${esc(r.fi)}</p>` : '') : ''}</div>`).join('');
      const adverb = item.id === 'toimia' ? `<div class="detail">${f.patternVisible ? '<span class="tag">Miten? · tavan ilmaus</span>' : ''}${f.translation ? `<p>${esc(translation(item))}</p>` : ''}${f.example ? (f.translation ? sentenceExample('Ryhmä toimii hyvin.') : '<p>Ryhmä toimii hyvin.</p>') : ''}</div>` : '';
      return `<article class="term"><h3>${esc(item.fi)}</h3>${rows || adverb}</article>`;
    }
    const example = item.examples[0], definition = item.definitions[0];
    const inflections = item.forms.slice(0,3);
    const detail = [`<p><strong>Sanaliitto:</strong> ${esc(item.phrase.fi)}</p>`, item.morphology ? `<button type="button" data-morph="${esc(item.id)}">Taivutus ja sanatyypit</button>` : '', sentenceExample(example), ...inflections.map(form => `<p class="muted">${esc(form)}</p>`), definition && `<p class="muted">${esc(definition)}</p>`].filter(Boolean).join('');
    return detail ? `<details class="term"><summary><strong>${esc(item.fi)}</strong> <span class="muted" lang="${state.language || 'en'}">${esc(translation(item))}</span></summary><div class="detail">${detail}</div></details>` : `<article class="term"><h3>${esc(item.fi)}</h3><p class="muted" lang="${state.language || 'en'}">${esc(translation(item))}</p></article>`;
  }).join('');
  query('#entries').innerHTML = html || '<p>Hakuehdoilla ei löytynyt sanoja.</p>';
  query('#more').innerHTML = found.length > f.limit ? button('more','Näytä lisää') : '';
}
function buildDeck() {
  const available = entries.filter(item => (!cards.topic || item.topics.includes(cards.topic)) && (!cards.onlyMistakes || statsFor(item.id).due));
  cards.deck = shuffle(available.flatMap(item => {
    if (cards.mode === 'rektiot') return item.rections.filter(r=>r.core).map(r=>({item, r}));
    if (cards.mode === 'kesken' && statsFor(item.id).known) return [];
    return [{item}];
  }));
  cards.index = 0;
  cards.flipped = false;
}
function renderCards() {
  if (!cards.deck.length) buildDeck();
  const current = cards.deck[cards.index];
  const controls = `<div class="filters dir"><select id="card-topic" aria-label="Aihe">${topicOptions(cards.topic)}</select><select id="card-mode" aria-label="Korttityyppi">${[['kaikki','Kaikki sanat'],['kesken','Opeteltavat sanat'],['rektiot','Keskeiset rektiot']].map(([v,l])=>option(v,l,cards.mode)).join('')}</select></div><div class="filters dir">${cards.mode === 'rektiot' ? '' : button('direction', cards.direction === 'fi' ? 'Suomi → käännös' : 'Käännös → suomi')}${cards.onlyMistakes ? button('clear-mistakes','Näytä kaikki sanat') : ''}</div>`;
  const title = heading('Muistikortit','Käännä kortti napauttamalla.');
  if (!current) {
    main.innerHTML = title + controls + '<p class="panel">Tässä valinnassa ei ole kortteja.</p>';
    return;
  }
  const {item,r} = current;
  const foreign = r?.[state.language || 'en'] || translation(item);
  const fi = cards.flipped === (cards.direction === 'translation' && !r);
  const name = fi ? item.fi : r ? r.pattern : foreign;
  const counterpart = cards.flipped ? (r ? foreign : fi ? foreign : item.fi) : '';
  const hint = cards.flipped ? counterpart : 'Näytä kääntöpuoli';
  const example = cards.flipped ? r?.fi || item.examples[0] : '';
  const pattern = cards.flipped && !r && item.cardPattern
    ? `<span class="card-pattern" lang="fi"><span class="card-label">Rektio / rakenne</span><strong>${esc(item.cardPattern)}</strong></span>`
    : '';
  const exampleContent = example
    ? `<span class="card-example"><span class="card-label">Esimerkki</span><span lang="fi">${esc(example)}</span><span class="muted" lang="${currentLanguage()}">${esc(sentenceTranslation(example))}</span></span>`
    : '';
  const known = statsFor(item.id).known;
  main.innerHTML = title + controls + `
    <p class="count muted">${cards.index+1} / ${cards.deck.length}</p>
    <button type="button" class="flip" data-action="flip" aria-pressed="${cards.flipped}">
      <span class="flash-word" lang="${fi || r ? 'fi' : currentLanguage()}">${esc(name)}</span>
      ${cards.flipped && r ? `<span lang="fi">${esc(item.fi)}</span>` : ''}
      ${hint ? `<span class="muted" lang="${cards.flipped && (r || fi) ? currentLanguage() : 'fi'}">${esc(hint)}</span>` : ''}
      ${pattern}
      ${cards.flipped ? `<span class="card-label">Sanaliitto</span><span lang="fi">${esc(item.phrase.fi)}</span>${item.phrase[currentLanguage()] ? `<span class="muted" lang="${currentLanguage()}">${esc(item.phrase[currentLanguage()])}</span>` : ''}` : ''}
      ${exampleContent}
    </button>
    <div class="actions space">
      ${cards.flipped && item.morphology ? `<button type="button" data-morph="${esc(item.id)}">Taivutus</button>` : ''}
      ${button('previous','Edellinen')}
      ${button('known',known ? 'Palauta opeteltavaksi' : 'Osaan')}
      ${button('next-card','Seuraava',true)}
    </div>`;
}
const examples = [
  ['osallistua','rektio','Osallistun huomenna ___.','verkkoluennolle','verkkoluennolta|verkkoluennolla|verkkoluennon','Osallistua + mihin? Allatiivi -lle kertoo, mihin osallistut.'],
  ['kuulua','rektio','Harjoittelu kuuluu tähän ___.','tutkintoon','tutkinnosta|tutkinnossa|tutkinnolla','Kuulua + mihin? Tutkintoon on illatiivi.'],
  ['huolehtia','rektio','Jokainen huolehtii omista ___.','tehtävistään','tehtäviinsä|tehtävillään|tehtävinään','Huolehtia + mistä? Elatiivi -stä ilmaisee huolehtimisen kohteen.'],
  ['pyrkiä','rektio','Pyrin ___ suomea joka päivä.','käyttämään','käyttää|käyttäessä|käyttänyt','Pyrkiä + MA-infinitiivin illatiivi (-maan / -mään).'],
  ['aikoa','rektio','Aion ___ hakemuksen maanantaina.','lähettää','lähettämään|lähettäessä|lähettäen','Aikoa + A-infinitiivi. Infinitiivi lähettää on verbin perusmuoto.'],
  ['valmistua','rektio','Hän valmistui viime vuonna ___.','lähihoitajaksi','lähihoitajana|lähihoitajalle|lähihoitajalta','Valmistua + -ksi kertoo, minkä ammattinimikkeen henkilö sai.'],
  ['tuntua','rektio','Tehtävä tuntui aluksi ___.','vaikealta','vaikeaan|vaikeasta|vaikeassa','Tuntua + miltä? Ablatiivin pääte on -lta / -ltä.'],
  ['päästä käsiksi','rektio','Pääset käsiksi ___.','aineistoon','aineiston|aineistosta|aineistolla','Päästä käsiksi + mihin? Aineistoon on illatiivi.'],
  ['perustua','rektio','Ohje perustuu uuteen ___.','tutkimukseen','tutkimuksessa|tutkimuksesta|tutkimukselle','Perustua + mihin? Tutkimukseen on illatiivi.'],
  ['tutustua','rektio','Tutustu kurssin ___.','sisältöön','sisältöä|sisällöstä|sisällössä','Tutustua + mihin? Sisältöön on illatiivi.'],
  ['olla hyvä','rektio','Olen hyvä tekstien ___.','tiivistämisessä','tiivistämisestä|tiivistämisellä|tiivistämistä','Olla hyvä + missä? -minen-sana taipuu tässä inessiiviin.'],
  ['olla riippuvainen','rektio','Työryhmä on riippuvainen ___.','rahoituksesta','rahoitukseen|rahoitukselle|rahoituksena','Olla riippuvainen + mistä? Rahoituksesta on elatiivi.'],
  ['kehote','aukot','Kirjoitin tekoälylle selkeän ___.','kehotteen','kehotetta|kehote|kehotteella','Myönteisessä persoonamuotoisessa lauseessa yksi valmis kehote on tässä kokonaisobjekti.'],
  ['tietokanta','aukot','Tiedot tallennetaan ___.','tietokantaan','tietokannasta|tietokannalle|tietokannan','Tallentaa + mihin? Tietokantaan on illatiivi.'],
  ['arvioida','aukot','En arvioi tekoälyn ___.','vastausta','vastauksen|vastaus|vastaukseen','Kielteisessä lauseessa objekti on partitiivissa.'],
  ['harjoitustyö','aukot','Sinun täytyy palauttaa yksi ___ tänään.','harjoitustyö','harjoitustyön|harjoitustyöhön|harjoitustyöllä','Täytyy-rakenteessa yksikön kokonaisobjekti on tässä nominatiivissa.'],
  ['opintopiste','aukot','Kurssista saa viisi ___.','opintopistettä','opintopisteen|opintopisteeseen|opintopisteellä','Lukumäärää ilmaisevan numeron viisi jälkeen käytetään yksikön partitiivia.'],
  ['hakukohde','aukot','Tutustuimme kolmeen eri ___.','hakukohteeseen','hakukohdetta|hakukohteen|hakukohteessa','Tutustua + mihin? Kolmeen ja hakukohteeseen ovat illatiivissa.'],
  ['palaute','aukot','Haluaisin saada opettajalta ___.','palautetta','palautteeseen|palautteesta|palautteella','Kun määrää ei rajata, palautetta on partitiivissa.'],
  ['tentti','aukot','En päässyt läpi ___.','tentistä','tenttiin|tentillä|tenttinä','Päästä läpi + mistä? Tentistä on elatiivi.'],
  ['lukujärjestys','aukot','Katsoin tunnin alkamisajan ___.','lukujärjestyksestä','lukujärjestykseen|lukujärjestyksellä|lukujärjestyksenä','-stä kertoo tässä, mistä tieto löytyi.'],
  ['ryhmätyö','aukot','Harjoittelimme yhteistyötä pienessä ___.','ryhmätyössä','ryhmätyöstä|ryhmätyöllä|ryhmätyön','Pienessä ryhmätyössä on inessiivissä.'],
  ['johtua','verbi','Peruutus ___ opettajan sairastumisesta.','johtui','perustui|vaikutti|sitoutui','Johtua + mistä? Tässä kerrotaan peruutuksen syy.'],
  ['paneutua','verbi','En vain vilkaise aihetta, vaan ___ siihen perusteellisesti.','paneudun','tinkaan|puhun|selviän','Paneutua + mihin? Paneutuminen tarkoittaa asian perusteellista käsittelyä.'],
  ['ilmoittautua','verbi','Voit ___ kurssille täyttämällä ilmoittautumislomakkeen.','ilmoittautua','selvitä|puhua|tinkiä','Ilmoittautua kurssille tarkoittaa nimen antamista osallistujalistaan.'],
  ['syöttää','verbi','Käyttäjä ___ kysymyksen tekoälypalvelun tekstikenttään.','syöttää','tulkitsee|valvoo|arvioi','Syöttää tarkoittaa tässä tiedon kirjoittamista järjestelmään.'],
  ['läpäistä','verbi','Jotta saat hyväksytyn arvosanan, sinun täytyy ___ koe.','läpäistä','johtua|tutustua|tinkiä','Läpäistä koe tarkoittaa kokeesta läpi pääsemistä.'],
  ['kehittää','verbi','Haluan ___ kielitaitoani harjoittelemalla joka päivä.','kehittää','perustua|suostua|johtua','Kehittää taitoa tarkoittaa sen parantamista.'],
  ['neuvotella','verbi','Osapuolet yrittävät päästä sopimukseen ja ___ työnjaosta.','neuvottelevat','suostuvat|perustuvat|osallistuvat','Neuvotella + mistä? Neuvottelussa yritetään päästä sopimukseen.'],
  ['liittää','verbi','Muista ___ todistus hakemuksen liitteeksi.','liittää','tinkiä|perustua|vaikuttaa','Liittää tarkoittaa tässä asiakirjan lisäämistä hakemukseen.'],
  ['tinkiä','verbi','Aikaa on vähän, mutta laadusta emme halua ___.','tinkiä','suostua|sitoutua|ilmoittautua','Tinkiä + mistä? Ilmaus tarkoittaa tässä luopumista osasta vaatimuksia.'],
  ['valvoa','verbi','Opettajan tehtävänä on ___ koetilaisuutta.','valvoa','perustua|tutustua|valmistua','Valvoa tarkoittaa tässä tilanteen seuraamista ja sääntöjen noudattamisen varmistamista.'],
];
const kinds = {sekoitus:'Sekoitus', kaannos:'Valitse käännös', aukot:'Täydennä lause', rektio:'Valitse oikea rektio', verbi:'Valitse sopiva verbi'};
examples.push(...learningHelp.culture.questions);
examples.push(...learningHelp.rektio.questions);
examples.push(...learningHelp.practice.questions);
function quizAvailable(kind,topic) {
  const pool=entries.filter(item=>!topic||item.topics.includes(topic));
  if(kind==='sekoitus'||kind==='kaannos')return pool.length;
  const ids=new Set(pool.map(item=>item.id));
  return examples.filter(([id,k])=>ids.has(id)&&k===kind).length;
}
function buildQuiz(kind, topic, review = false) {
  const lang = state.language || 'en';
  const pool = entries.filter(item => (!topic || item.topics.includes(topic)) && (!review || statsFor(item.id).due));
  const ids = new Set(pool.map(item=>item.id));
  const fixed = shuffle(examples.filter(([id,k]) => ids.has(id) && (kind === 'sekoitus' || k === kind))).map(([id,k,text,answer,alternatives,explanation,questionId]) =>
    ({id, questionId, kind:k, text, answer, options:shuffle([answer, ...alternatives.split('|')]), explanation}));
  // Prepare normalized translations only when this mode needs them.
  const words = [];
  if (kind === 'sekoitus' || kind === 'kaannos') {
    const glosses = entries.map(item => {
      const gloss=item[lang][0].split(';')[0].trim();
      return {id:item.id,gloss,normalized:normalize(gloss),texts:item[lang].map(normalize)};
    });
    const glossById=new Map(glosses.map(item=>[item.id,item]));
    for (const item of shuffle(pool)) {
      const own=glossById.get(item.id);
      const alternatives=new Set();
      for (const other of shuffle(glosses)) {
        if(other.id===own.id||other.texts.some(t=>t.includes(own.normalized))||own.texts.some(t=>t.includes(other.normalized)))continue;
        alternatives.add(other.gloss);
        if(alternatives.size===3)break;
      }
      if(alternatives.size===3)words.push({id:item.id,kind:'kaannos',text:item.fi,answer:own.gloss,options:shuffle([own.gloss,...alternatives]),explanation:item.examples[0]});
    }
  }
  let questions;
  if (kind === 'sekoitus') {
    const types = ['kaannos','aukot','rektio','verbi'];
    const buckets = [words, ...types.slice(1).map(k=>fixed.filter(q=>q.kind === k))];
    const taken = new Set();
    questions = [];
    while (questions.length < state.trainingSize && buckets.some(bucket=>bucket.length)) {
      for (const bucket of buckets) {
        while (bucket.length && taken.has(bucket[0].id)) bucket.shift();
        const next = bucket.shift();
        if (!next) continue;
        questions.push(next);
        taken.add(next.id);
        if (questions.length === state.trainingSize) break;
      }
    }
  } else questions = (kind === 'kaannos' ? words : fixed).slice(0,state.trainingSize);
  quiz = {questions, index:0, correct:0, selected:null, kind, topic, review, language:lang, hasTranslation:questions.some(q=>q.kind==='kaannos')};
}
function renderQuiz() {
  const title = heading('Harjoitukset','Valitse aihe ja harjoituksen pituus. Kertaa virheet omaan tahtiin.');
  if (!quiz || !quiz.questions.length) {
    main.innerHTML = title + `<p class="space"><a class="exam-link" href="#nominit">Nominien taivutus · 4 harjoitustapaa</a><a class="exam-link" href="#koetreenit">Koetreenit · Suomen kieli 1 →</a></p><section class="panel stack"><label for="quiz-kind">Harjoitustyyppi</label><select id="quiz-kind">${Object.entries(kinds).map(([v,l])=>option(v,l,quiz?.kind)).join('')}</select><label for="quiz-topic">Aihe</label><select id="quiz-topic">${topicOptions(quiz?.topic)}</select>${trainingSizeHTML('quiz')}<p class="muted" role="status" id="quiz-availability">${trainingCountText(quizAvailable(quiz?.kind||'sekoitus',quiz?.topic||''))}</p>${quiz ? '<p role="status">Tässä aiheessa ei ole tämän tyyppisiä kysymyksiä. Valitse toinen aihe tai harjoitustyyppi.</p>' : ''}${button('start','Aloita harjoitus',true)}</section>`;
    return;
  }
  const q = quiz.questions[quiz.index];
  if (!q) {
    main.innerHTML = title + `<section class="panel stack"><h2>Tulos ${quiz.correct} / ${quiz.questions.length}</h2><p>${quiz.correct === quiz.questions.length ? 'Kaikki oikein!' : 'Virheet löytyvät Kertaus-sivulta.'}</p><div class="actions">${button('new-quiz','Uusi harjoitus',true)}<a href="#kertaus">Siirry kertaukseen</a></div></section>`;
    return;
  }
  const done = quiz.selected !== null, correct = quiz.selected === q.answer;
  const help = learningHelp.quiz[q.questionId || q.text];
  const item = byId.get(q.id);
  const hint = help
    ? translated(help[{en:'hintEn', ru:'hintRu', uk:'hintUk'}[quiz.language]], quiz.language)
    : `<p>${esc(item.examples[0] ?? item.definitions[0] ?? ('Aihe: ' + item.topics[0]))}</p>`;
  const quizSupport = help
    ? support('Käännä lause', translated(done && help.completed ? help.completed[quiz.language] : help[quiz.language], quiz.language)) + (!done ? support('Vinkki', hint) : '')
    : done ? sentenceExample(q.explanation) : support('Vinkki', hint);
  const choices = q.options.map((value,i) => `<button type="button" data-answer="${i}"${q.kind === 'kaannos' ? ` lang="${quiz.language}"` : ''}${done ? ` disabled class="${value === q.answer ? 'correct' : value === quiz.selected ? 'bad' : ''}"` : ''}>${esc(value)}</button>`).join('');
  const choiceClass = q.options.some(value=>value.split(/\s+/).some(word=>word.length>16)) ? 'choices choices-long' : 'choices';
  const detail = q.kind === 'kaannos' ? `<p>Oikea käännös <strong lang="${quiz.language}">${esc(q.answer)}</strong></p>` : `<p>Oikea vastaus <strong>${esc(q.answer)}</strong></p><p>${esc(q.explanation)}</p>`;
  main.innerHTML = `<div class="quiz-running"><div class="quiz-heading">${title}</div><section class="panel quiz-panel"><div class="muted">${quiz.index+1} / ${quiz.questions.length}</div><progress class="quiz-progress" max="${quiz.questions.length}" value="${quiz.index + Number(done)}" aria-label="Eteneminen"></progress><p class="muted">${kinds[q.kind]}</p>${help?.cue ? `<p class="quiz-cue">${esc(help.cue)}</p>` : ''}<h2 class="question" tabindex="-1">${esc(q.text)}</h2>${done ? `<details class="quiz-answered"><summary>Näytä vastausvaihtoehdot</summary><div class="${choiceClass}">${choices}</div></details>` : `<div class="${choiceClass}">${choices}</div>`}<div class="learning-help">${quizSupport}</div>${done ? `<div class="feedback${correct ? '' : ' bad'}" tabindex="-1" role="status"><strong>${correct ? 'Oikein' : 'Väärin'}</strong>${detail}</div><div class="actions space quiz-next">${button('next-question',quiz.index+1===quiz.questions.length ? 'Näytä tulos' : 'Seuraava kysymys', true)}</div>` : ''}</section><div class="space quiz-exit">${button('new-quiz','Valitse toinen harjoitus')}</div></div>`;
}
function answer(index) {
  if (!quiz || quiz.selected !== null) return;
  const q = quiz.questions[quiz.index];
  quiz.selected = q.options[index];
  const previous = statsFor(q.id);
  if (quiz.selected === q.answer) {
    quiz.correct++;
    const streak = previous.streak + 1;
    updateStats(q.id,{streak,due:previous.due && streak < 2});
  } else updateStats(q.id,{errors:previous.errors+1,streak:0,due:true});
  renderQuiz();
  query('.feedback').focus({preventScroll:true});
}
function renderReview() {
  const savedEntries = [...state.progress].filter(([id])=>byId.has(id));
  const pending = savedEntries.filter(([,s])=>s.due).sort((a,b)=>b[1].errors-a[1].errors);
  const stats = [[savedEntries.filter(([,s])=>s.known).length,'Opitut'],[savedEntries.reduce((sum,[,s])=>sum+s.errors,0),'Virheet'],[pending.length,'Kerrattavat']];
  const items = pending.map(([id,s])=>`<article class="term"><h3>${esc(byId.get(id).fi)}</h3><p lang="${state.language || 'en'}">${esc(translation(byId.get(id)))}</p><p class="muted">${s.errors} virhettä · ${s.streak} / 2 oikein peräkkäin</p><div class="review-example">${sentenceExample(byId.get(id).examples[0])}</div></article>`).join('');
  main.innerHTML = heading('Kertaus','Virheen jälkeen sana palaa harjoitteluun. Kaksi peräkkäistä oikeaa vastausta poistaa sanan kertauslistalta.') +
    `<div class="stats">${stats.map(([count,text])=>`<div class="panel"><strong>${count}</strong>${text}</div>`).join('')}</div>${trainingSizeHTML('review')}${pending.length ? `<div class="actions space">${button('review-quiz','Harjoittele virheitä',true)}${button('review-cards','Kertaa korteilla')}</div><div class="stack space">${items}</div>` : '<p class="panel">Kertauslistalla ei ole sanoja.</p>'}` + grammarStatsHTML();
}
main.addEventListener('input', e => {
  if (e.target.dataset.filter !== 'search') return;
  Object.assign(filters[screen],{search:e.target.value,limit:36});
  renderResults(screen === 'rektiot');
});
main.addEventListener('change', e => {
  const {target} = e;
  if(target.dataset.trainingSize!==undefined){setTrainingSize(Number(target.value));updateTrainingAvailability();}
  if(['quiz-kind','quiz-topic','exam-topic'].includes(target.id))updateTrainingAvailability();
  const name = target.dataset.filter;
  if (name && name !== 'search') {
    Object.assign(filters[screen],{[name]:target.type === 'checkbox' ? target.checked : target.value,limit:36});
    renderResults(screen === 'rektiot');
  }
  if (target.id === 'card-topic' || target.id === 'card-mode') {
    cards[target.id.slice(5)] = target.value;
    buildDeck();
    renderCards();
    query('#'+target.id).focus();
  }
});
main.addEventListener('click', e => {
  const target = e.target.closest('button');
  if (!target) return;
  if (target.dataset.answer !== undefined) return answer(Number(target.dataset.answer));
  const action = target.dataset.action;
  if(action==='culture-topic'){Object.assign(filters.sanastot,{topic:learningHelp.culture.topic,search:'',limit:36});renderDictionary(false);}
  if (action === 'more') {
    const go = filters[screen].limit;
    filters[screen].limit += 36;
    renderResults(screen === 'rektiot');
    const next = query('#entries').children[go];
    if (next) {
      const focus = next.querySelector('summary') || next;
      if (focus === next) focus.tabIndex = -1;
      focus.focus();
    }
  }
  if (['flip','previous','next-card','direction','known','clear-mistakes'].includes(action)) {
    const current = cards.deck[cards.index];
    if (action === 'flip') cards.flipped = !cards.flipped;
    if (action === 'previous' || action === 'next-card') {
      const n = cards.deck.length;
      cards.index = (cards.index + (action === 'previous' ? n-1 : 1)) % n;
      cards.flipped = false;
    }
    if (action === 'direction') {
      cards.direction = cards.direction === 'fi' ? 'translation' : 'fi';
      cards.flipped = false;
    }
    if (action === 'known' && current) {
      updateStats(current.item.id,{known:!statsFor(current.item.id).known});
      if (cards.mode === 'kesken' && statsFor(current.item.id).known) {
        cards.deck.splice(cards.index,1);
        cards.index = Math.min(cards.index, Math.max(0,cards.deck.length-1));
        cards.flipped = false;
      }
    }
    if (action === 'clear-mistakes') {cards.onlyMistakes=false; buildDeck();}
    renderCards();
    query(`[data-action="${action}"]`)?.focus({preventScroll:true});
  }
  if (action === 'start') {
    buildQuiz(query('#quiz-kind').value,query('#quiz-topic').value);
    renderQuiz();
    query('.question')?.focus();
  }
  if (action === 'new-quiz') {
    quiz = null;
    renderQuiz();
    query('#quiz-kind').focus();
  }
  if (action === 'next-question') {
    quiz.index++;
    quiz.selected=null;
    renderQuiz();
    query('.question, [data-action="new-quiz"]')?.focus();
  }
  if (action === 'review-quiz') {buildQuiz('sekoitus','',true); location.hash='harjoitukset';}
  if (action === 'review-cards') {
    cards = {topic:'',mode:'kaikki',direction:'fi',onlyMistakes:true,index:0,flipped:false,deck:[]};
    buildDeck();
    location.hash='kortit';
  }
});
__EXAM_MODULE__
route();
if ('serviceWorker' in navigator && ['https:','http:'].includes(location.protocol)) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
