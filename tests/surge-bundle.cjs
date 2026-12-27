const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(__dirname+'/../surge/'+f,'utf8');
const text=read('checkin-all.sgmodule');
const defaults=Object.fromEntries(text.match(/^#!arguments=(.+)$/m)[1].split(',').map(x=>x.split(':')));
const keys=Object.keys(defaults).slice(3);
function render(options={}){
  const args={...defaults,...options};
  const config=text.replace(/\{\{\{(\w+)\}\}\}/g,(_,name)=>{assert.ok(name in args);return args[name]});
  const lines=[];
  for(const line of config.split('\n').filter(s=>s.includes(' = type='))){
    const [,exp,rule]=line.match(/^#!REQUIREMENT "([^"]+)" (.*)$/);
    assert.match(exp,/^(?:[10= ()]|AND|OR)+$/);
    if(vm.runInNewContext(exp.replaceAll('AND','&&').replaceAll('OR','||'))) lines.push(rule);
  }
  return lines;
}
const all=render(), cron=render({capture:0});
assert.equal(cron.length,28);
assert.equal(all.length,79);
assert.equal(new Set(all.map(x=>x.split(' = ')[0])).size,all.length);
for(const line of all){
  const file=line.match(/script-path=https:\/\/raw.githubusercontent.com\/leoqyellow\/leo\/main\/surge\/([\w-]+\.js),/)[1];
  new vm.Script(read(file));
  if(line.includes('pattern=')) new RegExp(line.split('pattern=')[1].split(', ')[0]);
}
const none=Object.fromEntries(keys.map(k=>[k,0]));
assert.equal(render(none).length,0);
for(const key of keys){
  const one=render({...none,[key]:1});
  assert.equal(one.filter(x=>x.includes('type=cron')).length,1,key);
  assert.ok(one.some(x=>x.includes('type=http')),key);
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
console.log('Bundle OK: 28 schedules, 51 capture rules, 28 toggles, shared Qmai routing');
