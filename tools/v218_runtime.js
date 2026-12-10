// Canonical progress keys for the reviewed synonym merges (v2.1.8).
const canonicalProgressId=id=>Object.hasOwn(learningHelp.revision.merges,id)?learningHelp.revision.merges[id]:id;
function migrateWordProgress(raw){
  const result=new Map();
  const nonnegative=x=>Number.isSafeInteger(x)&&x>=0?x:0;
  for(const [oldId,s] of Object.entries(raw||{})){
    if(!s||typeof s!=='object')continue;
    const id=canonicalProgressId(oldId),previous=result.get(id);
    const next={known:s.known===true,due:s.due===true,errors:nonnegative(s.errors),streak:nonnegative(s.streak)};
    if(previous){
      next.known=previous.known||next.known;
      next.due=previous.due||next.due;
      next.errors=previous.errors+next.errors;
      next.streak=Math.min(previous.streak,next.streak);
    }
    result.set(id,next);
  }
  return result;
}
const searchNormalize=value=>String(value??'').normalize('NFC').toLocaleLowerCase('fi').replace(/\s+/gu,' ').trim();
function dictionaryExamples(item){
 return [...new Set([...item.examples,...(item.definitionExamples||[]),...(item.decemberExamples||[]),...(item.revisionExamples||[]),...item.rections.map(r=>r.fi)])].filter(Boolean);
}
function visibleAliases(item){return [...new Set([...(item.lessonAliases||[]),...item.aliases])].filter(x=>searchNormalize(x)!==searchNormalize(item.fi));}
function rectionSearchFields(item){return [item.id,item.fi,...item.aliases,...['en','ru','uk'].flatMap(l=>item[l]),...item.rections.flatMap(r=>[r.pattern,r.fi,r.en,r.ru,r.uk])];}
// All three languages can be searched without changing the displayed language.
function dictionarySearchFields(item){
 const examples=dictionaryExamples(item),rows=definitionByWord.get(item.id)||[];
 return [...rectionSearchFields(item),...item.forms,item.phrase.fi,...item.definitions,...examples,
  ...examples.flatMap(s=>Object.values(learningHelp.sentences[s]||{})),
  ...rows.flatMap(r=>[r.original,r.text,...Object.values(r.originalTranslations),...Object.values(r.translations)])].filter(Boolean);
}
function searchRank(item,search){
 const q=searchNormalize(search),names=[item.id,item.fi,...item.aliases].map(searchNormalize),glosses=['en','ru','uk'].flatMap(l=>item[l]).map(searchNormalize);
 return names.some(x=>x===q)?0:names.some(x=>x.startsWith(q))?1:names.some(x=>x.includes(q))?2:glosses.some(x=>x===q)?3:glosses.some(x=>x.includes(q))?4:5;
}
