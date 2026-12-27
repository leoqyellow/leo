"""Generate the Surge subscription from the check-in modules in the test manifest."""
from pathlib import Path
import re
root = Path(__file__).resolve().parents[1]
folder = root / 'surge'
names = re.search(r"const names = '([^']+)'", (root / 'tests/surge-checkin.cjs').read_text())[1].split()
aliases = {'Nodeseek_NsCheckin':'nodeseek','alittle_sign':'alittle','cmcc_sign':'cmcc','mixc_signin':'mixc','pdddk':'pdd','LKXDYF':'lbx','wxnwhchd':'wxn'}
raw = 'https://raw.githubusercontent.com/leoqyellow/leo/main/surge/'
args = {'notify':'1','capture':'1','target':'自动'}
hosts, tasks, rules, labels = {}, [], [], []
for name in sorted(names,key=str.lower):
    key = aliases.get(name,name.lower())
    assert key not in args
    args[key]='1'
    src=(folder / (name+'.sgmodule')).read_text()
    title=re.search(r'#!name=(.+)',src)[1]
    labels.append(key+' '+title.split('签到')[0].strip())
    defaults=dict(x.split(':',1) for x in re.search(r'#!arguments=(.+)',src)[1].split(','))
    for host in re.search(r'hostname = %APPEND% (.+)',src)[1].split(','):
        hosts[host.strip()]=None
    for line in src.splitlines():
        if ' = type=' not in line: continue
        assert raw+name+'.js' in line
        task='type=cron' in line
        if not task and key in ('mlnb','laoniangjiu'): continue
        for field,value in defaults.items():
            if field not in ('notify','capture','target'):
                line=line.replace('{{{'+field+'}}}',value)
        condition='{{{'+key+'}}}==1'
        if not task: condition+=' AND {{{capture}}}==1'
        (tasks if task else rules).append('#!REQUIREMENT "'+condition+'" '+line)
shared='#!REQUIREMENT "({{{mlnb}}}==1 OR {{{laoniangjiu}}}==1) AND {{{capture}}}==1" '
prefix=r'^https?:\/\/(?:webapi|qmwebapi)\.qmai\.cn\/web\/'
suffix=', timeout=10, script-path='+raw+'checkin-qmai.js, argument=mode=capture&notify={{{notify}}}&capture={{{capture}}}&mlnb={{{mlnb}}}&laoniangjiu={{{laoniangjiu}}}'
rules += [
    shared+'茉莉奶白与老娘舅 登录请求 = type=http-request, pattern='+prefix+'.*'+suffix,
    shared+'茉莉奶白与老娘舅 登录响应 = type=http-response, pattern='+prefix+r'account-center\/oauth\/(?:mini-app-login|bind-mobile), requires-body=true, max-size=1048576'+suffix
]
assert len(tasks)==len(names)
lines=[
    f'#!name=每日签到合集 · {len(names)} 项',
    '#!desc=一次安装全部签到任务。请关闭重复的独立模块，按需保留应用。先开启 MitM 并信任证书，再进入对应签到页保存登录凭据。关闭应用开关不会移除合集的 MitM 域名。',
    '#!author=ZenmoFeiShi / leoqyellow',
    '#!homepage=https://github.com/leoqyellow/leo/tree/main/surge',
    '#!requirement=CORE_VERSION>=22',
    '#!arguments='+','.join(k+':'+v for k,v in args.items()),
    '#!arguments-desc=1 开启，0 关闭。notify 控制通知，capture 控制凭据获取，target 指定晨光兑换目标。其他参数分别控制各应用的签到和凭据获取。'+ '、'.join(labels),
    '', '[Script]', '# 定时签到', *tasks, '', '# 凭据获取', *rules,
    '', '[MITM]', 'hostname = %APPEND% '+', '.join(sorted(hosts)), ''
]
text='\n'.join(lines)
assert set(re.findall(r'\{\{\{(\w+)\}\}\}',text))==args.keys()
(folder/'checkin-all.sgmodule').write_text(text)
print(len(tasks),len(rules),len(hosts))
