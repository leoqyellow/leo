/*
芜优停车签到与积分任务 · 青龙版
cron: 5 9 * * *
new Env('芜优停车签到与积分任务');

青龙环境变量  QL_WYTC
取值位置  进入芜优停车小程序，查看 parking.whcsbc.com/app/api/objs/ 下的请求或登录响应。
必填内容  token 取请求头 x-token、Cookie 中解码后的 nervsid 或登录响应 data.userToken，任选同一会话的有效值。
补充说明  userCode 可使用登录响应 data.userCode。不要把完整 Cookie 当作 token。

变量值示例（只粘贴下一行 JSON，替换示例值，不加外层引号）
{"token":"示例"}

已有 Surge 数据可用 wytc_qx_state_v1。直接填该键保存的 JSON 对象，不要再套一层键名。
仅使用本人凭据。青龙不会自动同步手机数据，请在面板填写，勿将真实值写入脚本。
使用 Node.js 22 或更高版本。只需上传本文件，运行组件已内置。

原作 TG@ZenMoFiShi（Surge 适配：leoqyellow）
https://github.com/ZenmoFeiShi/Qx
*/
const config = {"title": "芜优停车签到与积分任务", "env": "QL_WYTC", "keys": ["wytc_qx_state_v1"], "timeout": 120};

function task({$argument, $persistentStore, $httpClient, $notification, $done, console}, module, exports) {
// ---- Surge 平台层（适配 leoqyellow）----
function __surgeArgValue(name) {
    const arg = typeof $argument !== "undefined" ? String($argument || "") : "";
    const m = arg.match(new RegExp("(?:^|&)" + name + "=([^&]*)"));
    return m ? m[1] : "";
}
function __surgeNotify(title, subtitle, body, opts) {
    if (__surgeArgValue("notify") === "0") return;
    if (opts && opts["open-url"]) {
        $notification.post(String(title || ""), String(subtitle || ""), String(body || ""), { action: "open-url", url: String(opts["open-url"]) });
    } else {
        $notification.post(String(title || ""), String(subtitle || ""), String(body || ""));
    }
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
function __surgeHasRequest() { return typeof $request !== "undefined" && !!$request; }
function __surgeHasResponse() { return typeof $response !== "undefined" && !!$response; }
function __surgeMode() {
    const mode = __surgeArgValue("mode");
    if (mode === "capture" || mode === "task") return mode;
    return (__surgeHasRequest() || __surgeHasResponse()) ? "capture" : "task";
}
function __surgeIsCapture() { return __surgeMode() === "capture" && (__surgeHasRequest() || __surgeHasResponse()); }
function __surgeCaptureEnabled() { return __surgeArgValue("capture") !== "0"; }
const WYTC_NAME = "芜优停车";
const WYTC_STATE_KEY = "wytc_qx_state_v1";
const WYTC_BASE = "https://parking.whcsbc.com";
const WYTC_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 27_2_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.81(0x1800512c) NetType/WIFI Language/zh_CN";
const WYTC_REFERER = "https://servicewechat.com/wxf5fd3fbd756d622e/179/page-frame.html";
const WYTC_NAV_TASKS = { park_search_navigation: 1, charge_search_navigation: 1 };

function wytcHeader(headers, name) {
    const keys = Object.keys(headers || {});
    for (let i = 0; i < keys.length; i++) {
        if (keys[i].toLowerCase() === String(name).toLowerCase()) return String(headers[keys[i]] || "");
    }
    return "";
}

function wytcLoad() {
    try { return JSON.parse($persistentStore.read(WYTC_STATE_KEY) || "{}") || {}; } catch (e) { return {}; }
}

function wytcSave(state) {
    $persistentStore.write(JSON.stringify(state), WYTC_STATE_KEY);
}

function wytcNotify(title, body) {
    __surgeNotify(WYTC_NAME, title, body || "");
}

function wytcLog(text) {
    console.log("[芜优停车] " + text);
}

function wytcError(err) {
    return (err && (err.message || err.error)) || String(err || "未知错误");
}

function wytcSleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function wytcApplyToken(token, userCode, source) {
    token = String(token || "").trim();
    if (!/^[0-9A-Za-z_-]{16,80}$/.test(token)) return false;
    const st = wytcLoad();
    const first = !st.token;
    let changed = false;
    if (st.token !== token) {
        st.token = token;
        changed = true;
    }
    if (userCode && st.userCode !== String(userCode)) {
        st.userCode = String(userCode);
        changed = true;
    }
    const now = Date.now();
    const shouldNotify = changed || now - Number(st.ckNotifyAt || 0) >= 60000;
    if (!changed && !shouldNotify) return false;
    if (shouldNotify) st.ckNotifyAt = now;
    st.updatedAt = now;
    wytcSave(st);
    wytcLog("CK 已" + (first ? "获取" : changed ? "更新" : "确认") + "（" + source + "）");
    if (shouldNotify) wytcNotify(first ? "登录凭据已保存" : changed ? "登录凭据已更新" : "已读取登录凭据", "之后将每天自动签到并进行积分任务");
    return true;
}

function wytcCaptureRequest(req) {
    const headers = (req && req.headers) || {};
    let token = wytcHeader(headers, "x-token").trim();
    let userCode = "";
    if (!token) {
        const cookie = wytcHeader(headers, "cookie");
        const m = cookie.match(/(?:^|;\s*)nervsid=([^;]+)/);
        if (m) token = decodeURIComponent(m[1]).trim();
    }
    if (req && req.url) {
        const um = String(req.url).match(/[?&]userCode=([^&]+)/);
        if (um) {
            try {
                const u = JSON.parse(decodeURIComponent(um[1]));
                if (u && u.userToken && !token) token = String(u.userToken).trim();
                if (u && u.userCode) userCode = String(u.userCode);
            } catch (e) {}
        }
    }
    wytcApplyToken(token, userCode, "请求");
}

function wytcCaptureResponse(resp) {
    const body = resp && resp.body;
    if (!body || typeof body !== "string") return;
    let json = null;
    try { json = JSON.parse(body); } catch (e) { return; }
    const data = json && json.data;
    if (data && data.userToken) {
        wytcApplyToken(data.userToken, data.userCode ? String(data.userCode) : "", "登录响应");
    }
}

function wytcFetch(method, path, payload, token) {
    const headers = {
        "Accept": "*/*",
        "Content-Type": "application/json",
        "X-Token": token,
        "cookie": "nervsid=" + token,
        "Referer": WYTC_REFERER,
        "User-Agent": WYTC_UA,
        "organize": "[object Null]",
        "thToken": ""
    };
    const opts = { url: WYTC_BASE + path, method: method, headers: headers };
    if (payload !== null && payload !== undefined) opts.body = JSON.stringify(payload);
    return new Promise((resolve, reject) => {
        let settled = false;
        const timer = setTimeout(() => {
            if (settled) return;
            settled = true;
            reject(new Error("请求超时"));
        }, 20000);
        __surgeFetch(opts).then(res => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            resolve(res);
        }, err => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            reject(new Error(wytcError(err)));
        });
    });
}

function wytcIsOk(json) {
    return !!(json && (json.success === true || String(json.code) === "200"));
}

async function wytcApi(method, path, payload, token) {
    let lastErr = null;
    for (let attempt = 0; attempt < 3; attempt++) {
        try {
            const res = await wytcFetch(method, path, payload, token);
            const text = res && res.body ? String(res.body) : "";
            let json = null;
            try { json = JSON.parse(text); } catch (e) {}
            const status = Number(res && res.statusCode) || 0;
            const authCode = json ? String(json.code || "") : "";
            if (status === 401 || status === 403 || (json && (/NeedLogin|LoginInvalid|AccountDisable/.test(authCode) || json.errType === "AuthorizationError"))) {
                const err = new Error((json && json.msg) || "需要登录");
                err.needLogin = true;
                throw err;
            }
            if (json) return { status: status, json: json };
            if (status === 200 && !text) return { status: status, json: {} };
            throw new Error("返回内容异常（HTTP " + status + "）");
        } catch (e) {
            if (e && e.needLogin) throw e;
            lastErr = e;
            if (attempt < 2) await wytcSleep(1200 + attempt * 800);
        }
    }
    throw lastErr;
}

async function wytcTask() {
    const state = wytcLoad();
    const token = String(state.token || "");
    if (!token) {
        wytcNotify("尚未获取登录凭据", "请打开芜优停车小程序并进入一次，然后更新青龙环境变量 QL_WYTC");
        return;
    }

    const me = await wytcApi("GET", "/app/api/objs/CurrentUser", null, token);
    if (!wytcIsOk(me.json)) throw new Error(me.json.msg || "登录状态校验失败");
    const accountName = String((me.json.data || {}).accountName || "");
    if (accountName && accountName !== state.accountName) {
        state.accountName = accountName;
        wytcSave(state);
    }

    const lines = [];
    let progress = 0;
    let pointsBefore = null;
    let pointsAfter = null;

    try {
        const pd = await wytcApi("GET", "/app/api/objs/user_point/detail", null, token);
        if (wytcIsOk(pd.json)) pointsBefore = Number((pd.json.data || {}).point);
    } catch (e) {
        if (e && e.needLogin) throw e;
    }

    const listRes = await wytcApi("GET", "/app/api/objs/user_task/user_task_list", null, token);
    if (!wytcIsOk(listRes.json)) throw new Error(listRes.json.msg || "任务列表获取失败");
    let tasks = Array.isArray(listRes.json.data) ? listRes.json.data : [];

    const signTask = tasks.find(t => t && t.taskKey === "sign_in");
    if (!signTask || Number(signTask.taskStatus) !== 3) {
        try {
            const r = await wytcApi("GET", "/app/api/objs/user_task/sign_in", null, token);
            if (wytcIsOk(r.json)) {
                const p = Number((r.json.data || {}).point) || 0;
                lines.push("签到：成功" + (p > 0 ? " +" + p + " 积分" : ""));
                progress++;
            } else if (/已签到/.test(String(r.json.msg || ""))) {
                lines.push("签到：今日已签到");
            } else {
                lines.push("签到：失败（" + (r.json.msg || r.json.code || "未知") + "）");
            }
        } catch (e) {
            if (e && e.needLogin) throw e;
            lines.push("签到：失败（" + wytcError(e) + "）");
        }
    } else {
        lines.push("签到：今日已签到");
    }

    const tried = {};
    const manual = [];
    for (let pass = 0; pass < 4; pass++) {
        const tr = await wytcApi("GET", "/app/api/objs/user_task/user_task_list", null, token);
        if (!wytcIsOk(tr.json)) break;
        tasks = Array.isArray(tr.json.data) ? tr.json.data : [];
        let did = false;
        for (let i = 0; i < tasks.length; i++) {
            const t = tasks[i];
            if (!t || !t.taskKey || t.taskKey === "sign_in") continue;
            if (t.taskStatus === undefined || t.taskStatus === null) continue;
            const st = Number(t.taskStatus);
            const name = t.taskName || t.taskKey;
            const mark = t.taskKey + ":" + st;
            if (tried[mark]) continue;

            if (st === 0) {
                tried[mark] = 1;
                try {
                    const r = await wytcApi("POST", "/app/api/objs/user_task/receive_task", { taskKey: t.taskKey }, token);
                    if (wytcIsOk(r.json)) {
                        wytcLog("领取任务：" + name);
                        did = true;
                    } else {
                        lines.push(name + "：领取任务失败（" + (r.json.msg || r.json.code || "未知") + "）");
                    }
                } catch (e) {
                    if (e && e.needLogin) throw e;
                    lines.push(name + "：领取任务失败（" + wytcError(e) + "）");
                }
            } else if (st === 2) {
                tried[mark] = 1;
                try {
                    const r = await wytcApi("POST", "/app/api/objs/user_task/receive_task_reward", { taskKey: t.taskKey }, token);
                    if (wytcIsOk(r.json)) {
                        const p = Number((r.json.data || {}).point) || 0;
                        lines.push(name + "：领取成功" + (p > 0 ? " +" + p + " 积分" : ""));
                        progress++;
                        did = true;
                    } else {
                        lines.push(name + "：领取失败（" + (r.json.msg || r.json.code || "未知") + "）");
                    }
                } catch (e) {
                    if (e && e.needLogin) throw e;
                    lines.push(name + "：领取失败（" + wytcError(e) + "）");
                }
            } else if (st === 1) {
                if (WYTC_NAV_TASKS[t.taskKey]) {
                    tried[mark] = 1;
                    try {
                        const signVal = Number(t.createAt) || Math.floor(Date.now() / 1000);
                        const n = await wytcApi("POST", "/app/api/objs/user_task/everyday_task_notify", { taskKey: t.taskKey, sign: signVal }, token);
                        if (!wytcIsOk(n.json)) {
                            lines.push(name + "：任务上报失败（" + (n.json.msg || n.json.code || "未知") + "）");
                            continue;
                        }
                        await wytcSleep(2500);
                        const r = await wytcApi("POST", "/app/api/objs/user_task/receive_task_reward", { taskKey: t.taskKey }, token);
                        if (wytcIsOk(r.json)) {
                            const p = Number((r.json.data || {}).point) || 0;
                            lines.push(name + "：完成" + (p > 0 ? " +" + p + " 积分" : ""));
                            progress++;
                        } else {
                            lines.push(name + "：奖励领取失败（" + (r.json.msg || r.json.code || "未知") + "）");
                        }
                    } catch (e) {
                        if (e && e.needLogin) throw e;
                        lines.push(name + "：失败（" + wytcError(e) + "）");
                    }
                } else if (manual.indexOf(name) < 0) {
                    manual.push(name);
                }
            }
        }
        if (!did) break;
    }

    try {
        const pd2 = await wytcApi("GET", "/app/api/objs/user_point/detail", null, token);
        if (wytcIsOk(pd2.json)) pointsAfter = Number((pd2.json.data || {}).point);
    } catch (e) {
        if (e && e.needLogin) throw e;
    }

    let diff = 0;
    if (pointsBefore !== null && pointsAfter !== null) {
        diff = pointsAfter - pointsBefore;
        lines.push("积分：" + pointsBefore + " → " + pointsAfter + (diff ? "（" + (diff > 0 ? "+" : "") + diff + "）" : ""));
    } else if (pointsAfter !== null) {
        lines.push("当前积分：" + pointsAfter);
    }
    if (manual.length) lines.push("需手动：" + manual.join("、"));

    let title;
    if (diff > 0) title = "今日任务 +" + diff + " 积分";
    else if (progress > 0) title = "任务执行完成";
    else title = "今日任务已完成";

    const body = lines.join("\n");
    wytcLog(body.replace(/\n/g, " | "));
    wytcNotify(title, body);
}

if (__surgeIsCapture() && __surgeHasResponse()) {
    if (__surgeCaptureEnabled()) {
        try { wytcCaptureResponse($response); } catch (e) { wytcLog("CK 保存失败：" + wytcError(e)); }
    }
    $done({});
} else if (__surgeIsCapture() && __surgeHasRequest()) {
    if (__surgeCaptureEnabled()) {
        try { wytcCaptureRequest($request); } catch (e) { wytcLog("CK 保存失败：" + wytcError(e)); }
    }
    $done({});
} else {
    wytcTask().catch(err => {
        const msg = wytcError(err);
        wytcLog("任务失败：" + msg);
        if (err && err.needLogin) {
            wytcNotify("登录已过期", "请打开芜优停车小程序重新进入一次，然后更新青龙环境变量 QL_WYTC");
        } else {
            wytcNotify("任务失败", msg.slice(0, 120));
        }
    }).then(() => $done(), () => $done());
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
