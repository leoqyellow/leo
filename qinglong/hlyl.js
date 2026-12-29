/*
活力伊利签到 · 青龙版
cron: 23 8 * * *
new Env('活力伊利签到');

青龙环境变量  QL_HLYL
取值位置  伊利之家小程序首页的会员请求或本人已有的 Surge 状态。
必填内容  token 对应 access-token 的完整值。登录过期后请手动更新。
补充说明  tenantId 对应 tenant-id，ua 对应 User-Agent，referer 对应 Referer。

变量值示例（只粘贴下一行 JSON，替换示例值，不加外层引号）
{"token":"示例","tenantId":"1559474730809618433"}

已有 Surge 数据可用 hlyl_qx_state_v1，直接填该键保存的 JSON 对象。
仅使用本人凭据，勿将真实值写入脚本。Node.js 22+，单文件运行。
原作 TG@ZenMoFiShi · ZenmoFeiShi/Qx hlyl.js v1.0.0
https://github.com/ZenmoFeiShi/Qx
*/
const config = {"title":"活力伊利签到","env":"QL_HLYL","keys":["hlyl_qx_state_v1"],"timeout":120};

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
const HLYL_NAME = "活力伊利";
const HLYL_KEY = "hlyl_qx_state_v1";
const HLYL_HOST = "https://msmarket.msx.digitalyili.com";
const HLYL_API = HLYL_HOST + "/gateway/api";
const HLYL_TENANT = "1559474730809618433";
const HLYL_APPID = "wx06af0ef532292cd3";
const HLYL_DEFAULT_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 27_2_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.81(0x18005131) NetType/WIFI Language/zh_CN";
const HLYL_CAP_NOTIFY_GAP = 10 * 60 * 1000;
let hlylDoneCalled = false;

function hlylDone(v) {
    if (hlylDoneCalled) return;
    hlylDoneCalled = true;
    if (typeof $done !== "function") return;
    if (v !== undefined) $done(v);
    else $done();
}

function hlylSleep(ms) {
    return new Promise(function (r) { setTimeout(r, ms); });
}

function hlylLoad() {
    try {
        const raw = $persistentStore.read(HLYL_KEY);
        const o = raw ? JSON.parse(raw) : {};
        return (o && typeof o === "object") ? o : {};
    } catch (e) {
        return {};
    }
}

function hlylSave(st) {
    try {
        const clean = {
            token: st.token || "",
            tenantId: st.tenantId || HLYL_TENANT,
            ua: st.ua || "",
            referer: st.referer || "",
            mobile: st.mobile || "",
            updatedAt: st.updatedAt || Date.now(),
            lastCaptureNotifyAt: st.lastCaptureNotifyAt || 0,
            lastAuthNotifyDate: st.lastAuthNotifyDate || ""
        };
        return $persistentStore.write(JSON.stringify(clean), HLYL_KEY) !== false;
    } catch (e) { return false; }
}

function hlylNotify(sub, body) {
    try { __surgeNotify(HLYL_NAME, sub || "", body || ""); } catch (e) {}
}

function hlylHdr(h, name) {
    if (!h) return "";
    const keys = Object.keys(h);
    for (let i = 0; i < keys.length; i++) {
        if (keys[i].toLowerCase() === name.toLowerCase()) return String(h[keys[i]] || "");
    }
    return "";
}

function hlylMaskMobile(m) {
    const s = String(m || "").trim();
    const mt = s.match(/^(\d{3})\d{4}(\d{4})$/);
    return mt ? (mt[1] + "****" + mt[2]) : (s ? s.slice(0, 3) + "****" : "");
}

function hlylSafeText(e, tok) {
    let s = String((e && (e.message || e.error)) || e || "未知错误");
    if (tok && s.indexOf(tok) !== -1) s = s.split(tok).join("***");
    return s.length > 180 ? s.slice(0, 180) : s;
}

function hlylStoreToken(token, extra) {
    let tok = String(token || "").trim();
    if (tok.indexOf("Bearer ") === 0) tok = tok.slice(7).trim();
    if (tok.length < 20) return;
    const st = hlylLoad();
    const had = !!st.token;
    const changed = tok !== st.token;
    if (extra) {
        if (extra.tenantId) st.tenantId = extra.tenantId;
        if (extra.ua) st.ua = extra.ua;
        if (extra.referer) st.referer = extra.referer;
        if (extra.mobile) st.mobile = hlylMaskMobile(extra.mobile) || "";
    }
    if (changed) {
        st.token = tok;
        st.updatedAt = Date.now();
        st.lastAuthNotifyDate = "";
    }
    const now = Date.now();
    if (changed && now - Number(st.lastCaptureNotifyAt || 0) > HLYL_CAP_NOTIFY_GAP) {
        st.lastCaptureNotifyAt = now;
        if (!hlylSave(st)) return hlylNotify("登录凭据保存失败", "请检查本地存储并重新获取");
        hlylNotify(had ? "登录凭据已更新" : "登录凭据已保存", (st.mobile ? st.mobile + " · " : "") + "登录态已自动保存");
    } else {
        hlylSave(st);
    }
    console.log("[" + HLYL_NAME + "] CK " + (changed ? "已更新" : "未变化") + "（长度 " + tok.length + "）");
}

function hlylCaptureRequest() {
    const url = String(($request && $request.url) || "");
    if (url.indexOf("msmarket.msx.digitalyili.com") === -1 || url.indexOf("/gateway/api/") === -1) return;
    const headers = $request.headers || {};
    const tok = hlylHdr(headers, "access-token");
    if (tok) {
        hlylStoreToken(tok, {
            tenantId: hlylHdr(headers, "tenant-id") || undefined,
            ua: hlylHdr(headers, "User-Agent") || undefined,
            referer: hlylHdr(headers, "Referer") || undefined
        });
    }
}

function hlylCaptureResponse() {
    let j = null;
    try { j = JSON.parse(String(($response && $response.body) || "")); } catch (e) { return; }
    if (!j || typeof j !== "object" || j.status === false) return;
    const d = j.data && typeof j.data === "object" ? j.data : null;
    if (!d) return;
    const tok = d.accessToken || d.access_token || d.token || (typeof d.loginToken === "string" ? d.loginToken : "");
    if (!tok) return;
    const ui = d.userInfo && typeof d.userInfo === "object" ? d.userInfo : {};
    hlylStoreToken(tok, { mobile: d.mobile || ui.mobile || undefined });
}

function hlylIsAuthErr(j) {
    return !!(j && j.status === false && j.error && Number(j.error.code) === 401);
}

function hlylDayStartMs(tsMs) {
    const d = new Date(Number(tsMs) + 8 * 3600 * 1000);
    return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - 8 * 3600 * 1000;
}

function hlylDateStr(tsMs) {
    return new Date(Number(tsMs) + 8 * 3600 * 1000).toISOString().slice(0, 10);
}

async function hlylFetch(st, method, pathOrUrl, bodyObj) {
    const url = pathOrUrl.indexOf("http") === 0 ? pathOrUrl : (HLYL_API + pathOrUrl);
    const headers = {
        "content-type": "application/json",
        "tenant-id": String(st.tenantId || HLYL_TENANT),
        "access-token": String(st.token || ""),
        "scene": "1106",
        "User-Agent": st.ua || HLYL_DEFAULT_UA,
        "Referer": st.referer || ("https://servicewechat.com/" + HLYL_APPID + "/944/page-frame.html")
    };
    const opts = { url: url, method: method, headers: headers };
    if (method !== "GET") opts.body = JSON.stringify(bodyObj !== undefined && bodyObj !== null ? bodyObj : {});
    let lastErr = null;
    for (let attempt = 0; attempt < 2; attempt++) {
        try {
            const res = await __surgeFetch(opts);
            if (!res || Number(res.statusCode) !== 200) throw new Error("HTTP " + (res && res.statusCode));
            const j = JSON.parse(String(res.body || ""));
            return j;
        } catch (e) {
            lastErr = e;
            if (attempt === 0) await hlylSleep(1000);
        }
    }
    throw lastErr || new Error("请求失败");
}

async function hlylAuthCall(st, method, pathOrUrl, bodyObj) {
    let cur = st;
    for (let round = 0; round < 2; round++) {
        const j = await hlylFetch(cur, method, pathOrUrl, bodyObj);
        if (!hlylIsAuthErr(j)) return { st: cur, j: j };
        const fresh = hlylLoad();
        if (round === 0 && fresh.token && fresh.token !== cur.token) {
            cur = fresh;
            continue;
        }
        const err = new Error((j.error && j.error.msg) ? String(j.error.msg) : "登录态失效");
        err.authFail = true;
        throw err;
    }
    throw new Error("登录态校验失败");
}

function hlylAuthFailNotify(st) {
    const fresh = hlylLoad();
    const day = hlylDateStr(Date.now());
    const useSt = fresh.token ? fresh : st;
    if (useSt.lastAuthNotifyDate === day) {
        console.log("[" + HLYL_NAME + "] CK 仍失效（今日已提醒）");
        return;
    }
    useSt.lastAuthNotifyDate = day;
    hlylSave(useSt);
    hlylNotify("登录已过期", "登录态已过期或在其他端重新登录。请重新打开伊利之家小程序，更新青龙变量 QL_HLYL");
}

async function hlylFetchSignMap(st, todayTs, backDays) {
    const dates = [];
    for (let i = backDays; i >= 0; i--) dates.push(todayTs - i * 86400000);
    const r = await hlylAuthCall(st, "POST", "/member//sign/list", { signDates: dates, useNewLogic: true });
    const j = r.j;
    if (!j || j.status !== true || !Array.isArray(j.data)) {
        const msg = (j && j.error && j.error.msg) ? String(j.error.msg) : "签到状态查询失败";
        throw new Error(msg);
    }
    const map = {};
    j.data.forEach(function (it) {
        if (it && it.signDate !== undefined && it.signDate !== null) map[String(Number(it.signDate))] = it;
    });
    return { map: map, raw: j.data, st: r.st };
}

function hlylStreak(map, todayTs, todaySigned) {
    let cur = todaySigned ? todayTs : (todayTs - 86400000);
    let n = 0;
    while (n < 400) {
        const it = map[String(cur)];
        if (!it || it.signed !== true) break;
        n++;
        cur -= 86400000;
    }
    return n;
}

function hlylRewardParts(obj, pKey, gKey) {
    const out = [];
    const p = Number(obj && obj[pKey] || 0);
    const g = Number(obj && obj[gKey] || 0);
    if (isFinite(p) && p > 0) out.push("+" + p + "积分");
    if (isFinite(g) && g > 0) out.push("+" + g + "成长值");
    return out;
}

async function hlylSafeGet(st, path, fallbackPath) {
    try {
        const r = await hlylAuthCall(st, "GET", path, null);
        return r.j && r.j.status === true ? r.j.data : null;
    } catch (e) {
        if (fallbackPath) {
            try {
                const r2 = await hlylAuthCall(st, "GET", fallbackPath, null);
                return r2.j && r2.j.status === true ? r2.j.data : null;
            } catch (e2) { return null; }
        }
        return null;
    }
}

async function hlylRunTask() {
    let st = hlylLoad();
    if (!st.token) {
        hlylNotify("尚未获取登录凭据", "请重新打开伊利之家小程序，更新青龙变量 QL_HLYL");
        return;
    }
    try {
        const ui = await hlylSafeGet(st, "/auth/account/user/info", null);
        if (ui && typeof ui === "object") {
            if (ui.mobile) st.mobile = hlylMaskMobile(ui.mobile);
            if (ui.expiredFlag === true) {
                hlylAuthFailNotify(st);
                return;
            }
            hlylSave(st);
        }

        const todayTs = hlylDayStartMs(Date.now());
        let ctx = await hlylFetchSignMap(st, todayTs, 62);
        st = ctx.st || st;
        let map = ctx.map;
        let todayItem = map[String(todayTs)];
        let todaySigned = !!(todayItem && todayItem.signed === true);
        const lines = [];
        let sub = "";

        let cfg = null;
        try {
            const cr = await hlylAuthCall(st, "GET", "/member/sign/config", null);
            cfg = cr.j && cr.j.status === true ? cr.j.data : null;
        } catch (e) { cfg = null; }

        if (!todaySigned) {
            const sr = await hlylAuthCall(st, "POST", "/member//daily/sign?isUseNewLogic=1", {});
            const sj = sr.j || {};
            st = sr.st || st;
            ctx = await hlylFetchSignMap(st, todayTs, 62);
            map = ctx.map;
            todayItem = map[String(todayTs)];
            const confirmed = !!(todayItem && todayItem.signed === true);

            if (confirmed) {
                sub = sj.status === true ? "签到成功" : "今日已签到";
                const dayParts = hlylRewardParts(sj.data && sj.data.dailySign, "bonusPoint", "bonusGrowth");
                const contParts = hlylRewardParts(sj.data && sj.data.continuationSign, "bonusPoint", "bonusGrowth");
                if (dayParts.length) lines.push("签到奖励：" + dayParts.join("、"));
                if (contParts.length) lines.push("连续天数奖励：" + contParts.join("、"));
                if (!dayParts.length && !contParts.length) {
                    const recParts = hlylRewardParts(todayItem, "bonusPoints", "bonusGrowths");
                    if (recParts.length) lines.push("今日奖励记录：" + recParts.join("、"));
                }
            } else if (sj.status === false && sj.error) {
                sub = "签到未完成";
                lines.push("原因：" + String(sj.error.msg || ("code " + sj.error.code)));
            } else {
                sub = "签到结果待确认";
                lines.push("签到接口已返回，但状态复核仍未显示今日已签");
            }
        } else {
            sub = "今日已签到";
            const recParts = hlylRewardParts(todayItem, "bonusPoints", "bonusGrowths");
            if (recParts.length) lines.push("今日奖励：" + recParts.join("、"));
        }

        const streak = hlylStreak(map, todayTs, !!(map[String(todayTs)] && map[String(todayTs)].signed === true));
        const ym = hlylDateStr(todayTs).slice(0, 7);
        let monthCount = 0;
        Object.keys(map).forEach(function (k) {
            const it = map[k];
            if (it && it.signed === true && hlylDateStr(Number(it.signDate)).slice(0, 7) === ym) monthCount++;
        });

        let condText = "";
        if (cfg && cfg.dailySignConfig && Number(cfg.dailySignConfig.condition) > 0) {
            condText = " · 连续周期 " + Number(cfg.dailySignConfig.condition) + " 天";
        }
        lines.push("连续签到 " + streak + " 天 · 本月已签 " + monthCount + " 天" + condText);

        const pt = await hlylSafeGet(st, "/member//point/info", null);
        const lv = await hlylSafeGet(st, "/member//level/info", null);
        const tail = [];
        if (pt && pt.totalPoint !== undefined && pt.totalPoint !== null) tail.push("积分 " + pt.totalPoint);
        if (lv && lv.currentLevel !== undefined && lv.currentLevel !== null) tail.push("L" + lv.currentLevel + "（成长 " + (lv.totalGrowth || 0) + "）");
        tail.push("登录正常");
        lines.push(tail.join(" · "));

        hlylNotify(sub, lines.join("\n"));
        console.log("[" + HLYL_NAME + "] " + sub + " 连续" + streak + "天");
    } catch (e) {
        if (e && e.authFail) {
            hlylAuthFailNotify(st);
        } else {
            hlylNotify("执行异常", hlylSafeText(e, st.token));
            console.log("[" + HLYL_NAME + "] 异常：" + hlylSafeText(e, st.token));
        }
    }
}

function hlylMatchesApp() {
    const h = $request.headers || {};
    const app = String(hlylHdr(h, "Referer") || "").match(/servicewechat[.]com[/](wx[a-z0-9]+)/i);
    const tenant = hlylHdr(h, "tenant-id");
    return (!app || app[1] === HLYL_APPID) && (!tenant || String(tenant) === HLYL_TENANT);
}

if ((__surgeHasRequest() || __surgeHasResponse()) &&
    (!__surgeCaptureEnabled() || !__surgeHasRequest() || !hlylMatchesApp())) {
    hlylDone({});
} else if (__surgeHasResponse()) {
    try { hlylCaptureResponse(); } catch (e) { console.log("[" + HLYL_NAME + "] 响应捕获异常：" + hlylSafeText(e, "")); }
    hlylDone({});
} else if (typeof $request !== "undefined" && $request) {
    try { hlylCaptureRequest(); } catch (e) { console.log("[" + HLYL_NAME + "] 请求捕获异常：" + hlylSafeText(e, "")); }
    hlylDone({});
} else {
    hlylRunTask().then(function () {
        hlylDone();
    }, function (e) {
        try { hlylNotify("签到异常", hlylSafeText(e, "")); } catch (e2) {}
        hlylDone();
    });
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
