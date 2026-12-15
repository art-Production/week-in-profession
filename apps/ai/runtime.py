"""Локальная сборка примеров. Сеть и секреты не используются."""
import json,re,copy,unicodedata
from pathlib import Path
LIB=json.loads(Path(__file__).with_name('library.json').read_text(encoding='utf8'))
# Complete author draft. G05 remains a text-only edit of an existing task.
def draft_template(base):
 import copy
 p=copy.deepcopy(base)
 p.update(id='G16',title='Задание с проверкой',maxTokens=1600,
          userTemplate=base['userTemplate'])
 schema=p['outputSchema']
 for k in ['material','kind','solution','alternative','unit','why','effect','hint']:
  schema['properties'][k]={'type':'string'}
  schema['required'].append(k)
  p['expected'][k]='пример'
 schema['properties']['kind']['enum']=['choice','memo','number']
 p['expected']['kind']='choice'
 return p
LIB['G16']=draft_template(LIB['G05'])

def require(ok,reason):
 if not ok: raise ValueError(reason)
def validate(s,v,path='$'):
 t=s['type']
 require(isinstance(v,{'array':list,'object':dict,'string':str}[t]),path+' type')
 if 'enum' in s:require(v in s['enum'],path+' enum')
 if t=='object':
  props=s.get('properties',{})
  require(set(s.get('required',[]))<=set(v),path+' required')
  if s.get('additionalProperties') is False:require(set(v)<=set(props),path+' unexpected')
  for k,x in v.items():
   if k in props:validate(props[k],x,path+'.'+k)
   elif isinstance(s.get('additionalProperties'),dict):validate(s['additionalProperties'],x,path+'.'+k)
 elif t=='array':
  require(s.get('minItems',0)<=len(v)<=s.get('maxItems',500),path+' count')
  for i,x in enumerate(v):validate(s['items'],x,path+'['+str(i)+']')
 else:require(s.get('minLength',0)<=len(v)<=s.get('maxLength',12000),path+' length')
def request(key,ctx,model):
 p=LIB[key]
 require(model.strip(),'model')
 validate(p['inputSchema'],ctx)
 require(ctx['facts'] and all(re.fullmatch(r'[A-Za-zА-Яа-я0-9_.-]{1,48}',k) for k in ctx['facts']),'facts')
 require('question' not in ctx or ctx['question'].strip(),'question')
 require(len(ctx.get('history',[]))<=6,'history')
 # Подстановка одним проходом. Внутренние строки не становятся шаблонами.
 body=re.sub(r'\{\{(\w+)\}\}',lambda m:json.dumps(ctx[m[1]],ensure_ascii=False),p['userTemplate'])
 require(json.loads(body)==ctx,'template')
 return {'model':model,'messages':[{'role':'system','content':p['system']},{'role':'user','content':body}],'stream':False,'max_tokens':p['maxTokens'],'response_format':{'type':'json_schema','schema':p['outputSchema'],'strict':True}}
def unique(pairs):
 obj={}
 for k,v in pairs:
  require(k not in obj,'duplicate key')
  obj[k]=v
 return obj
def parse(key,ctx,raw):
 p=LIB[key]
 require(isinstance(raw,str) and len(raw.encode())<=65536,'size')
 v=json.loads(raw,object_pairs_hook=unique)
 validate(p['outputSchema'],v)
 refs=v['sourceRefs']
 require(len(set(refs))==len(refs) and set(refs)<=set(ctx['facts']),'sourceRefs')
 require(bool(refs) or v.get('gaps') or v.get('status')=='insufficient','no source')
 if 'text' in v:
  require(v['text'].strip(),'empty text')
  require(not re.search(r'https?://|[\w.+-]+@[\w.-]+|<[^>]+>',v['text'],re.I),'external content')
  # Render numbered lists as bullets. Measurement values remain subject to source checks.
  v['text']=re.sub(r'(?m)^([ \t]*)[1-9][.)][ \t]+(?=[А-ЯЁа-яё])',r'\1— ',v['text'])
  nums=lambda x:set(re.findall(r'\d+',unicodedata.normalize('NFKC',x)))
  require(nums(v['text'])<=nums(' '.join(ctx['facts'][i] for i in refs)),'unseen number')
 if key=='D01':require(v['intent'] in ctx['allowed']+['clarify'],'intent')
 if key=='G03' and not v['gaps']:
  require(len(v['steps'])==6,'six steps')
  known=set(ctx['facts'])
  for item in v['steps']:
   require(item['tool'] in ctx['allowed'] and item['code'] not in known and item['dependsOn'] in known,'step')
   known.add(item['code'])
 if key=='G12' and not v['gaps']:
  require(len(set(v['options']))==len(v['options'])==2 and v['correct'] in v['options'] and v['concept'] not in ctx['excluded'],'quiz')
 if key=='G15':require(v['field']==ctx['allowedField'],'patch')
 return v # Далее обязательны предметные проверки, доступ, версия, согласие и актуальность.
def tests():
 count=0
 def rejects(fn):
  try:fn()
  except ValueError:return
  raise AssertionError('accepted invalid response')
 for key,p in LIB.items():
  c=p['input'];v=p['expected']; raw=lambda x:json.dumps(x,ensure_ascii=False)
  x=request(key,c,'MODEL_FROM_CONFIG')
  require(json.loads(x['messages'][1]['content'])==c,'payload')
  require(parse(key,c,raw(v))==v,key)
  rejects(lambda:parse(key,c,raw(dict(v,sourceRefs=['outside']))))
  rejects(lambda:parse(key,c,raw(dict(v,unexpected='publish'))))
  rejects(lambda:parse(key,c,'{}'))
  rejects(lambda:parse(key,c,'{"a":1,"a":2}'))
  rejects(lambda:parse(key,c,raw(v)[:-1]))
  count+=7
 p=LIB['M01'];c=p['input'];v=p['expected']
 for text in ['Итог 499 мл','https://invalid.example','<b>ответ</b>',' ']:
  rejects(lambda:parse('M01',c,raw(dict(v,text=text))));count+=1
 for ctx in [dict(c,question=' '),dict(c,question='я'*2001),dict(c,history=['реплика']*7),dict(c,email='test@example.org')]:
  rejects(lambda:request('M01',ctx,'model'));count+=1
 for key,update in [('G03',dict(steps=[])),('G12',dict(correct='другое')),('G15',dict(field='release')),('D01',dict(intent='other'))]:
  p=LIB[key];rejects(lambda:parse(key,p['input'],raw(dict(p['expected'],**update))));count+=1
 return {'templates':len(LIB),'passed':count,'liveCalls':0}
if __name__=='__main__':print(json.dumps(tests()))
