"""Local author only. No public generation endpoint or automatic publication."""
import argparse, json, os, time, sys, re, copy
from pathlib import Path
from provider import call, LIB, require

def generate(key,ctx):
    result=call(key,ctx,time.time()+75)
    if result['error']: raise ValueError(key+' '+result['error'])
    return result['value']

def week(brief,save,run=generate):
    plan=run('G03',brief)
    previous='order'
    for s in plan['steps']:
        require(s['dependsOn']==previous and re.fullmatch(r'[А-ЯA-Z0-9_-]{1,24}',s['code']) and s['action'].strip() and s['output'].strip(),'chain')
        previous=s['code']
    require(len(plan['steps'])==6 and plan['final'].strip(),'plan')
    draft={'status':'draft','brief':brief,'plan':plan,'scenes':[]}
    save(draft)
    for index,step in enumerate(plan['steps']):
        facts={**brief['facts'],'role':brief['role'],'action':step['action'],'output':step['output'],'input':step['dependsOn']}
        if brief==LIB['G03']['input'] and index<4:
            facts['order']='Партия № 24. Заказ на 600 коробок. Качество, сроки и доставка одинаковы. Сравниваем поставщиков А и Б для одного заказа.'
            if '360' in str(facts):raise ValueError('premature reveal')
        scene=run('G05',{'facts':facts,'step':step['code'],'tool':step['tool']})
        require(all(scene[k].strip() for k in ('intro','line','task','artifact')),'empty scene')
        draft['scenes'].append(scene)
        save(draft)
    return draft

def shorten(draft,n,run=generate):
    out=copy.deepcopy(draft)
    require(1<=n<=len(out['scenes']),'step')
    scene=out['scenes'][n-1]
    ctx={'facts':{'line':scene['line']},'allowedField':out['plan']['steps'][n-1]['code']+'.line'}
    v=run('G15',ctx)
    require(v['field']==ctx['allowedField'] and 0<len(v['value'].strip())<len(scene['line']) and re.findall(r'\d+',v['value'])==re.findall(r'\d+',scene['line']),'patch')
    scene['line']=v['value']
    out['status']='draft'
    return out

if __name__=='__main__':
    os.chdir(Path(__file__).parent)
    if Path('.env').exists():
        for line in Path('.env').read_text(encoding='utf-8-sig').splitlines():
            if line.startswith('GIGACHAT_') and '=' in line:
                k,v=line.split('=',1)
                os.environ.setdefault(k.strip(),v.strip().strip(chr(34)).strip(chr(39)))
    p=argparse.ArgumentParser()
    p.add_argument('--brief',type=Path)
    p.add_argument('--draft',type=Path)
    p.add_argument('--shorten',type=int)
    p.add_argument('--out',required=True,type=Path)
    args=p.parse_args()
    def save(obj):
        tmp=args.out.with_suffix('.tmp')
        tmp.write_text(json.dumps(obj,ensure_ascii=False,indent=2),encoding='utf8')
        tmp.replace(args.out)
    if not os.getenv('GIGACHAT_CREDENTIALS'): sys.exit('Нет GIGACHAT_CREDENTIALS')
    if args.out.exists() or args.out.suffix!='.json': sys.exit('Нужен новый файл .json')
    args.out.parent.mkdir(parents=True,exist_ok=True)
    try:
        if args.draft:
            save(shorten(json.loads(args.draft.read_text(encoding='utf8')),args.shorten))
        else:
            week(json.loads(args.brief.read_text(encoding='utf8')) if args.brief else LIB['G03']['input'],save)
        print('Черновик готов. Нужна проверка автора.')
    except Exception as e:
        sys.exit('Генерация остановлена. Проверьте конфигурацию, исходные данные и сохранённые этапы. '+type(e).__name__)
