from pathlib import Path
import json,re,unicodedata,hashlib,collections
r=Path('知习StudyDesk/curation/xigai');data=r.parent.parent/'data'
def norm(s):return ''.join(x for x in unicodedata.normalize('NFKC',s) if not x.isspace() and x not in ',。.;:!?，；：！？“”‘’\"\'()（）')
def body(q):return (q['type'],norm(q['question']),tuple(sorted(norm(o['text']) for o in q['options'])))
def ans(q):return q['answer'] if q['type']=='判断题' else tuple(sorted(norm(o['text']) for o in q['options'] if o['key'] in q['answer']))
seen={};raw=[]
for n in ['2023','2022','choice']:raw+=json.loads((r/f'{n}-raw.json').read_text('utf8'))
for q in raw:
 if q['id']=='xigai-choice-76':q['question']='“坚持党要管党、全面从严治党”是新时代党的建设的()。';q['editorialReviewed']=True
 q['answerVerified']=False;q['answerBasis']='照录来源印刷答案，未独立证实学术正确性';q['source']=q['sources'][0]['file'];key=(body(q),ans(q))
 if key in seen:
  dest=seen[key];dest['sources']+=q['sources'];dest.setdefault('legacyIds',[]).append(q['id'])
  if not dest['explanation']:dest['explanation']=q['explanation']
 else:seen[key]=q
qs=list(seen.values());groups=collections.defaultdict(list)
for q in qs:groups[body(q)].append(q)
conf=[]
for g in groups.values():
 if len(g)>1:
  conf.append(g)
  for q in g:q.update(needsReview=True,answerStatus='conflict',reviewIssues=['同题干、题型与选项的来源答案冲突'],conflictQuestionIds=[x['id'] for x in g if x!=q])
# Source text has a visibly incomplete phrase; do not silently invent wording.
for q in qs:
 if '以下论述的是()' in q['question']:
  q['needsReview']=True;q['reviewIssues'].append('原题干缺少“正确”等限定词，按原文保留待核对')
for q in qs:
 assert q['type']=='判断题' or (len(q['options'])>=2 and all(k in [o['key'] for o in q['options']] for k in q['answer']))
 assert len(q['question'])>5
out={'courses':[{'name':'习近平新时代中国特色社会主义思想概论','chapters':[{'name':'综合题库','questions':qs}]}]}
content=json.dumps(out,ensure_ascii=False,indent=2)
for p in [data/'xigai.json',r/'curated-xigai.json']:
 temp=p.with_suffix('.tmp');temp.write_text(content,encoding='utf8');temp.replace(p)
(r/'answer-conflicts.json').write_text(json.dumps(conf,ensure_ascii=False,indent=2),encoding='utf8')
rows=[];catalog=[]
for n,f in {'2023':'1习思想题库2023.pdf','2022':'习概2022机考题库.pdf','choice':'习概选择题.pdf'}.items():
 matching=[q for q in qs if any(s['file']==f for s in q['sources'])];occ=[s for q in matching for s in q['sources'] if s['file']==f];expected={'2023':289,'2022':257,'choice':148}[n]
 assert len(occ)==expected and len({s['occurrenceId'] for s in occ})==expected
 row={'file':f,'objectiveOccurrences':expected,'coveredOccurrences':len(occ),'independentQuestions':len(matching),'unresolvedQuestions':sum(q['needsReview'] for q in matching),'missingOccurrences':0};rows.append(row)
 catalog.append(dict(row,id='xigai-'+n,relativePath='data/sources/xigai-'+n+'.pdf',pages={'2023':51,'2022':43,'choice':36}[n],status='正文全部客观题核销完成；答案照录原资料',version=n))
stats={'questions':len(qs),'sourceOccurrences':len(raw),'needsReview':sum(q['needsReview'] for q in qs),'scorable':sum(not q['needsReview'] for q in qs),'answerConflictGroups':len(conf),'types':dict(collections.Counter(q['type'] for q in qs))}
for p,obj in [(data/'xigai-catalog.json',catalog),(r/'source-coverage.json',{'stats':stats,'sources':rows}),(data/'xigai-quality.json',stats)]:p.write_text(json.dumps(obj,ensure_ascii=False,indent=2),encoding='utf8')
print(stats)
for g in conf:print('CONFLICT',[(q['id'],q['question'],q['answer']) for q in g])
