// Run with node tests/surge-checkin.cjs. All network and storage APIs are mocked.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const dir = require('node:path').join(__dirname, '../surge');
const names = 'CalShot GQSH LKXDYF LaiChong NIO Nodeseek_NsCheckin SLY XXCD alittle_sign cmcc_sign hongze laoniangjiu midea mixc_signin pdddk pingme qqmusic t3 teld wetalk wxnwhchd wytc ymxk ncxs weigang mlnb baidi chenguang hlyl'.split(' ');
const read = file => fs.readFileSync(dir + '/' + file, 'utf8');

async function run(name, {arg='mode=task', url='https://example.invalid/', headers, response, store={}, failWrite=false, status=200, body='{}', error=null}={}) {
  const notices=[], logs=[], calls=[], done=[], writes=[];
  function http(req, cb) {
    calls.push(req);
    cb(error, {status}, body);
  }
  const context = {
    $argument: arg, $done: value => done.push(value),
    $persistentStore: {read: k=>store[k] ?? null, write(v,k) {
      writes.push(k);
      if (failWrite) return false;
      store[k]=v;
      return true;
    }},
    $notification: {post: (...a)=>notices.push(a)},
    console: {log: (...a)=>logs.push(a)},
    $httpClient: {post:http, get:http}, setTimeout, clearTimeout
  };
  if (headers) context.$request={url,method:'POST',headers,body:'{}'};
  if (response) context.$response={status:200,headers:{},body};
  vm.runInNewContext(read(name+'.js'),context,{filename:name+'.js', timeout:1500});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(done.length,1,name+' '+arg+' completion');
  assert.ok(!JSON.stringify([logs,notices]).includes('PRIVATE_MARKER'),name+' credential leak');
  return {notices,calls,writes,store,context,done};
}

(async()=>{
  let count=0;
  for (const name of names) {
    const moduleText=read(name+'.sgmodule');
    const rules=moduleText.split('\n').filter(line=>line.includes('type=http-'));
    assert.ok(rules.length && moduleText.includes('type=cron'));
    for (const line of rules) {
      new RegExp(line.split('pattern=')[1].split(', ')[0]);
      assert.ok(line.includes('/'+name+'.js'));
      const r=await run(name,{arg:'mode=capture&capture=0',headers:{Cookie:'PRIVATE_MARKER'},response:line.includes('type=http-response')});
      assert.equal(r.writes.length+r.calls.length+r.notices.length,0,name);
      assert.equal(JSON.stringify(r.done[0]),'{}',name);
      const on=await run(name,{arg:'mode=capture&capture=1&notify=0',headers:{},response:line.includes('type=http-response')});
      assert.equal(JSON.stringify(on.done[0]),'{}',name);
      assert.equal(on.notices.length+on.calls.length,0,name);
      count++;
    }
    for (const mode of ['task','capture']) {
      const r=await run(name,{arg:'mode='+mode+'&notify=0'});
      assert.equal(r.calls.length+r.notices.length,0,name);
      const match=read(name+'.js').match(/function ((?:__surge|surge|cmcc|al)Fetch)\(/);
      if (!match || mode!=='task') continue;
      const fetch=r.context[match[1]];
      const out=await fetch({method:'POST',url:'https://example.invalid/',headers:{'Content-Length':'90',Test:'keep'},body:'',opts:{redirection:false,policy:'direct'}});
      const req=r.calls[0];
      assert.equal(req['auto-redirect'],false);
      assert.equal(req.policy,'DIRECT');
      assert.equal(req.timeout,15);
      assert.equal(req.headers.Test,'keep');
      assert.equal(req.headers['Content-Length'],undefined);
      assert.equal(out.statusCode,200);
      await assert.rejects(fetch({method:'INVALID'}),/不支持/);
      assert.equal(r.calls.length,1);
    }
  }
  const marker='PRIVATE_MARKER_1234567890';
  const shopRule = name => new RegExp(read(name+'.sgmodule').split('\n').find(l=>l.includes('pattern=') && l.includes('h5')).split('pattern=')[1].split(', ')[0]);
  for (const [key,id,app] of [['baidi','19208477','wxa1dd37e8fb080d9a'],['weigang','93047526','wx4aecbcde2d174feb']]) {
    const base='https://h5.youzan.com/page?x=1&';
    const other=key==='baidi'?'weigang':'baidi';
    for(const param of ['kdt_id='+id,'kdtId='+id,'app_id='+app,'appId='+app]){
      assert.ok(shopRule(key).test(base+param+'&y=2'));
      assert.ok(!shopRule(other).test(base+param));
      assert.ok(!shopRule(key).test(base+param+'9'));
    }
    assert.ok(!shopRule(key).test(base+'kdt_id=0'));
  }
  const captureArg='mode=capture&capture=1';
  const cg=await run('chenguang',{arg:captureArg,response:true,
    headers:{Referer:'https://servicewechat.com/wx932ecb7b1a882869/1/'},
    url:'https://www.tianshangding.net/XcxWebService/TsdXcx.asmx/GetOpenid_v2',
    body:JSON.stringify({data:{openid:marker,sessionKey:'do-not-save'}})});
  assert.equal(JSON.parse(cg.store.chenguang_milk_qx_v1).openid,marker);
  assert.ok(!cg.store.chenguang_milk_qx_v1.includes('do-not-save'));
  const bdUrl='https://h5.m.youzan.com/page?kdt_id=19208477';
  assert.ok(shopRule('baidi').test(bdUrl));
  const bd={arg:captureArg,url:bdUrl,headers:{Cookie:'KDTWEAPPSESSIONID='+marker},
    store:{baidi_milk_qx_v1:JSON.stringify({sid:marker,lastCaptureNotifyAt:Date.now()-61000})}};
  assert.equal((await run('baidi',bd)).notices.length,1);
  assert.equal((await run('baidi',bd)).notices.length,0);
  const al=(await run('alittle_sign',{arg:'mode=task&autoProfile=0&autoResign=FALSE&shareTask=0&shareCap=0'})).context.alArgs();
  assert.deepEqual([al.autoProfile,al.autoResign,al.shareTask,al.shareCap],[false,false,false,0]);
  for(const opt of ['', '&freeMakeup=1']) {
    const {context:c}=await run('teld',{arg:'mode=task'+opt});
    const requests=[], messages=[];
    let signed=false;
    c.teldLoad=()=>({telda:'a',teldb:'b',teldaExp:Date.now()/1000+3600});
    c.teldClientId=()=>'test';
    c.teldActivityList=async()=>[];
    c.teldSleep=async()=>{};
    c.teldNotify=(...args)=>messages.push(args.join(' '));
    c.teldCall=async(state,base,sid)=>{
      requests.push(sid);
      switch(sid){
        case 'ProSrv-GetCheckInStatus':return {state:1,data:{ChallengeID:1,FreeMakeUpCount:signed?0:1,CompleteDailyTask:signed?2:0}};
        case 'ProSrv-GetCheckInMakeUpData':return {state:1,data:{MissDaysList:signed?[]:['2026-12-21']}};
        case 'ProSrv-MakeUpCheckIn':signed=true;return {state:1,data:{IsMakeUpSuccess:true}};
        case 'ProSrv-GetCheckInTask':return {state:1,data:{DailyTasks:[{TaskType:5,TaskName:'评论'},{TaskType:6,TaskName:'视频'}]}};
        default:assert.fail(sid);
      }
    };
    await c.teldTask();
    assert.equal(requests.filter(x=>x==='ProSrv-MakeUpCheckIn').length,opt?1:0);
    if(!opt) assert.deepEqual(requests,['ProSrv-GetCheckInStatus','ProSrv-GetCheckInTask']);
    assert.match(messages.join(' '),opt?/今日已签到/:/手动.*视频.*评论/);
  }
  const failedSave=await run('hlyl',{arg:captureArg,failWrite:true,response:true,
    url:'https://msmarket.msx.digitalyili.com/gateway/api/auth/login',
    headers:{'tenant-id':'1559474730809618433'},body:JSON.stringify({data:{accessToken:marker}})});
  assert.match(failedSave.notices.flat().join(' '),/保存失败/);
  const shops=[
    ['hlyl','hlyl_qx_state_v1','https://msmarket.msx.digitalyili.com/gateway/api/test',
      {'access-token':marker,'tenant-id':'1559474730809618433'}, {'tenant-id':'999'}],
    ['baidi','baidi_milk_qx_v1','https://h5.youzan.com/page?kdt_id=19208477',
      {Cookie:'KDTWEAPPSESSIONID='+marker}, {Referer:'https://servicewechat.com/wx4aecbcde2d174feb/1/'}],
    ['chenguang','chenguang_milk_qx_v1','https://vip.tianshangding.net/api/test?vipId='+marker,
      {Referer:'https://servicewechat.com/wx932ecb7b1a882869/1/'}, {Referer:'https://servicewechat.com/wxother/1/'}],
    ['mlnb','mlnb_qx_state_v1','https://webapi.qmai.cn/web/member',
      {'Qm-User-Token':marker,'store-id':'217777'}, {'store-id':'32090'}],
    ['ncxs','ncxs_qx_state_v1','https://pos.meituan.com/api/v1/crm/member',
      {'x-user':marker,tenantid:'11750547'}, {tenantid:'999'}],
    ['weigang','weigang_qx_auth_v1','https://uic.youzan.com/passport/test',
      {'Extra-Data':JSON.stringify({sid:marker,kdt_id:'93047526'})},
      {'Extra-Data':JSON.stringify({sid:marker,kdt_id:'999'})}]
  ];
  for(const [name,key,url,headers,other] of shops) {
    const arg='mode=capture&capture=1';
    const result=await run(name,{arg,url,headers});
    assert.ok(result.store[key]?.includes(marker),name+' own store');
    assert.equal(result.calls.length,0);
    const foreign=await run(name,{arg,url,headers:{...headers,...other},store:result.store});
    assert.equal(foreign.writes.length,0,name+' foreign store');
    const disabled=await run(name,{arg:'mode=capture&capture=0',url,headers});
    assert.equal(disabled.writes.length,0);
    const muted=await run(name,{arg:arg+'&notify=0',url,headers});
    assert.equal(muted.notices.length,0);
    assert.ok(muted.store[key]?.includes(marker));
  }
  const ns='Nodeseek_NsCheckin';
  const arg='mode=capture';
  for (const name of [ns,'SLY','CalShot']) {
    const headers={cOOkie:'session=PRIVATE_MARKER',aUThorization:'Bearer PRIVATE_MARKER'};
    const {store,notices}=await run(name,{arg,headers});
    assert.equal(notices.length,1,name);
    assert.ok(JSON.stringify(store).includes('PRIVATE_MARKER'));
    const incomplete=await run(name,{arg,headers:{Accept:'*/*'},store});
    assert.equal(incomplete.writes.length,0);
    assert.equal((await run(name,{arg,headers,store})).notices.length,0);
    const failed=await run(name,{arg,headers,failWrite:true});
    assert.match(JSON.stringify(failed.notices),/保存失败/);
    const timeout=await run(name,{store,error:'timeout'});
    assert.equal(timeout.calls.length,1);
    assert.match(JSON.stringify(timeout.notices),/timeout/);
    if(name===ns) {
      for (const body of ['<html>login</html>','{"success":false}','{}','{"success":true}']) {
        const task=await run(ns,{store,body});
        assert.equal(task.notices[0][1]==='签到成功',body==='{"success":true}');
      }
    }
    store[Object.keys(store)[0]]='{';
    assert.equal((await run(name,{store})).calls.length,0);
  }
  const key='a'.repeat(32), uid='b'.repeat(32), other='c'.repeat(32);
  const hongze={hongze_accounts:JSON.stringify({[uid+'; '+other]:{}})};
  const cookie=key+'='+uid+'; '+other+'='+uid;
  await run('hongze',{arg,headers:{Cookie:cookie},store:hongze});
  assert.deepEqual(Object.keys(JSON.parse(hongze.hongze_accounts)),[uid]);
  const signed=await run('hongze',{store:hongze,body:'{"code":0}'});
  assert.equal(signed.calls.length,1);
  assert.ok(!JSON.stringify(signed.notices).includes(uid));
  const store={};
  const capture=Cookie=>run('teld',{arg,headers:{Cookie},store});
  assert.equal((await capture('teldb=PRIVATE_MARKER')).notices.length,0);
  assert.equal((await capture('telda=token1')).notices.length,1);
  assert.equal((await capture('telda=token2')).notices.length,0);
  const writeError=await run('teld',{arg,headers:{Cookie:'telda=one; teldb=two'},failWrite:true});
  assert.match(JSON.stringify(writeError.notices),/保存失败/);
  console.log(names.length+' scripts, '+count+' capture rules and regression cases passed');
})().catch(e=>{console.error(e);process.exitCode=1});
