from pathlib import Path
import re,json,hashlib,collections,unicodedata
r=Path('知习StudyDesk/curation/xigai'); names={'2023':'1习思想题库2023.pdf','2022':'习概2022机考题库.pdf','choice':'习概选择题.pdf'}
def clean(t):
 return re.sub(r'\s+','',t).strip()
allq=[];stats=[]
for name,file in names.items():
 t=(r/f'{name}.txt').read_text('utf8')
 t=re.sub(r'(?:更多大工学习考试资料|大工学习考试资料|Getmore)[^\n\f]*','',t,flags=re.I)
 starts=list(re.finditer(r'(?m)(?:^|(?<=\f))[ \t]*(?:(\d{1,3})[、．.]|(?P<new>【新】))[ \t]*',t))
 starts=[m for m in starts if not (name=='2023' and t[m.end():].startswith('5亿'))]
 qs=[];bad=[]
 for i,m in enumerate(starts):
  end=starts[i+1].start() if i+1<len(starts) else len(t);block=t[m.end():end]
  if name=='2023' and m.group('new'):block=re.sub(r'([A-F]+)\s*$',r'答案：\1',block)
  ans=list(re.finditer(r'(?:正确)?答案[：:][ \t]*([A-F](?:[ \t,，、]*[A-F])*|正确|错误|对|错|√|×)',block))
  if len(ans)!=1:bad.append({'number':m[1],'page':t[:m.end()].count('\f')+1,'answers':len(ans),'text':block});continue
  a=ans[0];answer=re.sub(r'[ ,，、\t]','',a[1]);stem=block[:a.start()];stem=re.sub(r'(?m)(^|(?<=\f))([A-F])(?=\d|PM)',r'\1\2、',stem);opts=list(re.finditer(r'([A-F])(?:[、．.]|(?=[ \t]+\S))\s*',stem));options=[]
  for j,o in enumerate(opts):options.append({'key':o[1],'text':clean(stem[o.end():opts[j+1].start() if j+1<len(opts) else len(stem)])})
  question=clean(stem[:opts[0].start()] if opts else stem)
  typ='判断题' if answer in ['正确','错误','对','错','√','×'] else ('多选题' if len(answer)>1 else '单选题')
  tag=re.search(r'【(单选题|多选题|判断题)】',question)
  if tag:typ=tag[1];question=question.replace(tag[0],'')
  if name!='2023':
   section=list(re.finditer(r'[一二三][．.]\s*(单选题|多选题|判断题)',t[:m.start()]))
   if section:typ=section[-1][1]
  if typ=='判断题':answer='√' if answer in ['正确','对','√'] else '×'
  issues=[]
  if typ!='判断题' and (len(options)<2 or len({o['key'] for o in options})!=len(options) or any(k not in [o['key'] for o in options] for k in answer)):issues.append('选项结构待原页核对')
  explanation=re.search(r'解析[：:]([\s\S]*)',block[a.end():]);explanation=clean(explanation[1]) if explanation else ''
  explanation=re.split(r'[一二三][．.]',explanation)[0]
  q={'id':'xigai-'+name+'-'+str(i+1),'course':'习近平新时代中国特色社会主义思想概论','chapter':'综合题库','sourceChapter':typ,'type':typ,'number':int(m[1]) if m[1] else '新增','question':question,'options':options,'answer':answer,'explanation':explanation,'sources':[{'file':file,'page':t[:m.end()].count('\f')+1,'answerPage':t[:m.end()+a.start()].count('\f')+1,'number':int(m[1]) if m[1] else '新增','type':typ,'occurrenceId':name+'-'+str(i+1),'version':name}],'needsReview':bool(issues),'reviewIssues':issues,'editorialReviewed':False,'answerVerified':True,'reviewStatus':'依据原PDF题后答案转录'}
  qs.append(q)
 (r/f'{name}-raw.json').write_text(json.dumps(qs,ensure_ascii=False,indent=2),encoding='utf8');(r/f'{name}-unparsed.json').write_text(json.dumps(bad,ensure_ascii=False,indent=2),encoding='utf8')
 stats.append({'file':file,'pages':len(t.split('\f'))-1,'questionStarts':len(starts),'answerMarkers':len(re.findall(r'(?:正确)?答案[：:]',t)),'parsed':len(qs),'bad':len(bad),'types':dict(collections.Counter(q['type'] for q in qs)),'issues':[(q['number'],q['sources'][0]['page']) for q in qs if q['needsReview']]})
 allq+=qs
print(json.dumps(stats,ensure_ascii=False,indent=2));(r/'raw-stats.json').write_text(json.dumps(stats,ensure_ascii=False,indent=2),encoding='utf8')
