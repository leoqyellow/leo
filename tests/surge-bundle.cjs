const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(__dirname+'/../surge/'+f,'utf8');
const text=read('checkin-all.sgmodule');
const defaults=Object.fromEntries(text.match(/^#!arguments=(.+)$/m)[1].split(',').map(x=>x.split(':')));
const keys=Object.keys(defaults).filter(k=>k.endsWith('获取凭据')).map(k=>k.slice(0,-4));
function render(options={},includeHosts=false){
  const args={...defaults,...options};
  const config=text.replace(/\{\{\{([\p{L}\p{N}_]+)\}\}\}/gu,(_,name)=>{assert.ok(name in args);return args[name]});
  const lines=[];
  for(const line of config.split('\n').filter(s=>s.includes(' = type=') || (includeHosts && s.includes(' hostname = ')))){
    const [,exp,rule]=line.match(/^#!REQUIREMENT "([^"]+)" (.*)$/);
    assert.match(exp,/^(?:[10= ()]|AND|OR)+$/);
    if(exp.split(' OR ').some(term=>term==='1==1')) lines.push(rule);
  }
  return lines;
}
assert.equal(keys.length,29);
assert.equal(Object.keys(defaults).length,68);
assert.ok(Object.keys(defaults).every(k=>/\p{Script=Han}/u.test(k)));
assert.ok(keys.every(k=>defaults[k+'签到']==='1' && defaults[k+'获取凭据']==='0'));
assert.ok(render({'通知开关':0}).every(line=>line.includes('notify=0')));
assert.ok(render({'晨光兑换目标':'鲜奶'}).some(line=>line.includes('target=鲜奶')));
assert.ok(!('capture' in defaults));
assert.equal(defaults['特来电免费补签'],'0');
assert.ok(render({'特来电免费补签':1}).some(x=>x.includes('freeMakeup=1')));
assert.ok(render({'一点点分享积分上限':0}).some(x=>x.includes('shareCap=0')));
assert.ok(render({'奶茶先生活动编号':123}).some(x=>x.includes('campaignId=123')));
const all=render(Object.fromEntries(keys.map(k=>[k+'获取凭据',1]))), cron=render({},true);
assert.ok(cron.every(x=>x.includes('type=cron')));
assert.deepEqual(render({capture:1},true),cron);
assert.equal(cron.length,29);
assert.equal(all.length,82);
assert.equal(new Set(all.map(x=>x.split(' = ')[0])).size,all.length);
for(const line of all){
  const file=line.match(/script-path=https:\/\/raw.githubusercontent.com\/leoqyellow\/leo\/main\/surge\/([\w-]+\.js),/)[1];
  new vm.Script(read(file));
  if(line.includes('pattern=')) new RegExp(line.split('pattern=')[1].split(', ')[0]);
}
const none=Object.fromEntries(keys.map(k=>[k+'签到',0]));
assert.equal(render(none).length,0);
for(const key of keys){
  const one=render({...none,[key+'签到']:1});
  assert.equal(one.filter(x=>x.includes('type=cron')).length,1,key);
  assert.equal(one.length,1,key);
  const only=render({...none,[key+'获取凭据']:1},true);
  assert.equal(only.filter(x=>x.startsWith('hostname = %APPEND%')).length,1);
  const http=only.filter(x=>x.includes('type=http'));
  assert.ok(http.length>0 && http.length===only.length-1,key);
  const file=one[0].match(/script-path=([^,]+)/)[1];
  for (const line of http) {
    assert.ok(line.includes('capture=1'));
    if (['茉莉奶白','老娘舅中式快餐'].includes(key)) {
      const id=key==='茉莉奶白'?'mlnb':'laoniangjiu';
      assert.ok(line.includes('checkin-qmai.js'));
      assert.ok(line.includes(id+'=1'));
      assert.ok(line.includes((id==='mlnb'?'laoniangjiu':'mlnb')+'=0'));
    } else assert.ok(line.includes(file),key);
  }
  assert.deepEqual(render({...none,[key+'签到']:1,[key+'获取凭据']:1}),one.concat(http));

}
const headers={'Qm-User-Token':'test-123456789012345678901'};
for(const [name,id,key] of [['mlnb','217777','mlnb_qx_state_v1'],['laoniangjiu','32090','laoniangjiu_surge_auth_v1']]){
  for(const response of [false,true]) for(const mode of ['on','off','conflict','unknown']){
    const writes=[],done=[];
    const ctx={$request:{url:'https://webapi.qmai.cn/web/user',headers:{...headers,'store-id':mode==='unknown'?'':id}},
      $argument:'capture=1&notify=0&'+name+'='+(mode==='off'?0:1),
      $persistentStore:{read:()=>null,write:(v,k)=>writes.push(k)},$done:v=>done.push(v)};
    if(mode==='conflict')ctx.$request.headers.Referer='https://servicewechat.com/wxother/1/';
    if(response)ctx.$response={body:JSON.stringify({data:{token:headers['Qm-User-Token']}})};
    vm.runInNewContext(read('checkin-qmai.js'),ctx);
    assert.deepEqual(writes,mode==='on'?[key]:[]);
    assert.equal(JSON.stringify(done),'[{}]');
  }
}
console.log('Bundle OK: 29 schedules, 53 capture rules, 58 independent toggles, shared Qmai routing');
