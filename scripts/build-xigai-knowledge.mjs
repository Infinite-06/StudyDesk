import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const dir=path.join(root,'curation/xigai');
const pdf=path.join(root,'study-plan/xigai-2026.pdf');
const baseline=path.join(dir,'knowledge-reading-order.txt');
if(process.argv.includes('--extract')) {
  execFileSync('pdftotext',['-raw',pdf,baseline]);
  execFileSync('pdftotext',['-layout',pdf,path.join(dir,'knowledge-original.txt')]);
}
const text=fs.readFileSync(baseline,'utf8').replace(/\r/g,'');
const pages=text.split('\f');
const chapters=[];
let chapter,item;
for(let p=1;p<pages.length;p++) {
  for(const raw of pages[p].split('\n')) {
    const line=raw.trim();
    if(!line) continue;
    const heading=line.match(/^(导论|第[一二三四五六七八九十]+章)\s*(.*)$/);
    if(heading) {
      chapter={name:heading[1],title:heading[2]||'习近平新时代中国特色社会主义思想的科学体系',items:[]};
      chapters.push(chapter); item=undefined; continue;
    }
    const start=line.match(/^(\d+)[.．]\s*(.*)$/);
    if(start) {
      if(!chapter) throw new Error('No chapter at page '+(p+1));
      item={number:Number(start[1]),chunks:[],source_pages:[]};
      chapter.items.push(item);
      if(start[2])item.chunks.push(start[2]);
    }else {
      if(!item) throw new Error('Unexpected text '+line);
      item.chunks.push(line);
    }
    if(!item.source_pages.includes(p+1))item.source_pages.push(p+1);
  }
}
const titles=[
'两个结合|主要内容的三组概括|十个明确的地位|十四个坚持的地位|十三个方面成就|六个必须坚持|三个重大时代课题|写入党章的时间|理论的历史地位|两个确立',
'坚持和发展中国特色社会主义这篇大文章|中国特色社会主义的地位|道路、理论、制度、文化|进入新时代的意义|社会主要矛盾的转化|两个没有变|党的基本理论|党的基本路线|四个全面战略布局|中国化时代化的马克思主义行',
'中华民族伟大复兴的战略进程|中国梦的本质|中国梦首次提出|百年奋斗的主题|全面建成小康社会的意义|中国式现代化的五个中国特色|中国式现代化的本质要求|前进道路的五项重大原则|六组重大关系|党的领导与中国式现代化|中国式现代化的世界意义|现代化强国战略安排',
'最本质的特征|制度的最大优势|党的四种能力|最高政治领导力量|全面、系统、整体的领导|党的领导的最高原则|维护党中央权威和集中统一领导|民主集中制|根本领导制度|总揽全局、协调各方',
'人民创造历史|人民立场|党的初心和使命|最大政治优势与最大危险|党的奋斗目标|人民是最终评判者|群众路线|调查研究|共同富裕的地位|推进共同富裕的原则与分配结构',
'全面深化改革开放的必然性|新时代改革的性质|改革开放的正确方向|社会主义制度的自我完善和发展|全面深化改革总目标|国家治理体系和治理能力|制度选择的决定因素|改革开放的方法论|改革、发展、稳定|新时代的根本动力|更高水平对外开放',
'高质量发展的地位|新发展理念|高质量发展的内涵|经济发展新常态|新发展阶段|社会主义基本经济制度|两个毫不动摇|政府和市场的关系|新发展格局|乡村振兴战略|现代化产业体系|区域协调发展',
'教育、科技、人才的地位|科教兴国战略|人才强国战略的内涵|人才强国战略的实施|创新驱动发展战略|教育的地位与办学方向|立德树人和教育根本问题|科技自立自强|科技体制机制改革|自主创新|人才的战略地位|人才工作的保证、保障和条件',
'国体与政体|政治制度体系|社会主义政治制度优势|政治发展道路|全过程人民民主的四组统一|全过程人民民主的特征|五级人民代表大会|社会主义协商民主|基层民主|新时代统一战线|中华民族共同体意识|新时代爱国统一战线的历史责任',
'习近平法治思想的十二个坚持|法治道路的核心要义|全面依法治国的核心|宪法的地位|法治体系与总抓手|法治实施体系|法治保障体系|党内法规体系|法治中国的总体目标|法治建设的四个环节',
'中国特色社会主义文化发展道路|文化繁荣兴盛的意义|文化自信的地位与基础|意识形态的作用|建设社会主义意识形态|马克思主义指导地位的根本制度|理论联系实际与四种认同|互联网与意识形态|社会主义核心价值观|伟大建党精神|新时代精神成果|公民道德建设工程|时代新风新貌|新时代新的文化使命|文化事业和文化产业|文化软实力的根本',
'民生福祉与发展目的|增进民生福祉的意义|社会建设的七个有|保障和改善民生的思路与原则|收入分配与共同富裕|三次分配协调配套|就业优先战略|社会保障体系|健康中国|社会治理的内涵|从社会管理到社会治理|社会治理共同体|治理重心与枫桥、浦江经验|四种治理方式|社会治理体系|市域社会治理',
'生态文明的历史趋势|人与自然和谐共生|天人合一|生态环境问题的根源|绿水青山的财富属性|两山关系的关键|生态文明建设的多重意义|美丽中国|双碳工作与四组关系|生态文明建设的战略地位|全球生态环境治理|生态文明思想的十个坚持',
'国家安全的含义|国家安全的高风险期|总体国家安全观的系统思维|总体国家安全观的五个要素|总体国家安全观的关键|新时代国家安全成就与教育日|统筹发展和安全|维护政治安全|海外利益安全|国家安全能力建设|灰犀牛事件|黑天鹅事件',
'国防和军队的战略支撑|强军思想的十一个明确|和平发展与现实威胁|军队使命的四个战略支撑|强军目标的科学内涵|国防军队新三步走|党对军队绝对领导的制度|军委主席负责制|政治建军',
'一国两制的提出与实践|一国两制的含义|一国与两制的关系|一国两制的根本宗旨|全面管治权与高度自治权|依法治港治澳|爱国者治港、爱国者治澳|粤港澳大湾区|台湾问题与九二共识',
'人类命运共同体与一带一路|全人类共同价值的提出|对外工作的出发点和落脚点|人类命运共同体的目标|一带一路的原则、理念和五通|周边外交|新型国际关系|全球治理观|和平发展道路|共同价值与普世价值的区别|新型政党关系|全球治理倡议',
'全面从严治党的地位与要求|集中学习教育|党的政治建设|党的作风建设|一体推进三不腐|跳出历史周期率的两个答案|自我革命与四个自我|大党独有难题|三个务必'
].map(s=>s.split('|'));
if(chapters.length!==18)throw new Error('Expected 18 chapters');
let count=0;
const records=[];
const output=chapters.map((ch,c)=>{
  if(ch.items.length!==titles[c].length)throw new Error(`${ch.name}: ${ch.items.length} vs ${titles[c].length}`);
  const items=ch.items.map((entry,i)=>{
    if(entry.number!==i+1)throw new Error('Number gap '+ch.name);
    const body=entry.chunks.join('').replace(/(?<=[\u3400-\u9fff\d]) +(?=[\u3400-\u9fff\d])/g,'');
    const sentences=body.match(/[^。！？]+[。！？]?/g)||[body];
    // Verbatim recall cue, kept separate from the complete original point.
    const remember=[sentences[0]];
    records.push({chapter:ch.name,number:entry.number,source_pages:entry.source_pages,body});
    count++;
    return {title:`${entry.number}. ${titles[c][i]}`,body:sentences.join('\n'),remember,supplement:[],pitfalls:[],editorial:[],source_pages:entry.source_pages,source_number:entry.number};
  });
  return {name:ch.name,title:ch.title,overview:`原讲义${items.length}个知识点；按原编号完整阅读，再用原文摘录回忆。`,sections:[{name:'课程知识要点',items}]};
});
const data={version:'2026.11.28',source:'study-plan/xigai-2026.pdf',courses:[{name:'习近平新时代中国特色社会主义思想概论',title:'习近平新时代中国特色社会主义思想概论：2026课程知识要点',description:['依据用户提供的2026课程知识要点，保留导论与十七章全部编号知识点。','正文保留原文，仅整理断行和空白；卡片标题为编辑概括，速记为原文首句摘录。','页码为原PDF物理页码，含封面；本资料是知识讲义，不作为新增试题。'],source_pdf:'xigai-outline',chapters:output}]};
fs.writeFileSync(path.join(root,'data/xigai-knowledge.json'),JSON.stringify(data,null,2)+'\n');
fs.writeFileSync(path.join(dir,'knowledge-baseline.json'),JSON.stringify(records,null,2)+'\n');
const audit={sourceSha256:createHash('sha256').update(fs.readFileSync(pdf)).digest('hex'),physicalPages:pages.filter(p=>p.trim()).length,chapterCount:chapters.length,itemCount:count,chapters:output.map(ch=>({name:ch.name,title:ch.title,items:ch.sections[0].items.length,pages:[...new Set(ch.sections[0].items.flatMap(i=>i.source_pages))]})),visualSamples:[2,15,27],extraction:'pdftotext -raw; layout baseline retained separately',sourceNumbersContinuous:true};
fs.writeFileSync(path.join(dir,'knowledge-audit.json'),JSON.stringify(audit,null,2)+'\n');
console.log(JSON.stringify(audit,null,2));
