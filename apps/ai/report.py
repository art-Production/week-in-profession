"""Build a local report from synthetic test runs only."""
from html import escape
from pathlib import Path
from statistics import median
import json
from runtime import LIB
import os
os.chdir(Path(__file__).parent)
entries=[json.loads(line) for line in Path('results.local').read_text(encoding='utf8').splitlines()]
def series(start,size):
    pos=next((i for i in reversed(range(len(entries))) if entries[i]['label']==start and i+size<=len(entries)),None)
    return entries[pos:pos+size] if pos is not None else []
web=series('chat0',20)
library=next((entries[i:i+47] for i in reversed(range(len(entries))) if [r['label'] for r in entries[i:i+47]]==list(LIB)),[])
week=series('week-G03-',8)
sections=[('Приложение',web),('Библиотека',library),('Черновик экономиста',week)]
html="""<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Неделя в профессии · Проверка GigaChat</title>
<style>body{background:#f5f2fb;color:#291849;margin:4vw auto;max-width:970px;padding:0 16px;font:17px/1.5 Geologica,system-ui}header,details{padding:18px 24px;border-radius:20px;background:white;margin:10px 0}header{background:#35205f;color:white}header b{color:#cef246}summary{cursor:pointer}small{display:block;color:#656177}pre{white-space:pre-wrap;overflow-wrap:anywhere;font-size:15px}i{color:#306149;font-style:normal}.bad i{color:#a02b30}h1,h2{font-family:Comfortaa,system-ui}h1{font-size:clamp(24px,4vw,36px)}h2{margin-top:36px}a{color:#523398}</style>
<header><b>НЕДЕЛЯ В ПРОФЕССИИ  /  GIGACHAT-2-MAX</b><h1>Проверка ответов модели</h1>
Один поток · Учебные данные · 15 декабря 2026</header>
<p>«Принят» означает, что адаптер пропустил ответ. Это проверка формата, источников и части ограничений. Точность выводов и педагогическое качество требуют отдельной оценки. Раскрой строку, чтобы увидеть исходный ответ, включая отклонённые варианты.</p>
<p>В приложении использованы 20 синтетических контекстов из серверной функции context. Это отдельные вызовы модели, без браузера. Для библиотеки использованы входные примеры 47 шаблонов. Авторская проверка связывает план, шесть сцен и изменение одной реплики. Ранние отладочные запросы исключены.</p>"""
html+='<p><b>Что проверить вручную.</b> В полном прогоне наставник иногда давал ответ вместо подсказки, а в разборе карточки упомянул поддержку клиентов. Для M01 и M04 после прогона добавлены ограничения. В черновике экономиста сумма заказа повторяется в нескольких заданиях. Первая правка G15 для второй полной недели поменяла порядок чисел и была отклонена при применении. Предложение ниже показано для разбора.</p>'
retry=[dict(x) for x in entries if x['label'].startswith('retry-')]
for x in retry:
    if x['label']=='retry-G15' and x.get('raw') and '360 коробок вместо 600' in x['raw']:x['error']='Изменён порядок чисел при применении правки'
if retry:sections.append(('Точечная перепроверка',retry))
html+='<p>После доработок через /api/ai/ask успешно прошли 10 из 10 обращений. Проверены M01–M05, R03, R05, R07, R10, R09. Ответы гостевого API в журнал не записывались. При отдельном повторе M01 на вопрос о 473 мл валидатор отклонил слишком прямую подсказку. В этом случае ученик видит локальную подсказку.</p>'
for name,rows in sections:
    if not rows:continue
    tokens=sum(x.get('tokens') or 0 for x in rows)
    accepted=sum(not x['error'] for x in rows)
    m=median(x['seconds'] for x in rows)
    print(name,accepted,len(rows),tokens,m)
    html+=f'<h2>{name} · {accepted} из {len(rows)}</h2><p>Медиана {m:.2f} с · Токены по данным API {tokens:,}</p>'
    for x in rows:
        err=escape(x['error'] or '')
        title=escape(LIB[x['key']]['title'])
        raw=x.get('raw') or ''
        try:raw=json.dumps(json.loads(raw),ensure_ascii=False,indent=2)
        except ValueError:pass
        state='Отклонён · '+err if err else 'Принят'
        label=escape(x['label'])
        html+=f"""<details class="{'bad' if err else ''}"><summary><b>{label} · {title}</b><small><i>{state}</i> · {x['seconds']} с · {x.get('tokens') or '—'} токенов</small></summary><pre>{escape(raw)}</pre></details>"""
Path('drafts').mkdir(exist_ok=True)
Path('drafts/live-report.html').write_text(html+'</html>',encoding='utf8')