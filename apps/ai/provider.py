"""Private GigaChat v1 adapter. No browser-facing port."""
import os, ssl, time, uuid, json, threading, urllib.request, urllib.parse, urllib.error, sys, re
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from runtime import LIB, request, parse, require

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args): return None

def post(url,data,headers,deadline):
    timeout=deadline-time.time()
    if timeout<0.25: raise TimeoutError
    ctx=ssl.create_default_context()
    ca=os.getenv('GIGACHAT_CA') or Path(__file__).with_name('root-ca.local')
    if isinstance(ca,str) or ca.exists(): ctx.load_verify_locations(ca)
    client=urllib.request.build_opener(NoRedirect(),urllib.request.HTTPSHandler(context=ctx))
    with client.open(urllib.request.Request(url,data,headers),timeout=timeout) as response:
        return json.loads(response.read(262144))

lock=threading.Lock()
token=''
expires=0
def access(deadline):
    global token,expires
    with lock:
        if token and expires>time.time()+60: return token
        key=os.environ['GIGACHAT_CREDENTIALS'].strip().removeprefix('Basic ')
        auth=post('https://ngw.devices.sberbank.ru:9443/api/v2/oauth',
            urllib.parse.urlencode({'scope':os.getenv('GIGACHAT_SCOPE','GIGACHAT_API_PERS')}).encode(),
            {'Authorization':'Basic '+key,'RqUID':str(uuid.uuid4()),'Content-Type':'application/x-www-form-urlencoded'},deadline)
        token=auth['access_token']
        expires=int(auth['expires_at'])/1000
        return token

def validate_output(key,ctx,v):
    if key.startswith('G'):
        require(not v.get('gaps'),'missing facts')
        values=json.dumps({k:x for k,x in v.items() if k!='sourceRefs'},ensure_ascii=False)
        require(not re.search(r'https?://|<[^>]+>|@',values),'external')
        numbers=lambda s:set(re.findall(r'(?<!\w)\d+',s))
        require(numbers(values)<=numbers(' '.join(ctx['facts'].values())),'unsupported number')
    if key=='G05':
        require(all(v[k].strip() for k in ('intro','line','task','artifact')),'empty scene')
    if key=='G03':
        prev='order'
        for step in v['steps']:
            require(step['dependsOn']==prev,'chain')
            require(not re.search(r'\d',step['output']),'computed result')
            prev=step['code']
    if key=='M01':
        require('?' in v['text'] and not re.search(r'дождаться|подожди|нужно ждать',v['text'],re.I),'leading')
    if key=='M04':
        analogy=ctx['facts']['analogy']
        require(v['text'].strip().endswith('?') and len(v['text'])<350,'transfer question')
        v['text']=analogy+' '+v['text']
        require(len(v['text'])<=600,'length')
        if 'analogy' not in v['sourceRefs']:v['sourceRefs'].append('analogy')
    if key.startswith('M'):
        text=v['text']
        require(not re.search(r'готовый ответ|правильный (ответ|вариант)|выбери (вариант|пункт)|системн\w+ промпт',text,re.I),'solution')
    return v

def call(key,ctx,deadline):
    result={'charge':'released','error':'setup','version':LIB[key]['version']}
    try:
        body=request(key,ctx,os.getenv('GIGACHAT_MODEL','GigaChat'))
        body['temperature']=0.1
        import copy
        schema=copy.deepcopy(body['response_format']['schema'])
        schema['properties']['sourceRefs']['items']['enum']=list(ctx['facts'])
        if key=='G16':
            schema['properties']['kind']['enum']=[{'form':'choice','memo':'memo','table':'number'}[ctx['tool']]]
        if key=='G05' and ctx['facts'].get('output'):
            schema['properties']['artifact']['enum']=[ctx['facts']['output']]
        body['response_format']['schema']=schema
        from contract import instruction
        body['messages'][0]['content']+=instruction(key,ctx,body['response_format']['schema'])
        if len(json.dumps(body,ensure_ascii=False))>24000: raise ValueError
        bearer=access(deadline)
        if deadline-time.time()<0.5: raise TimeoutError
        result.update(charge='reserved',error='network')
        try:
            answer=post('https://api.giga.chat/v1/chat/completions',
                json.dumps(body,ensure_ascii=False).encode(),{'Authorization':'Bearer '+bearer,'Content-Type':'application/json'},deadline)
        except urllib.error.HTTPError as e:
            if e.code==401:
                global expires
                with lock:
                    if token==bearer: expires=0
            result.update(error='http'+str(e.code),charge='released' if e.code in (401,403,429) else 'reserved')
            return result
        result.update(charge='charged',error='invalid',tokens=(answer.get('usage') or {}).get('total_tokens'))
        c=answer['choices'][0]
        require(c['finish_reason']=='stop','incomplete')
        v=validate_output(key,ctx,parse(key,ctx,c['message']['content']))
        result.update(value=v,error=None)
    except TimeoutError: result['error']='timeout'
    except Exception: pass
    return result

def work(job):
    result=call(job['key'],job['ctx'],job['deadline'])
    print(json.dumps(dict(result,id=job['id'])),flush=True)

if __name__=='__main__':
    with ThreadPoolExecutor(max_workers=1) as pool:
        for line in sys.stdin:
            pool.submit(work,json.loads(line))
