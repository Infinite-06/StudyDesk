import {readFile,writeFile,rename} from 'node:fs/promises';
const bank=JSON.parse(await readFile(new URL('./curated-xigai.json',import.meta.url),'utf8'));
const ids=new Set();
for(const c of bank.courses)for(const ch of c.chapters)for(const q of ch.questions){
 if(ids.has(q.id)||!q.sources.length)throw Error('Invalid ID/source '+q.id);ids.add(q.id);
 if(q.type==='判断题'?!['√','×'].includes(q.answer):[...q.answer].some(k=>!q.options.some(o=>o.key===k)))throw Error('Invalid answer '+q.id);
}
const output=new URL('../../data/xigai.json',import.meta.url),tmp=new URL('../../data/xigai.json.tmp',import.meta.url);
await writeFile(tmp,JSON.stringify(bank,null,2));await rename(tmp,output);console.log('习概正式基线已重建：'+ids.size+' 题');
