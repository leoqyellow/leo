/*
美的服务签到 · 青龙版
cron: 10 9 * * *
new Env('美的服务签到');

青龙环境变量  QL_MIDEA
取值位置  美的服务小程序登录后，查看 getLoginInfo.do 响应或 mcsp.midea.com 的业务请求。
必填内容  token 填响应 data.ucAccessToken，或请求头 ucAccessToken、userKey 的值。
补充说明  refreshToken 对应 data.ucRefreshToken。若有 sukey、openId、unionId、uid，可保留 data 中的同名字段供续期使用。

变量值示例（只粘贴下一行 JSON，替换示例值，不加外层引号）
{"token":"示例","refreshToken":"示例"}

已有 Surge 数据可用 midea_service_surge_v1。直接填该键保存的 JSON 对象，不要再套一层键名。
仅使用本人凭据。青龙不会自动同步手机数据，请在面板填写，勿将真实值写入脚本。
使用 Node.js 22 或更高版本。只需上传本文件，运行组件已内置。

原作 TG@ZenMoFiShi（Surge 适配：leoqyellow）
https://github.com/ZenmoFeiShi/Qx
*/
const config = {"title": "美的服务签到", "env": "QL_MIDEA", "keys": ["midea_service_surge_v1"], "timeout": 60};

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

const MD_NAME = "美的服务签到";
const MD_STATE_KEY = "midea_service_surge_v1";
const MD_APIKEY = "b6db9d5cf2d449538d3a0dd5d77b2e35";
const MD_APPID = "ee07f27990db48109efcccd322d3a873";
const MD_APPSECRET = "2646746f07bb46199aff49002e6dce81";
const MD_MINI_VERSION = "3.0.383";
const MD_WX_APPID = "wx49a622805968d156";
const MD_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 27_2_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.81(0x18005130) NetType/WIFI Language/zh_CN";
const MD_INIT_URL = "https://mcsp-api.midea.com/api/cms_api/activity-center-im-service/im-svr/cmimp/activity/initData?apikey=" + MD_APIKEY;
const MD_SIGN_URL = "https://mcsp-api.midea.com/api/cms_api/activity-center-im-service/im-svr/im/game/page/sign?apikey=" + MD_APIKEY;
const MD_ACTV_ID = "401670810827462661";
const MD_GAME_ID = "28";
const MD_ROOT_CODE = "DJ";
const MD_APP_CODE = "DJ_WX";
const MD_TEMPLATE_ID = "2";
const MD_CHANNEL_ID = "401670810907154451";

function mdHeader(headers, name) {
    const keys = Object.keys(headers || {});
    const target = String(name).toLowerCase();
    for (let i = 0; i < keys.length; i++) {
        if (keys[i].toLowerCase() === target) return String(headers[keys[i]] || "");
    }
    return "";
}

function mdJson(text) {
    try { return JSON.parse(text || "{}") || {}; } catch (e) { return {}; }
}

function mdLoad() {
    let st = {};
    try { st = JSON.parse($persistentStore.read(MD_STATE_KEY) || "{}") || {}; } catch (e) { st = {}; }
    if (typeof st !== "object" || Array.isArray(st)) st = {};
    return st;
}

function mdSave(st) {
    $persistentStore.write(JSON.stringify(st), MD_STATE_KEY);
}

function mdLog(text) {
    console.log("[美的服务签到] " + text);
}

function mdNotify(title, body) {
    if (!__surgeNotifyEnabled()) return;
    $notification.post(MD_NAME, title, body || "");
}

function mdError(err) {
    return (err && (err.message || err.error)) || String(err || "未知错误");
}

function mdSleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function mdDateKey(ts) {
    const d = new Date((ts || Date.now()) + 28800000);
    return String(d.getUTCFullYear()) + String(d.getUTCMonth() + 1).padStart(2, "0") + String(d.getUTCDate()).padStart(2, "0");
}

function mdDayText(ts) {
    const d = new Date((ts || Date.now()) + 28800000);
    return d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0") + "-" + String(d.getUTCDate()).padStart(2, "0");
}

function mdCode(json) {
    if (!json || typeof json !== "object") return "";
    const c = json.code !== undefined ? json.code : json.errorCode;
    return c === undefined || c === null ? "" : String(c);
}

function mdMsg(json) {
    if (!json || typeof json !== "object") return "";
    return String(json.message || json.msg || json.msgTemp || "");
}

function mdAuthFail(json) {
    const code = mdCode(json);
    const msg = mdMsg(json);
    return code === "40302" || code === "401" || /登录.*(过期|失效)|未登录|重新登录|请登录/.test(msg);
}

function mdCaptureLogin() {
    const url = String(((typeof $request !== "undefined" && $request && $request.url) || (typeof $response !== "undefined" && $response && $response.url)) || "");
    if (url && url.indexOf("/app/login/wx/mini/getLoginInfo.do") < 0) return;
    const raw = (typeof $response !== "undefined" && $response && typeof $response.body === "string") ? $response.body : "";
    if (!raw) return;
    const json = mdJson(raw);
    const data = (json && json.data) || {};
    const token = String(data.ucAccessToken || "").trim();
    if (!token) return;
    const st = mdLoad();
    const old = String(st.token || "");
    const expRaw = Number(data.ucAccessTokenExpireTime);
    st.token = token;
    if (data.openId) st.openId = String(data.openId);
    if (data.unionId) st.unionId = String(data.unionId);
    if (data.uid) st.uid = String(data.uid);
    if (data.c4aUid) st.c4aUid = String(data.c4aUid);
    if (data.sukey) st.sukey = String(data.sukey);
    if (data.ucRefreshToken) st.refreshToken = String(data.ucRefreshToken);
    if (data.ucRefreshTokenExpireTime) {
        const rexp = Number(data.ucRefreshTokenExpireTime);
        if (isFinite(rexp) && rexp > 0) st.refreshExpireAt = rexp > 1e12 ? rexp : rexp * 1000;
    }
    if (isFinite(expRaw) && expRaw > 0) st.expireAt = expRaw > 1e12 ? expRaw : expRaw * 1000;
    st.updatedAt = Date.now();
    mdSave(st);
    mdLog((token !== old ? (old ? "登录凭据已更新" : "登录凭据已保存") : "登录凭据已保存（未变化）") + "（" + token.length + " 位）");
    if (token !== old && old) __surgeCkNotify(st, mdSave, mdNotify, "登录凭据已更新", "之后将使用新凭据签到");
    else __surgeCkNotify(st, mdSave, mdNotify, "登录凭据已保存", "之后将每天自动签到");
}

function mdCaptureRequest(req) {
    const url = String((req && req.url) || "");
    if (!/^https?:\/\/(?:mcsp|mcsp-api)\.midea\.com\//i.test(url)) return;
    const headers = (req && req.headers) || {};
    const token = (mdHeader(headers, "ucAccessToken") || mdHeader(headers, "userKey")).trim();
    if (!token || token.length < 16) return;
    const st = mdLoad();
    if (token === st.token) {
        mdLog("登录凭据已保存（未变化）（" + token.length + " 位）");
        __surgeCkNotify(st, mdSave, mdNotify, "登录凭据已保存", "之后将每天自动签到");
        return;
    }
    const old = String(st.token || "");
    st.token = token;
    st.updatedAt = Date.now();
    st.expireAt = 0;
    mdSave(st);
    mdLog((old ? "登录凭据已更新" : "登录凭据已保存") + "（" + token.length + " 位）");
    if (old) __surgeCkNotify(st, mdSave, mdNotify, "登录凭据已更新", "之后将使用新凭据签到");
    else __surgeCkNotify(st, mdSave, mdNotify, "登录凭据已保存", "之后将每天自动签到");
}

function mdPost(url, payload, st) {
    const headers = {
        "Content-Type": "application/json",
        "apikey": MD_APIKEY,
        "ucAccessToken": st.token,
        "userKey": st.token,
        "appId": MD_APPID,
        "appsecret": MD_APPSECRET,
        "miniAppVersion": MD_MINI_VERSION,
        "Referer": "https://servicewechat.com/" + MD_WX_APPID + "/588/page-frame.html",
        "User-Agent": MD_UA
    };
    const opts = { url: url, method: "POST", headers: headers, body: JSON.stringify(payload || {}) };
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
            const body = (res && res.body) || "";
            let json = null;
            try { json = JSON.parse(body); } catch (e) { json = null; }
            resolve({ status: res && res.statusCode, json: json, body: body });
        }, err => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            reject(new Error(mdError(err)));
        });
    });
}

function mdInitPayload(st) {
    const rest = {
        actvId: MD_ACTV_ID,
        rootCode: MD_ROOT_CODE,
        appCode: MD_APP_CODE,
        userType: 1,
        templateId: MD_TEMPLATE_ID,
        channelId: MD_CHANNEL_ID,
        wasLogin: true
    };
    if (st.openId) rest.openId = String(st.openId);
    return { restParams: rest };
}

function mdParseInit(json) {
    const root = json && json.data;
    const arr = Array.isArray(root) ? root : (root ? [root] : []);
    let item = null;
    for (let i = 0; i < arr.length; i++) {
        if (arr[i] && String(arr[i].playId) === MD_GAME_ID) { item = arr[i]; break; }
    }
    if (!item) {
        for (let i = 0; i < arr.length; i++) {
            if (arr[i] && Array.isArray(arr[i].rollSignList) && arr[i].rollSignList.length) { item = arr[i]; break; }
        }
    }
    if (!item) item = arr[0] || {};
    const list = Array.isArray(item.rollSignList) ? item.rollSignList : [];
    const day = mdDateKey();
    let today = null;
    for (let i = 0; i < list.length; i++) {
        const it = list[i] || {};
        if (it.isToday === true || String(it.signDate) === day) {
            if (!today || it.isToday === true) today = it;
            if (it.isToday === true) break;
        }
    }
    const status = today ? String(today.signStatus === undefined || today.signStatus === null ? "0" : today.signStatus) : "0";
    const totalRaw = item.totalScore;
    const total = totalRaw !== undefined && totalRaw !== null && totalRaw !== "" && isFinite(Number(totalRaw)) ? Number(totalRaw) : null;
    const detail = item.signStyleContentDetail && typeof item.signStyleContentDetail === "object" ? item.signStyleContentDetail : {};
    const daysRaw = detail.signedDays;
    const days = daysRaw !== undefined && daysRaw !== null && daysRaw !== "" && isFinite(Number(daysRaw)) ? Number(daysRaw) : null;
    const dayPrize = detail.daySignPrize && typeof detail.daySignPrize === "object" ? detail.daySignPrize : {};
    const prize = String(dayPrize.prizeName || dayPrize.points || "").trim();
    return {
        hasData: arr.length > 0,
        isLoad: item.isLoad !== false && arr.length > 0,
        signed: status === "3",
        status: status,
        total: total,
        days: days,
        prize: prize
    };
}

function mdSummary(info) {
    const lines = [];
    if (info && info.total !== null) lines.push("当前积分：" + info.total);
    if (info && info.days !== null) lines.push("已签到：" + info.days + " 天");
    return lines.join("\n");
}

async function mdRefreshToken(st) {
    const uid = String(st.uid || st.c4aUid || "");
    const key = String(st.refreshToken || st.sukey || "");
    if (!uid || !key) return false;
    try {
        const res = await mdPost("https://mcsp.midea.com/api/cms_bff/mcsp-uc-mvip-bff/app/login/refreshUcToken.do", {
            uid: uid,
            suKey: key,
            platformType: st.platformType || "WX_MVIP_MINI"
        }, st);
        const data = (res.json && res.json.data) || {};
        const token = String(data.ucAccessToken || "").trim();
        if (!token) return false;
        st.token = token;
        if (data.uid) st.uid = String(data.uid);
        if (data.sukey) st.sukey = String(data.sukey);
        if (data.ucRefreshToken) st.refreshToken = String(data.ucRefreshToken);
        const exp = Number(data.ucAccessTokenExpireTime);
        if (isFinite(exp) && exp > 0) st.expireAt = exp > 1e12 ? exp : exp * 1000;
        st.updatedAt = Date.now();
        mdSave(st);
        mdLog("登录凭据已更新");
        return true;
    } catch (e) {
        mdLog("CK 自动刷新失败：" + mdError(e));
        return false;
    }
}

function mdHandleExpired(st) {
    st.lastRunDate = mdDateKey();
    st.lastResult = "expired";
    mdSave(st);
}

async function mdTask() {
    const st = mdLoad();
    if (!st.token) {
        mdNotify("尚未获取登录凭据", "请检查 QL_MIDEA 中的 token");
        return;
    }
    const day = mdDateKey();
    mdLog("开始：token 长度=" + String(st.token).length);

    let initRes = null;
    for (let attempt = 0; attempt < 2; attempt++) {
        try {
            initRes = await mdPost(MD_INIT_URL, mdInitPayload(st), st);
        } catch (e) {
            mdNotify("签到失败", "网络请求失败：" + mdError(e));
            return;
        }
        mdLog("initData HTTP=" + initRes.status + " body=" + String(initRes.body || "").slice(0, 200));
        if (mdAuthFail(initRes.json)) {
            if (attempt === 0 && await mdRefreshToken(st)) continue;
            mdLog("登录已过期，自动刷新不可用");
            mdHandleExpired(st);
            return;
        }
        if (!initRes.json || mdCode(initRes.json) !== "000000") {
            mdNotify("签到失败", (mdCode(initRes.json) ? "错误码：" + mdCode(initRes.json) + "\n" : "") + (mdMsg(initRes.json) || ("HTTP " + initRes.status)));
            return;
        }
        if (!mdParseInit(initRes.json).isLoad) {
            if (attempt === 0 && await mdRefreshToken(st)) continue;
            mdLog("登录已过期，自动刷新不可用");
            mdHandleExpired(st);
            return;
        }
        break;
    }

    const before = mdParseInit(initRes.json);
    mdLog("状态：isLoad=" + before.isLoad + "，今日 signStatus=" + before.status + (before.signed ? "（已签到）" : "（未签到）") + "，积分=" + before.total + "，已签到=" + before.days + " 天");
    if (before.signed) {
        mdNotify("今日已签到", mdSummary(before) || "明日可继续签到");
        st.lastRunDate = day;
        st.lastResult = "signed";
        mdSave(st);
        return;
    }

    let signRes;
    try {
        signRes = await mdPost(MD_SIGN_URL, {
            restParams: { gameId: MD_GAME_ID, actvId: MD_ACTV_ID, rootCode: MD_ROOT_CODE, appCode: MD_APP_CODE }
        }, st);
    } catch (e) {
        mdNotify("签到失败", "签到请求失败：" + mdError(e));
        return;
    }
    mdLog("sign HTTP=" + signRes.status + " body=" + String(signRes.body || "").slice(0, 200));

    if (mdAuthFail(signRes.json)) {
        if (await mdRefreshToken(st)) {
            try {
                signRes = await mdPost(MD_SIGN_URL, {
                    restParams: { gameId: MD_GAME_ID, actvId: MD_ACTV_ID, rootCode: MD_ROOT_CODE, appCode: MD_APP_CODE }
                }, st);
            } catch (e) {
                mdNotify("签到失败", "签到请求失败：" + mdError(e));
                return;
            }
        } else {
            mdLog("登录已过期，自动刷新不可用");
            mdHandleExpired(st);
            return;
        }
    }
    if (!signRes.json || mdCode(signRes.json) !== "000000") {
        mdNotify("签到失败", (mdCode(signRes.json) ? "错误码：" + mdCode(signRes.json) + "\n" : "") + (mdMsg(signRes.json) || ("HTTP " + signRes.status)));
        return;
    }
    const sd = signRes.json.data && typeof signRes.json.data === "object" ? signRes.json.data : {};
    if (sd.result !== true) {
        const tip = String(sd.tips || mdMsg(signRes.json) || "").trim();
        mdNotify("签到未完成", tip ? "服务器返回：" + tip : "服务器未返回成功，请稍后再试");
        st.lastRunDate = day;
        st.lastResult = "fail";
        mdSave(st);
        return;
    }

    const reward = sd.dailyRewardInfo && typeof sd.dailyRewardInfo === "object" ? sd.dailyRewardInfo : {};
    const rewardTitle = String(reward.name || reward.prizeName || "").trim();
    const rewardPoints = reward.points !== undefined && reward.points !== null ? String(reward.points).trim() : "";
    let rewardName = rewardTitle;
    if (rewardPoints && rewardName.indexOf(rewardPoints) < 0) rewardName = rewardName ? rewardName + "（+" + rewardPoints + "积分）" : "+" + rewardPoints + "积分";
    let after = null;
    for (let i = 0; i < 3; i++) {
        try {
            await mdSleep(i === 0 ? 800 : 700);
            const recheck = await mdPost(MD_INIT_URL, mdInitPayload(st), st);
            if (recheck.json && mdCode(recheck.json) === "000000") {
                after = mdParseInit(recheck.json);
                if (after && after.signed) break;
            }
        } catch (e) {
            mdLog("复查失败：" + mdError(e));
        }
    }

    const lines = [];
    if (rewardName) lines.push("获得：" + rewardName);
    if (sd.consecutiveDays !== undefined && sd.consecutiveDays !== null) lines.push("连续签到：" + sd.consecutiveDays + " 天");
    if (after && after.total !== null) lines.push("当前积分：" + after.total);
    if (after && after.days !== null) lines.push("已签到：" + after.days + " 天");
    mdNotify("签到成功", lines.join("\n") || "签到完成");

    st.lastRunDate = day;
    st.lastSignDate = day;
    st.lastResult = "signed";
    st.lastReward = rewardName;
    mdSave(st);
}

const __surgeHasRequest = typeof $request !== "undefined" && !!$request;
const __surgeHasResponse = typeof $response !== "undefined" && !!$response;
if (__surgeMode() === "capture" && (__surgeHasRequest || __surgeHasResponse)) {
    if (__surgeCaptureEnabled()) {
        try {
            if (__surgeHasResponse) mdCaptureLogin();
            else mdCaptureRequest($request);
        } catch (e) { mdLog("CK 保存失败：" + mdError(e)); }
    }
    $done({});
} else {
    mdTask().catch(e => {
        mdLog("任务异常：" + mdError(e));
        mdNotify("签到异常", mdError(e));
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
