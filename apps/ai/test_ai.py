import os,json,time,copy
import runtime,provider,author
from runtime import LIB
assert runtime.tests()['templates']==47
os.environ['GIGACHAT_CREDENTIALS']='test-only'
calls=[]
def fake(url,data,headers,deadline):
    calls.append(url)
    if 'oauth' in url:
        assert headers['Authorization']=='Basic test-only'
        return {'access_token':'temporary','expires_at':(time.time()+1800)*1000}
    assert headers['Authorization']=='Bearer temporary'
    body=json.loads(data)
    assert body['response_format']['strict']
    return {'choices':[{'finish_reason':reason,'message':{'content':raw}}]}
provider.post=fake
reason='stop'
raw=json.dumps(LIB['M01']['expected'])
def ask():return provider.call('M01',LIB['M01']['input'],time.time()+10)
assert ask()['value']['mode']=='question'
reason='length'
assert ask()['error']=='invalid'
reason='stop'
raw='{}'
assert ask()['error']=='invalid'
assert len(calls)==4
def fixture(k,c):
    v=copy.deepcopy(LIB[k]['expected'])
    if k=='G15':v['field']=c['allowedField'];v['value']='Что изменят 360 коробок?'
    return v
d=author.week(LIB['G03']['input'],lambda d:None,fixture)
assert len(d['scenes'])==6 and d['status']=='draft'
new=author.shorten(d,5,fixture)
assert new['scenes'][4]!=d['scenes'][4] and new['scenes'][:4]==d['scenes'][:4]
