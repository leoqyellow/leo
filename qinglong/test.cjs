// Offline smoke tests. Use only placeholder credentials from the guide.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const {client,storage}=require('./ql_runtime.js');
const {execFileSync}=require('node:child_process');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'checkin-test-'));
const log=console.log;
const realTimer=global.setTimeout;
const results=[];
console.log=(...args)=>results.push(args.join(' '));
process.env.QL_CHECKIN_DIR=tmp;
process.env.QL_CHECKIN_NOTIFY='0';
global.setTimeout=(fn,ms,...args)=>realTimer(fn,ms>=60000?ms:1,...args);

async function test(){
  const guide=fs.readFileSync(path.join(__dirname,'README.md'),'utf8');
  const entries=Array.from(guide.matchAll(/### [^\n]+ · `(QL_\w+)`\n\n```json\n([^\n]+)/g));
  assert.equal(entries.length,23);
  let count=0;
  for(const [,file] of guide.matchAll(/\]\(\.\/(\w+\.js)\)/g)){
    const folder=fs.mkdtempSync(path.join(tmp,'standalone-'));
    const script=path.join(folder,file);
    fs.copyFileSync(path.join(__dirname,file),script);
    const {config,task,run}=require(script);
    const output=execFileSync(process.execPath,[script],{cwd:folder,env:{QL_CHECKIN_NOTIFY:'0'},encoding:'utf8',timeout:5000});
    assert.ok(output.includes('未配置 '+config.env),file);
    assert.equal(run.toString(),require('./ql_runtime.js').run.toString(),file);
    const example=entries.find(e=>e[1]===config.env);
    assert.ok(example,file);
    const source=fs.readFileSync(path.join(__dirname,file),'utf8');
    const header=source.split('*/',1)[0];
    assert.ok(header.includes('青龙环境变量  '+config.env),file);
    const inline=header.match(/变量值示例[^\n]*\n([^\n]+)/);
    assert.ok(inline,file);
    assert.deepEqual(JSON.parse(inline[1]),JSON.parse(example[2]),file);
    const input=JSON.parse(inline[1].replaceAll('示例编号','12345678').replaceAll('示例令牌','mock12345678901234567890').replaceAll('示例','mock12345678901234567890'));
    if(file==='teld.js'){
      input.telda='x.'+Buffer.from(JSON.stringify({exp:4102444800,client_id:'mock'})).toString('base64url')+'.x';
    }
    let calls=0;
    global.fetch=async()=>{calls++;return new Response('{"message":"mock"}',{status:401});};
    delete process.env[config.env];
    await run(config,task);
    assert.equal(calls,0);
    process.env[config.env]=JSON.stringify(input);
    await run(config,task);
    assert.ok(calls>0,file+' did not reach HTTP');
    assert.ok(!fs.existsSync(path.join(tmp,config.env+'.lock')));
    assert.doesNotMatch(results.at(-1),/每日任务已完成|签到成功 🎉|签到成功 ·/);
    count++;
  }
  assert.equal(count,23);
  assert.doesNotMatch(results.join('\n'),/mock12345678901234567890/);
  const cfg={env:'QL_TEST',keys:['key']};
  const load=value=>storage(cfg,{token:value},value,tmp);
  load('one').write('renewed','key');
  assert.equal(load('one').read('key'),'renewed');
  assert.equal(JSON.parse(load('two').read('key')).token,'two');
  assert.equal(fs.statSync(path.join(tmp,'QL_TEST.json')).mode&0o777,0o600);
  const http=client(new AbortController().signal);
  const get=req=>new Promise(resolve=>http.get({url:'https://example.invalid/',...req},(...a)=>resolve(a)));
  global.fetch=async()=>new Response('',{status:302,headers:{location:'https://other.invalid/'}});
  assert.match((await get({}))[0],/跨站/);
  assert.equal((await get({'auto-redirect':false}))[1].status,302);
  global.fetch=async()=>new Response('{"success":true,"message":"OK"}',{headers:[['set-cookie','a=1'],['set-cookie','b=2']]});
  assert.match((await get({}))[1].headers['set-cookie'],/a=1.*b=2/);
  const ns=require('./Nodeseek_NsCheckin.js');
  await ns.run(ns.config,ns.task);
  assert.match(results.at(-1),/签到成功/);
  log('23 tasks passed offline checks, including storage, redirects and notifications.');
}
test().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>fs.rmSync(tmp,{recursive:true,force:true}));
