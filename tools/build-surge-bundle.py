"""Generate the Surge subscription from the check-in modules in the test manifest."""
from pathlib import Path
import re
root = Path(__file__).resolve().parents[1]
folder = root / 'surge'
names = re.search(r"const names = '([^']+)'", (root / 'tests/surge-checkin.cjs').read_text())[1].split()
aliases = {'Nodeseek_NsCheckin':'nodeseek','alittle_sign':'alittle','cmcc_sign':'cmcc','mixc_signin':'mixc','pdddk':'pdd','LKXDYF':'lbx','wxnwhchd':'wxn'}
raw = 'https://raw.githubusercontent.com/leoqyellow/leo/main/surge/'
args = {'notify':'1','target':'自动'}
# Only localize module parameters. The JS scripts still use the original argument keys.
labels = {'notify':'通知开关','target':'晨光兑换目标'}
brands = {'calshot':'CalShot','nodeseek':'NodeSeek论坛','pdd':'拼多多','wxn':'皖小能与芜湖充换电'}
extra_params = {
    'freeMakeup': '特来电免费补签',
    'autoProfile': '一点点自动补全资料',
    'autoResign': '一点点自动补签',
    'shareTask': '一点点分享任务',
    'shareCap': '一点点分享积分上限',
    'force': '奶茶先生强制刷新',
    'policy': '奶茶先生策略',
    'campaignId': '奶茶先生活动编号',
}
hosts, tasks, rules = {}, [], []
for name in sorted(names,key=str.lower):
    key = aliases.get(name,name.lower())
    assert key not in args
    args[key]='1'
    args[key+'_ck']='0'
    src=(folder / (name+'.sgmodule')).read_text()
    title=re.search(r'#!name=(.+)',src)[1]
    brand = brands.get(key,title.split('签到')[0].strip())
    labels[key] = brand+'签到'
    labels[key+'_ck'] = brand+'获取凭据'
    defaults=dict(x.split(':',1) for x in re.search(r'#!arguments=(.+)',src)[1].split(','))
    for host in re.search(r'hostname = %APPEND% (.+)',src)[1].split(','):
        hosts[host.strip()]=None
    for line in src.splitlines():
        if ' = type=' not in line: continue
        assert raw+name+'.js' in line
        task='type=cron' in line
        if not task and key in ('mlnb','laoniangjiu'): continue
        for field,value in defaults.items():
            if field in extra_params:
                args[field] = value
                labels[field] = extra_params[field]
            elif field not in ('notify','capture','target'):
                line=line.replace('{{{'+field+'}}}',value)
        switch = key if task else key+'_ck'
        if not task:
            line=line.replace('{{{capture}}}', '{{{'+switch+'}}}')
        condition='{{{'+switch+'}}}==1'
        (tasks if task else rules).append('#!REQUIREMENT "'+condition+'" '+line)
shared='#!REQUIREMENT "{{{mlnb_ck}}}==1 OR {{{laoniangjiu_ck}}}==1" '
prefix=r'^https?:\/\/(?:webapi|qmwebapi)\.qmai\.cn\/web\/'
suffix=', timeout=10, script-path='+raw+'checkin-qmai.js, argument=mode=capture&notify={{{notify}}}&capture=1&mlnb={{{mlnb_ck}}}&laoniangjiu={{{laoniangjiu_ck}}}'
rules += [
    shared+'茉莉奶白与老娘舅 登录请求 = type=http-request, pattern='+prefix+'.*'+suffix,
    shared+'茉莉奶白与老娘舅 登录响应 = type=http-response, pattern='+prefix+r'account-center\/oauth\/(?:mini-app-login|bind-mobile), requires-body=true, max-size=1048576'+suffix
]
assert len(tasks)==len(names)
# Surge's hostname setting is a single list. Omit it entirely during normal sign-in.
any_capture=' OR '.join('{{{'+k+'}}}==1' for k in args if k.endswith('_ck'))
lines=[
    f'#!name=每日签到合集 · {len(names)} 项',
    '#!desc=默认开启签到，关闭全部凭据获取。首次使用时开启对应应用的「获取凭据」及解密功能，进入签到页。保存成功后将「获取凭据」设回 0。',
    '#!author=ZenmoFeiShi / leoqyellow',
    '#!homepage=https://github.com/leoqyellow/leo/tree/main/surge',
    '#!requirement=CORE_VERSION>=22',
    '#!arguments='+','.join(labels[k]+':'+v for k,v in args.items()),
    '#!arguments-desc=1 开启，0 关闭。每个应用的签到和获取凭据可分别设置。日常使用示例：特来电签到设为 1，特来电获取凭据设为 0。晨光兑换目标可填商品关键词，默认自动选择。特来电免费补签默认关闭，视频和评论需手动完成。',
    '', '[Script]', '# 定时签到', *tasks, '', '# 凭据获取', *rules,
    '', '[MITM]', '#!REQUIREMENT "'+any_capture+'" hostname = %APPEND% '+', '.join(sorted(hosts)), ''
]
text='\n'.join(lines)
assert set(re.findall(r'\{\{\{(\w+)\}\}\}',text))==args.keys()
assert len(set(labels.values())) == len(args)
text=re.sub(r'\{\{\{(\w+)\}\}\}',lambda m:'{{{'+labels[m[1]]+'}}}',text)
(folder/'checkin-all.sgmodule').write_text(text)
print(len(tasks),len(rules),len(hosts))
