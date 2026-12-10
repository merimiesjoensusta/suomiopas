// Rection views are derived from the same canonical vocabulary as cards and quizzes.
function rectionMatches(r,f){return (!f.core||r.core)&&(!f.pattern||rectionGroup(r)===f.pattern);}
function rectionOptions(f){
 const pool=entries.flatMap(w=>w.rections).filter(r=>!f.core||r.core);
 const counts=new Map();for(const r of pool){const k=rectionGroup(r);counts.set(k,(counts.get(k)||0)+1);}
 return option('',`Kaikki rakenteet (${pool.length})`,f.pattern)+[...counts.keys()].sort(sorting.compare).map(t=>option(t,`${t} (${counts.get(t)})`,f.pattern)).join('');
}
function rectionTypeLabel(r){return r.constructionType==='modifier'?'Muu ilmaus':r.constructionType==='object'?'Objektin muoto':'Rektio / täydennys';}
function highlightRectionExample(r){
 const parts=r.exampleGap.split('___');
 if(parts.length!==2)return `<p>${esc(r.fi)}</p>`;
 return `<p lang="fi">${esc(parts[0])}<strong class="rection-target">${esc(r.exampleTarget)}</strong>${esc(parts[1])}</p>`;
}
function rectionExample(r){return highlightRectionExample(r)+support('Käännä esimerkki',translated(sentenceTranslation(r.fi)));}
const isRectionDeck=()=>cards.mode==='rektiot'||cards.mode==='rektiot_all';
