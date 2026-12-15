"""Manual sequential checks with synthetic data only. Requires configured credentials."""
import os,sys,time,json
from pathlib import Path
import provider as api
os.chdir(Path(__file__).parent)
for line in Path('.env').read_text(encoding='utf-8-sig').splitlines():
    k,_,v=line.partition('=')
    if k in ('GIGACHAT_CREDENTIALS','GIGACHAT_SCOPE','GIGACHAT_MODEL','GIGACHAT_CA'):
        os.environ.setdefault(k,v.strip().strip(chr(34)).strip(chr(39)))
if not os.environ.get('GIGACHAT_CREDENTIALS'):sys.exit('No credentials')
post=api.post
last={}
def capture(*args):
    data=post(*args)
    if data.get('choices'):
        c=data['choices'][0]
        last.update(model=data.get('model'),finish=c.get('finish_reason'),raw=c.get('message',{}).get('content'))
    return data
api.post=capture
def run(key,ctx,label):
    last.clear()
    start=time.time()
    result=api.call(key,ctx,start+(70 if key[0] in 'GV' else 18))
    why=result['error']
    if why=='invalid' and last.get('finish')=='stop':
        try:api.validate_output(key,ctx,api.parse(key,ctx,last['raw']))
        except ValueError as ex:why=str(ex)[:90]
    record=dict(label=label,key=key,seconds=round(time.time()-start,2),tokens=result.get('tokens'),error=why,**last)
    with open('results.local','a',encoding='utf8') as f:f.write(json.dumps(record,ensure_ascii=False)+'\n')
    print(label,why or 'OK',record['seconds'],flush=True)
    if why in ('setup','http401','http403','http429','network'):sys.exit(1)
    return result.get('value')
if __name__=='__main__':
    if 'week' in sys.argv[1:]:
        import author
        dest=Path('drafts/live-week.json')
        if dest.exists():dest=dest.with_name('week-'+str(time.time_ns())+'.json')
        dest.parent.mkdir(exist_ok=True)
        def save(d):
            dest.write_text(json.dumps(d,ensure_ascii=False,indent=2),encoding='utf8')
        def gen(key,ctx):
            result=run(key,ctx,'week-'+key+'-'+ctx.get('step',''))
            if not result:raise ValueError(key)
            return result
        draft=author.week(api.LIB['G03']['input'],save,gen)
        try:
            edited=author.shorten(draft,5,gen)
            dest.with_stem(dest.stem+'-shorter').write_text(json.dumps(edited,ensure_ascii=False,indent=2),encoding='utf8')
        except ValueError:print('Patch rejected')
        sys.argv.remove('week')
    if 'web' in sys.argv[1:]:
        import subprocess
        samples=json.loads(subprocess.check_output(['node','samples.mjs']))
        for label,(k,c) in samples.items():run(k,c,label)
        sys.argv.remove('web')
    for k in (list(api.LIB) if sys.argv[1:]==['all'] else sys.argv[1:]):
        run(k,api.LIB[k]['input'],k)