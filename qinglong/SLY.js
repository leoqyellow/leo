/*
随乐游 签到 · 青龙版
cron: 1 0 * * *
new Env('随乐游 签到');

青龙环境变量  QL_SLY
取值位置  随乐游公众号的个人中心，查看 /api/user/profile 请求。
必填内容  Cookie 填请求头 Cookie 的完整值。同一次会话有 Yoo-Uuid 和 x-csrf-token 时一并填写。
补充说明  User-Agent 可按同名请求头补充。JSON 内保留 Yoo-Uuid 的大小写和横线。

变量值示例（只粘贴下一行 JSON，替换示例值，不加外层引号）
{"Cookie":"示例","Yoo-Uuid":"示例","x-csrf-token":"示例"}

已有 Surge 数据可用 suileyoo_signin_headers。直接填该键保存的 JSON 对象，不要再套一层键名。
仅使用本人凭据。青龙不会自动同步手机数据，请在面板填写，勿将真实值写入脚本。
使用 Node.js 22 或更高版本。只需上传本文件，运行组件已内置。

原作 TG@ZenMoFiShi（Surge 适配：leoqyellow）
https://github.com/ZenmoFeiShi/Qx
*/
const config = {"title": "随乐游 签到", "env": "QL_SLY", "keys": ["suileyoo_signin_headers"], "timeout": 60};

function task({$argument, $persistentStore, $httpClient, $notification, $done, console}, module, exports) {
// Surge 平台层：参数 / 通知 / HTTP（对应原版 QX 平台 API）
function __surgeArg() { return typeof $argument !== "undefined" ? String($argument || "") : ""; }
function __surgeNotify(title, subtitle, body) {
    if (/(?:^|&)notify=0(?:&|$)/.test(__surgeArg())) return;
    $notification.post(title || "", subtitle || "", body || "");
}
function __surgeCaptureEnabled() { return !/(?:^|&)capture=0(?:&|$)/.test(__surgeArg()); }
function __surgeMode(hasCaptureContext) {
    const arg = __surgeArg();
    if (/(?:^|&)mode=capture(?:&|$)/.test(arg)) return "capture";
    if (/(?:^|&)mode=task(?:&|$)/.test(arg)) return "task";
    return hasCaptureContext ? "capture" : "task";
}
function __surgeFetch(request) {
    return new Promise(function (resolve, reject) {
        const method = String(request.method || "GET").toLowerCase();
        const opts = request.opts || {};
        const req = { url: request.url, headers: {}, timeout: Number(request.timeout) || 15 };
        // Surge 根据实际请求重新计算长度，避免重放过期的传输头。
        for (const key of Object.keys(request.headers || {})) {
            if (!/^(content-length|transfer-encoding|connection)$/i.test(key)) {
                req.headers[key] = request.headers[key];
            }
        }
        if (request.body != null) req.body = request.body;
        if (typeof opts.redirection === "boolean") req["auto-redirect"] = opts.redirection;
        const policy = request.policy || opts.policy;
        if (policy) req.policy = /^(direct|reject)$/i.test(policy) ? policy.toUpperCase() : policy;

        function fail(reason) {
            const error = new Error(String((reason && reason.message) || reason));
            error.error = error.message;
            reject(error);
        }
        if (!/^(get|post|put|delete|head|patch|options)$/.test(method) || typeof $httpClient[method] !== "function") {
            return fail("不支持的请求方法：" + method);
        }
        try {
            $httpClient[method](req, function (error, response, data) {
                if (error) return fail(error);
                const status = Number(response && (response.status || response.statusCode));
                if (!status) return fail("未收到 HTTP 状态码");
                resolve({ status, statusCode: status, headers: response.headers || {}, body: data || "" });
            });
        } catch (error) {
            fail(error);
        }
    });
}

const ckKey = "suileyoo_signin_headers";

function slyHeader(headers, name) {
  const keys = Object.keys(headers || {});
  for (let i = 0; i < keys.length; i++) {
    if (keys[i].toLowerCase() === name.toLowerCase()) return String(headers[keys[i]] || "");
  }
  return "";
}

function slyCapture() {
  const headers = (typeof $request !== "undefined" && $request && $request.headers) || {};
  // 每次获取到 CK 都通知，60 秒内只弹一次，避免刷屏
  let lastNotifyAt = 0;
  try { lastNotifyAt = Number(JSON.parse($persistentStore.read(ckKey) || "{}").ckNotifyAt) || 0; } catch (e) {}
  const now = Date.now();
  const shouldNotify = now - lastNotifyAt >= 60000;
  const ckObj = {
    "User-Agent": slyHeader(headers, "User-Agent"),
    "Cookie": slyHeader(headers, "Cookie"),
    "Yoo-Uuid": slyHeader(headers, "Yoo-Uuid"),
    "x-csrf-token": slyHeader(headers, "x-csrf-token"),
    "ckNotifyAt": shouldNotify ? now : lastNotifyAt
  };
  if (!ckObj.Cookie.trim()) return;
  if ($persistentStore.write(JSON.stringify(ckObj), ckKey) === false) {
    __surgeNotify("随乐游", "凭据保存失败", "请检查 青龙数据目录");
    return;
  }
  console.log("【随乐游】请求头获取成功，已保存");
  if (shouldNotify) __surgeNotify("随乐游 签到", "登录凭据已保存", "之后将每天自动签到");
}

function slyTask() {
  const headersRaw = $persistentStore.read(ckKey);
  if (!headersRaw) {
    __surgeNotify("随乐游 签到", "尚未获取登录凭据", "请进入随乐游公众号的个人中心");
    console.log("【随乐游】未获取到请求头，无法执行签到");
    $done();
    return;
  }
  let ckObj;
  try { ckObj = JSON.parse(headersRaw); } catch (_) { ckObj = null; }
  if (!ckObj || !ckObj.Cookie) {
    __surgeNotify("随乐游", "凭据不可用", "请重新打开应用获取凭据");
    $done();
    return;
  }
  const url = "https://m.suileyoo.com/api/v3/activity/signin/latest";
  const request = {
    url: url,
    method: "POST",
    headers: {
      "User-Agent": ckObj["User-Agent"],
      "Cookie": ckObj["Cookie"],
      "Yoo-Uuid": ckObj["Yoo-Uuid"],
      "x-csrf-token": ckObj["x-csrf-token"]
    }
  };
  __surgeFetch(request).then(res => {

    try {
      const data = JSON.parse(res.body);
      if (res.statusCode >= 200 && res.statusCode < 300 && data.code === 0) {
        const rewardTime = data.data?.reward_play_time || "未知";
        __surgeNotify("随乐游 签到成功", "", `赠送游戏时间：${rewardTime}分钟`);
      } else if (data.code === 10001) {
        __surgeNotify("随乐游 签到提示", "", data.message || "无返回信息");
      } else {
        __surgeNotify("随乐游", "签到失败", data.message || "HTTP " + res.statusCode);
      }
    } catch (e) {
      __surgeNotify("随乐游", "响应异常", "请检查登录状态或网络");
    }
    $done();
  }, err => {
    __surgeNotify("随乐游", "请求失败", err.message);
    $done();
  });
}

const __slyHasRequest = typeof $request !== "undefined" && !!$request;
if (__surgeMode(__slyHasRequest) === "capture" && __slyHasRequest) {
  if (__surgeCaptureEnabled()) slyCapture();
  $done({});
} else {
  slyTask();
}

}

// BEGIN embedded runtime (generated by build.cjs)
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {createHash,randomUUID} = require('node:crypto');

function storage(config, input, raw, dir) {
  fs.mkdirSync(dir,{recursive:true,mode:0o700});
  const file = path.join(dir,config.env+'.json');
  const signature = createHash('sha256').update(raw).digest('hex');
  let values = Object.create(null);
  if (fs.existsSync(file)) {
    const previous = JSON.parse(fs.readFileSync(file,'utf8'));
    if (previous.signature === signature) values = Object.assign(values,previous.values);
  }
  if (!Object.keys(values).length) {
    const fields = config.keys;
    if (fields.length===1) values[fields[0]]=JSON.stringify(input);
    else for (const key of fields) {
      if (input[key]!=null) values[key]=typeof input[key]==='string'?input[key]:JSON.stringify(input[key]);
    }
  }
  return {
    read(key) { return values[key] ?? null; },
    write(value,key) {
      if (value==null) delete values[key]; else values[key]=String(value);
      const temp=file+'.'+randomUUID();
      try {
        fs.writeFileSync(temp,JSON.stringify({signature,values}),{flag:'wx',mode:0o600});
        fs.renameSync(temp,file);
        return true;
      } catch {
        fs.rmSync(temp,{force:true});
        process.exitCode=1;
        console.error('无法保存任务状态，请检查数据目录权限');
        return false;
      }
    }
  };
}

function client(signal) {
  async function request(method, req) {
    if (req.policy && !/^direct$/i.test(req.policy)) throw Error('不支持此网络策略');
    const headers=new Headers();
    for (const [k,v] of Object.entries(req.headers||{})) {
      if (v!=null && !/^(?:host|content-length|connection|accept-encoding|transfer-encoding|:.*)$/i.test(k)) headers.set(k,String(v));
    }
    const timeout=AbortSignal.timeout(Math.ceil((req.timeout||15)*1000));
    const init={method,headers,signal:AbortSignal.any([signal,timeout]),redirect:'manual'};
    if (!['GET','HEAD'].includes(method) && req.body!=null) init.body=req.body;
    let url=new URL(req.url);
    for (let hops=0;hops<=5;hops++) {
      if (url.protocol!=='https:') throw Error('仅支持 HTTPS');
      const r=await fetch(url,init);
      const location=r.headers.get('location');
      if (req['auto-redirect']!==false && location && [301,302,303,307,308].includes(r.status)) {
        const next=new URL(location,url);
        await r.body?.cancel();
        if (next.origin!==url.origin) throw Error('已阻止跨站重定向');
        if (r.status===303 || (init.method==='POST' && r.status!==307 && r.status!==308)) {
          init.method='GET';
          delete init.body;
          headers.delete('content-type');
        }
        url=next;
        continue;
      }
      const out=Object.fromEntries(r.headers);
      const cookies=r.headers.getSetCookie();
      if (cookies.length) out['set-cookie']=cookies.join(', ');
      return [{status:r.status,statusCode:r.status,headers:out},await r.text()];
    }
    throw Error('重定向次数过多');
  }
  return Object.fromEntries(['get','post','put','delete','head','patch','options'].map(name=>[name,(req,cb)=>{
    request(name.toUpperCase(),req).then(([res,data])=>cb(null,res,data),e=>{
      const msg=['仅支持 HTTPS','已阻止跨站重定向','重定向次数过多','不支持此网络策略'].includes(e.message)
        ? e.message : /timeout|abort/i.test(e.name)?'请求超时':'网络请求失败';
      cb(msg,null,'');
    });
  }]));
}

function sanitize(text) {
  return String(text).replace(/https?:\/\/\S+/gi,'[链接]')
    .replace(/(?:cookie|authorization|token|authst|openid|telda|teldb|password)\s*["']?\s*[:=].*/gi,'[凭据已隐藏]')
    .replace(/[\w.+-]+@[\w.-]+/g,'[邮箱]').replace(/\d{11,}|[\w+/=-]{24,}/g,'***').slice(0,1800);
}

async function push(title,body) {
  if (process.env.QL_CHECKIN_NOTIFY==='0') return;
  const locations=[__dirname,path.dirname(__dirname),process.cwd(),'/ql/data/scripts','/ql/scripts'];
  for (const root of locations) {
    const file=path.join(root,'sendNotify.js');
    if (!fs.existsSync(file)) continue;
    const {sendNotify}=require(file);
    await sendNotify(title,body);
    return;
  }
}

async function run(config, task) {
  const raw=process.env[config.env]?.trim();
  if (!raw) { console.log(config.title+' · 未配置 '+config.env+'，跳过'); return; }
  let input;
  try {
    input=JSON.parse(raw);
    if (!input || typeof input!=='object' || Array.isArray(input) || !Object.keys(input).length) throw Error();
    if (config.keys.length>1 && !config.keys.some(k=>input[k])) throw Error();
    if (config.env==='QL_NIO' && typeof input.nio_authorization!=='string') throw Error();
    if (config.keys.length===1 && Object.hasOwn(input,config.keys[0])) throw Error();
    if (raw.includes('"示例"') || raw.includes('Bearer 示例') || raw.includes('session=示例')) throw Error();
  } catch {
    console.error(config.env+' 格式错误，请参考 qinglong/README.md');
    process.exitCode=1;
    return;
  }
  if (Number(process.versions.node.split(".")[0])<22) { console.error("请使用 Node.js 22 或更高版本"); process.exitCode=1; return; }
  const dir=process.env.QL_CHECKIN_DIR||path.join(fs.existsSync("/ql/data")?"/ql/data":os.homedir(),'.ql-checkin');
  fs.mkdirSync(dir,{recursive:true,mode:0o700});
  const lock=path.join(dir,config.env+'.lock');
  if (fs.existsSync(lock) && Date.now()-fs.statSync(lock).mtimeMs>1800000) fs.unlinkSync(lock);
  try { fs.writeFileSync(lock,String(process.pid),{flag:'wx',mode:0o600}); }
  catch(e) {
    if (e.code!=='EEXIST') throw e;
    console.log(config.title+' · 上次任务尚未结束，跳过');
    return;
  }
  const controller=new AbortController();
  let timer;
  const messages=[];
  const sensitive=/登录.*(?:失效|过期)|未获取登录|缺少登录|凭据不可用|登录态校验失败|访问受限/;
  try {
    const store=storage(config,input,raw,dir);
    const http=client(controller.signal);
    await new Promise((resolve,reject)=>{
      timer=setTimeout(()=>reject(Error('timeout')),config.timeout*1000);
      task({
        $argument:'mode=task&notify=1&capture=0',
        $persistentStore:store, $httpClient:http, $done:resolve,
        $notification:{post(...args) { messages.push(sanitize(args.slice(0,3).filter(Boolean).join(' · '))); }},
        console:{log() {}}
      },{},{});
    });
  } finally {
    clearTimeout(timer);
    controller.abort();
    fs.rmSync(lock,{force:true});
  }
  if (!messages.length) { console.log(config.title+' · 任务结束，脚本未返回通知'); return; }
  let body=messages.join('\n');
  if (sensitive.test(body) && !body.includes(config.env)) body+='\n请检查青龙环境变量 '+config.env;
  console.log(body);
  try { await push(config.title,body); }
  catch { console.error('通知发送失败，请检查 sendNotify.js'); process.exitCode=1; }
}
// END embedded runtime

module.exports = { config, task, run };
if (require.main === module) {
    run(config, task).catch(() => {
        console.error(config.title + ' · 执行异常，请检查 Node.js 版本、数据目录和任务超时');
        process.exitCode = 1;
    });
}
