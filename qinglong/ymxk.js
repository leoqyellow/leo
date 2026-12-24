/*
悦马星空签到 · 青龙版
cron: 30 8 * * *
new Env('悦马星空签到');

青龙环境变量  QL_YMXK
取值位置  悦马星空小程序的「我的」页，查看业务请求、mobileLogin 登录响应或 current/user 响应。
必填内容  token 填请求头 Authorization 去掉 Bearer 和空格后的值，或登录响应 data.access_token、data.accessToken。
补充说明  userId 对应用户响应 data.id，保留为字符串。phone 对应 data.phone，refreshToken 对应 data.refresh_token 或 data.refreshToken。

变量值示例（只粘贴下一行 JSON，替换示例值，不加外层引号）
{"token":"示例","userId":"示例","phone":"示例"}

已有 Surge 数据可用 ymxk_surge_state_v1。直接填该键保存的 JSON 对象，不要再套一层键名。
仅使用本人凭据。青龙不会自动同步手机数据，请在面板填写，勿将真实值写入脚本。
使用 Node.js 22 或更高版本。只需上传本文件，运行组件已内置。

原作 TG@ZenMoFiShi（Surge 适配：leoqyellow）
https://github.com/ZenmoFeiShi/Qx
*/
const config = {"title": "悦马星空签到", "env": "QL_YMXK", "keys": ["ymxk_surge_state_v1"], "timeout": 60};

function task({$argument, $persistentStore, $httpClient, $notification, $done, console}, module, exports) {
// ---- Surge 平台层（leoqyellow 适配）：$argument / 通知开关 / CK 通知节流 / $httpClient ----
function __surgeArg(name) {
    const arg = typeof $argument !== "undefined" ? String($argument || "") : "";
    const m = arg.match(new RegExp("(?:^|&)" + name + "=([^&]*)"));
    return m ? m[1] : "";
}
function __surgeNotifyEnabled() { return __surgeArg("notify") !== "0"; }
function __surgeCaptureEnabled() { return __surgeArg("capture") !== "0"; }
function __surgeMode() {
    const mode = __surgeArg("mode");
    if (mode === "capture" || mode === "task") return mode;
    const hasReq = typeof $request !== "undefined" && !!$request;
    const hasResp = typeof $response !== "undefined" && !!$response;
    return (hasReq || hasResp) ? "capture" : "task";
}
// 每次捕获到 CK 都通知；60 秒内只弹一次（时间戳存 state.ckNotifyAt，不改变原状态格式），
// 同一 CK 超过 60 秒后再次捕获会重新通知。
function __surgeCkNotify(state, saveFn, notifyFn, title, body) {
    const now = Date.now();
    if (now - (Number(state.ckNotifyAt) || 0) < 60000) return;
    state.ckNotifyAt = now;
    try { saveFn(state); } catch (e) {}
    notifyFn(title, body);
}
// QX $task.fetch -> Surge $httpClient.get/post；透传策略、超时与重定向设置。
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

const YMXK_NAME = "悦马星空";
const YMXK_STATE_KEY = "ymxk_surge_state_v1";
const YMXK_BASE = "https://appapi.changan-mazda.com.cn";
const YMXK_APPID = "wxb3abba27d7a448ed";
const YMXK_VERSION = "297";
const YMXK_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 27_2_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.81(0x1800512d) NetType/WIFI Language/zh_CN";

function ymxkHeader(headers, name) {
    const keys = Object.keys(headers || {});
    for (let i = 0; i < keys.length; i++) {
        if (keys[i].toLowerCase() === name.toLowerCase()) return String(headers[keys[i]] || "");
    }
    return "";
}

function ymxkJson(text) {
    try { return JSON.parse(text || "{}") || {}; } catch (e) { return {}; }
}

function ymxkLoad() {
    let st = {};
    try { st = JSON.parse($persistentStore.read(YMXK_STATE_KEY) || "{}") || {}; } catch (e) { st = {}; }
    return st;
}

function ymxkSave(st) {
    st.updatedAt = Date.now();
    $persistentStore.write(JSON.stringify(st), YMXK_STATE_KEY);
}

function ymxkLog(text) {
    console.log("[悦马星空] " + text);
}

function ymxkNotify(title, body) {
    if (!__surgeNotifyEnabled()) return;
    $notification.post(YMXK_NAME, title, body || "");
}

function ymxkFmt(n) {
    const v = Number(n);
    if (!isFinite(v)) return String(n);
    return String(Math.round(v * 100) / 100);
}

function ymxkPad(n) {
    return (n < 10 ? "0" : "") + n;
}

function ymxkCtx() {
    const d = new Date(Date.now() + 8 * 3600 * 1000);
    return {
        day: d.getUTCFullYear() + "-" + ymxkPad(d.getUTCMonth() + 1) + "-" + ymxkPad(d.getUTCDate()),
        hour: d.getUTCHours()
    };
}

function ymxkTimeText(ts) {
    if (!ts) return "";
    const d = new Date(Number(ts) + 8 * 3600 * 1000);
    if (isNaN(d.getTime())) return "";
    return d.getUTCFullYear() + "-" + ymxkPad(d.getUTCMonth() + 1) + "-" + ymxkPad(d.getUTCDate()) +
        " " + ymxkPad(d.getUTCHours()) + ":" + ymxkPad(d.getUTCMinutes());
}

function ymxkOk(json) {
    return !!json && (Number(json.code) === 200 || json.ok === true);
}

function ymxkErr(res) {
    if (!res) return "无响应";
    const j = res.json || {};
    const msg = j.message || j.msg || j.error_description || "";
    if (msg) return String(msg);
    return "HTTP " + (res.status || 0);
}

function ymxkAuthFail(res) {
    if (!res) return false;
    if (res.status === 401) return true;
    const j = res.json || {};
    if (Number(j.code) === 401) return true;
    const msg = String(j.message || j.msg || "");
    return /Invalid access token|invalid token|token.*(失效|过期|无效)|登录.*(失效|过期|超时)|未登录|未授权|请重新登录/i.test(msg);
}

function ymxkSetToken(st, token, expiresIn) {
    const tok = String(token || "").trim();
    if (!tok) return false;
    const had = !!st.token;
    const changed = tok !== st.token;
    if (changed) {
        st.token = tok;
        st.tokenAt = Date.now();
        if (!(Number(expiresIn) > 0)) st.expiresAt = 0;
    }
    if (Number(expiresIn) > 0) st.expiresAt = Date.now() + Number(expiresIn) * 1000;
    return changed || !had;
}

function ymxkCaptureRequest() {
    const st = ymxkLoad();
    const auth = ymxkHeader((typeof $request !== "undefined" && $request && $request.headers) || {}, "Authorization");
    const m = String(auth || "").match(/^Bearer\s+([A-Za-z0-9\-]+)\s*$/i);
    if (!m) return;
    const tok = m[1];
    if (tok === st.token) {
        ymxkLog("登录凭据已保存（未变化）（" + tok.length + " 位）");
        __surgeCkNotify(st, ymxkSave, ymxkNotify, "登录凭据已保存", "之后将每天自动签到");
        return;
    }
    const had = !!st.token;
    st.token = tok;
    st.tokenAt = Date.now();
    st.expiresAt = 0;
    ymxkSave(st);
    ymxkLog((had ? "登录凭据已更新" : "登录凭据已保存") + "（" + tok.length + " 位）");
    if (had) __surgeCkNotify(st, ymxkSave, ymxkNotify, "登录凭据已更新", "之后将使用新凭据签到");
    else __surgeCkNotify(st, ymxkSave, ymxkNotify, "登录凭据已保存", "之后将每天自动签到");
}

function ymxkCaptureResponse() {
    const body = (typeof $response !== "undefined" && $response && $response.body) || "";
    const json = ymxkJson(body);
    const data = json && json.data && typeof json.data === "object" && !Array.isArray(json.data) ? json.data : null;
    if (!data) return;
    const st = ymxkLoad();
    let changed = false;
    let tokenChanged = false;
    const tokRaw = data.access_token || data.accessToken || "";
    const expIn = Number(data.expires_in || data.expiresIn || 0);
    if (tokRaw) {
        const tok = String(tokRaw);
        if (tok !== st.token) {
            tokenChanged = true;
            st.tokenChangedAt = Date.now();
        }
        if (ymxkSetToken(st, tok, expIn)) changed = true;
    }
    const rt = data.refresh_token || data.refreshToken || "";
    if (rt && String(rt) !== st.refreshToken) {
        st.refreshToken = String(rt);
        changed = true;
    }
    const phone = data.phone || (/^1\d{10}$/.test(String(data.username || "")) ? data.username : "");
    if (phone && String(phone) !== st.phone) {
        st.phone = String(phone);
        changed = true;
    }
    if (data.wxOpenid && String(data.wxOpenid) !== st.openid) {
        st.openid = String(data.wxOpenid);
        changed = true;
    }
    if (data.id && /^\d{10,}$/.test(String(data.id)) && String(data.id) !== st.userId) {
        st.userId = String(data.id);
        changed = true;
    }
    if (data.memberId && String(data.memberId) !== st.memberId) {
        st.memberId = String(data.memberId);
        changed = true;
    }
    if (changed) ymxkSave(st);
    if (tokRaw) {
        ymxkLog("登录响应捕获 CK" + (tokenChanged ? "" : "（未变化）") + "（" + String(st.token || "").length + " 位）");
        if (tokenChanged) __surgeCkNotify(st, ymxkSave, ymxkNotify, "登录凭据已更新", "之后将使用新凭据签到");
        else __surgeCkNotify(st, ymxkSave, ymxkNotify, "登录凭据已保存", "之后将每天自动签到");
    }
}

function ymxkRequest(st, method, path, body, useAuth) {
    const headers = {
        "Accept": "application/json, text/plain, */*",
        "Content-Type": "application/json; charset=utf-8",
        "client_id": "wx",
        "client_secret": "wx",
        "User-Agent": YMXK_UA,
        "Referer": "https://servicewechat.com/" + YMXK_APPID + "/" + YMXK_VERSION + "/page-frame.html"
    };
    if (useAuth !== false && st.token) headers["Authorization"] = "Bearer " + st.token;
    const opts = {
        url: YMXK_BASE + path,
        method: method,
        headers: headers
    };
    if (body !== undefined && body !== null) opts.body = JSON.stringify(body);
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
            let json = null;
            try { json = JSON.parse((res && res.body) || ""); } catch (e) { json = null; }
            resolve({ status: res && res.statusCode, json: json, body: (res && res.body) || "" });
        }, err => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            const msg = (err && (err.error || err.message)) || String(err || "网络错误");
            reject(new Error(msg));
        });
    });
}

async function ymxkRefreshByMobile(st) {
    if (!st.phone) {
        ymxkLog("缺少手机号，无法自动更新登录凭据");
        return false;
    }
    let res;
    try {
        res = await ymxkRequest(st, "POST", "/api-auth/oauth/mobile/mobileLogin", {
            mobile: String(st.phone),
            openid: String(st.openid || "")
        }, false);
    } catch (e) {
        ymxkLog("自动更新登录凭据 请求失败：" + ((e && e.message) || e));
        return false;
    }
    const j = res.json || {};
    const d = j.data || {};
    if (Number(j.code) === 200 && d.access_token) {
        const old = st.token;
        const tok = String(d.access_token);
        ymxkSetToken(st, tok, d.expires_in);
        if (d.refresh_token) st.refreshToken = String(d.refresh_token);
        st.lastRefreshAt = Date.now();
        if (tok !== old) {
            st.tokenChangedAt = Date.now();
            ymxkSave(st);
            ymxkLog("自动更新登录凭据 成功（新凭证）");
            ymxkNotify("登录凭据已更新", "之后将使用新凭据签到");
        } else {
            ymxkSave(st);
            ymxkLog("自动更新登录凭据 成功（凭证未变化）");
        }
        return true;
    }
    ymxkLog("自动更新登录凭据 失败：" + (j.message || j.msg || ("HTTP " + res.status)));
    return false;
}

async function ymxkAuthed(st, method, path, body) {
    let res = await ymxkRequest(st, method, path, body, true);
    if (ymxkAuthFail(res)) {
        ymxkLog("CK 校验失败：" + ymxkErr(res));
        const ok = await ymxkRefreshByMobile(st);
        if (ok) res = await ymxkRequest(st, method, path, body, true);
    }
    return res;
}

function ymxkNotifyAuthDead(st, ctx, detail) {
    if (st.lastAuthNotify === ctx.day) return;
    st.lastAuthNotify = ctx.day;
    ymxkSave(st);
    ymxkNotify("登录已过期", "请打开悦马星空小程序一次以重新登录" + (detail ? "（" + detail + "）" : ""));
}

function ymxkNotifyNoToken(st, ctx) {
    if (st.lastAuthNotify === ctx.day) return;
    st.lastAuthNotify = ctx.day;
    ymxkSave(st);
    ymxkNotify("尚未获取登录凭据", "请打开悦马星空小程序（我的页）一次，然后更新青龙变量");
}

async function ymxkTask() {
    const st = ymxkLoad();
    const ctx = ymxkCtx();
    if (!st.token) {
        if (st.phone) {
            const ok = await ymxkRefreshByMobile(st);
            if (!ok) {
                ymxkNotifyNoToken(st, ctx);
                return;
            }
        } else {
            ymxkNotifyNoToken(st, ctx);
            return;
        }
    }
    let me = await ymxkAuthed(st, "GET", "/api-auth/oauth/current/user");
    if (!ymxkOk(me.json) || !me.json.data) {
        if (ymxkAuthFail(me)) {
            ymxkNotifyAuthDead(st, ctx, ymxkErr(me));
            return;
        }
        throw new Error("用户信息查询失败：" + ymxkErr(me));
    }
    const u = me.json.data;
    let dirty = false;
    const setIf = (key, val) => {
        if (val !== undefined && val !== null && String(val) !== "") {
            if (String(val) !== String(st[key] || "")) {
                st[key] = String(val);
                dirty = true;
            }
        }
    };
    setIf("userId", u.id);
    setIf("memberId", u.memberId);
    if (u.phone) setIf("phone", u.phone);
    if (u.wxOpenid) setIf("openid", u.wxOpenid);
    if (dirty) ymxkSave(st);
    if (!st.userId) throw new Error("未获取到用户ID");

    const chk = await ymxkAuthed(st, "POST", "/api-user/user/checkUserSignin", { userId: st.userId });
    if (!ymxkOk(chk.json)) {
        if (ymxkAuthFail(chk)) {
            ymxkNotifyAuthDead(st, ctx, ymxkErr(chk));
            return;
        }
        throw new Error("签到状态查询失败：" + ymxkErr(chk));
    }
    let already = chk.json.data === true;
    if (already && st.lastNotifyDate === ctx.day) {
        ymxkLog("今日已签到，CK 保活成功");
        return;
    }

    let signedNow = false;
    let gainText = "";
    if (!already) {
        const sign = await ymxkAuthed(st, "POST", "/api-user/user/signin", {
            userId: st.userId,
            source: "wx",
            isSupply: 0
        });
        if (ymxkOk(sign.json)) {
            signedNow = true;
            const d = sign.json.data;
            if (d !== undefined && d !== null && String(d).trim() !== "") gainText = String(d).trim();
            ymxkLog("签到成功" + (gainText ? " +" + gainText : ""));
        } else if (ymxkAuthFail(sign)) {
            ymxkNotifyAuthDead(st, ctx, ymxkErr(sign));
            return;
        } else if (/已签/.test(ymxkErr(sign))) {
            already = true;
            ymxkLog("今日已签到：" + ymxkErr(sign));
        } else {
            throw new Error("签到失败：" + ymxkErr(sign));
        }
        const chk2 = await ymxkAuthed(st, "POST", "/api-user/user/checkUserSignin", { userId: st.userId });
        if (ymxkOk(chk2.json) && chk2.json.data === true) already = true;
    }

    let points = null;
    try {
        if (st.memberId) {
            const p = await ymxkAuthed(st, "POST", "/api-user/point/getUserPointInfo", { memberId: st.memberId });
            if (ymxkOk(p.json) && Array.isArray(p.json.data) && p.json.data.length) {
                const item = p.json.data[0] || {};
                if (item.usablePoint !== undefined && item.usablePoint !== null) points = Number(item.usablePoint);
            }
        }
    } catch (e) {
        ymxkLog("积分查询失败：" + ((e && e.message) || e));
    }

    const lines = [];
    if (signedNow) {
        const gain = /^\d+(?:\.\d+)?$/.test(gainText) ? " +" + gainText + " 积分" : "";
        lines.push("✅ 签到成功" + gain);
    } else {
        lines.push("✅ 今日已签到");
    }
    lines.push("当前积分：" + (points === null ? "查询失败" : ymxkFmt(points)));
    if (st.expiresAt) lines.push("凭据有效期至：" + ymxkTimeText(st.expiresAt));

    const body = lines.join("\n");
    ymxkLog(body.replace(/\n/g, " | "));
    st.lastNotifyDate = ctx.day;
    if (signedNow) st.lastSignedDate = ctx.day;
    ymxkSave(st);
    ymxkNotify(signedNow ? "签到成功" : "今日已签到", body);
}

const __surgeHasRequest = typeof $request !== "undefined" && !!$request;
const __surgeHasResponse = typeof $response !== "undefined" && !!$response;
if (__surgeMode() === "capture" && (__surgeHasRequest || __surgeHasResponse)) {
    if (__surgeCaptureEnabled()) {
        try {
            if (__surgeHasResponse) ymxkCaptureResponse();
            else ymxkCaptureRequest();
        } catch (e) { ymxkLog("CK 保存失败：" + ((e && (e.message || e.error)) || e)); }
    }
    $done({});
} else {
    ymxkTask().catch(err => {
        const msg = (err && (err.message || err.error)) || String(err || "未知错误");
        ymxkLog("任务失败：" + msg);
        ymxkNotify("签到失败", msg.slice(0, 160));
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
