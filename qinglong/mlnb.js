/*
茉莉奶白签到 · 青龙版
cron: 25 8,12,20 * * *
new Env('茉莉奶白签到');

青龙环境变量  QL_MLNB
取值位置  打开茉莉奶白小程序，查看本店会员业务请求。
必填内容  token 取请求头 Qm-User-Token 的值或登录响应中的 data.token。
补充说明  storeId 对应 store-id，默认 217777。activityId 可省略，运行时查询。

变量值示例（只粘贴下一行 JSON，替换示例值，不加外层引号）
{"token":"示例","storeId":"217777"}

已有 Surge 数据可用 mlnb_qx_state_v1。直接填该键保存的 JSON 对象，不要再套一层键名。
仅使用本人凭据。青龙不会自动同步手机数据，请在面板填写，勿将真实值写入脚本。
使用 Node.js 22 或更高版本。只需上传本文件，运行组件已内置。

原作 TG@ZenMoFiShi · ZenmoFeiShi/Qx mlnb.js v1.0.0
https://github.com/ZenmoFeiShi/Qx
*/
const config = {"title": "茉莉奶白签到", "env": "QL_MLNB", "keys": ["mlnb_qx_state_v1"], "timeout": 120};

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
const MLNB_NAME = "茉莉奶白";
const MLNB_KEY = "mlnb_qx_state_v1";
const MLNB_BASE = "https://webapi.qmai.cn/web";
const MLNB_APPID = "wx17102e91e70c9b9b";
const MLNB_STORE_ID = "217777";
const MLNB_DEFAULT_ACT = "1256313914410254337";
const MLNB_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 27_2_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.81(0x18005131) NetType/WIFI Language/zh_CN";
const MLNB_REFERER = "https://servicewechat.com/" + MLNB_APPID + "/172/page-frame.html";
const MLNB_CAP_NOTIFY_GAP = 10 * 60 * 1000;
let mlnbDoneCalled = false;

function mlnbDone(v) {
    if (mlnbDoneCalled) return;
    mlnbDoneCalled = true;
    if (typeof $done !== "function") return;
    if (v !== undefined) $done(v);
    else $done();
}

function mlnbLoad() {
    try {
        const raw = $persistentStore.read(MLNB_KEY);
        const o = raw ? JSON.parse(raw) : {};
        return (o && typeof o === "object") ? o : {};
    } catch (e) {
        return {};
    }
}

function mlnbSave(st) {
    const clean = {
        token: st.token || "",
        storeId: st.storeId || MLNB_STORE_ID,
        activityId: st.activityId || "",
        mobile: st.mobile || "",
        capturedAt: st.capturedAt || 0,
        lastCaptureNotifyAt: st.lastCaptureNotifyAt || 0,
        lastAuthNotifyDate: st.lastAuthNotifyDate || ""
    };
    try { $persistentStore.write(JSON.stringify(clean), MLNB_KEY); } catch (e) {}
}

function mlnbHdr(headers, name) {
    const h = headers || {};
    const keys = Object.keys(h);
    const target = String(name).toLowerCase();
    for (let i = 0; i < keys.length; i++) {
        if (String(keys[i]).toLowerCase() === target) return String(h[keys[i]] == null ? "" : h[keys[i]]);
    }
    return "";
}

function mlnbJson(text) {
    try { return JSON.parse(text || ""); } catch (e) { return null; }
}

function mlnbSleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function mlnbErrText(e) {
    if (!e) return "网络异常";
    if (typeof e === "string") return e.slice(0, 120);
    return String(e.message || e.error || "请求异常").slice(0, 120);
}

function mlnbCst() {
    const d = new Date(Date.now() + 8 * 3600 * 1000);
    const pad = n => (n < 10 ? "0" + n : String(n));
    return {
        day: d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate()),
        hm: pad(d.getUTCHours()) + ":" + pad(d.getUTCMinutes())
    };
}

function mlnbNotify(sub, body) {
    try { __surgeNotify(MLNB_NAME, sub || "", body || ""); } catch (e) {}
    console.log("[" + MLNB_NAME + "] " + (sub || "") + " | " + String(body || "").replace(/\n/g, " | "));
}

function mlnbOk(j) {
    return !!j && j.status === true && Number(j.code) === 0;
}

function mlnbIsAuthErr(j) {
    if (!j || typeof j !== "object") return false;
    const code = Number(j.code);
    if (code === 9001 || code === 100005 || code === 401 || code === 100104) return true;
    const msg = String(j.message || j.msg || "");
    return /登录超时|用户未登录|登录失效|登录过期|登录已过期|请重新登录|重新登录/.test(msg);
}

function mlnbMaskMobile(m) {
    const s = String(m || "").trim();
    if (/^1\d{10}$/.test(s)) return s.slice(0, 3) + "****" + s.slice(7);
    return s.length <= 20 ? s : "";
}

function mlnbShortName(r) {
    if (!r) return "";
    if (Number(r.rewardType) === 2) return "积分×" + Number(r.sendNum || 0);
    const nm = String(r.rewardName || "").replace(/^签到[·•:：]\s*/, "").trim();
    const n = Number(r.sendNum || 1);
    if (!nm) return "";
    return nm + (n > 1 ? "×" + n : "");
}

function mlnbRewardText(list) {
    if (!Array.isArray(list) || !list.length) return "";
    const out = [];
    for (let i = 0; i < list.length; i++) {
        const t = mlnbShortName(list[i]);
        if (t) out.push(t);
    }
    return out.join("、");
}

function mlnbExtractActivityId(raw) {
    if (!raw || typeof raw !== "string") return "";
    const hits = [];
    function walk(o, depth) {
        if (depth > 14 || o === null || o === undefined) return;
        if (typeof o === "string") {
            const t = o.trim();
            if (t.charAt(0) === "{" || t.charAt(0) === "[") {
                try { walk(JSON.parse(t), depth + 1); } catch (e) {}
            }
            return;
        }
        if (Array.isArray(o)) {
            for (let i = 0; i < o.length; i++) walk(o[i], depth + 1);
            return;
        }
        if (typeof o === "object") {
            if (typeof o.link === "string" && o.link.indexOf("checkin") !== -1) {
                const m = o.link.match(/[?&]activityId=(\d+)/);
                if (m) {
                    const score = (o.linkType === "newCheckIn" ? 10 : 0) + (o.link.indexOf("checkin/index") !== -1 ? 2 : 0);
                    hits.push({ id: m[1], score: score });
                }
            }
            for (const k in o) {
                if (Object.prototype.hasOwnProperty.call(o, k)) walk(o[k], depth + 1);
            }
        }
    }
    try { walk(JSON.parse(raw), 0); } catch (e) { walk(raw, 0); }
    if (hits.length) {
        hits.sort((a, b) => b.score - a.score);
        return hits[0].id;
    }
    const m2 = raw.match(/checkin[^"'\s]*?activityId[=\\:"%]+(\d{10,})/);
    return m2 ? m2[1] : "";
}

function mlnbQueryAppid(url) {
    const m = String(url || "").match(/[?&]appid=([^&#]+)/i);
    if (!m) return "";
    try { return decodeURIComponent(m[1]); } catch (e) { return m[1]; }
}

function mlnbRefAppid(headers) {
    const m = mlnbHdr(headers, "Referer").match(/servicewechat\.com\/(wx[0-9a-z]+)\//i);
    return m ? m[1] : "";
}

function mlnbBrandMatchReq(headers, body, url) {
    const b = mlnbJson(body) || {};
    const refA = mlnbRefAppid(headers);
    const appid = refA || String(b.appid || "") || mlnbQueryAppid(url);
    if (appid) return appid === MLNB_APPID;
    const sid = mlnbHdr(headers, "store-id") || String(b.storeId || "");
    if (sid !== MLNB_STORE_ID) return false;
    return !/(?:common-info|\/mall-apiserver\/)/.test(String(url || ""));
}

function mlnbStoreToken(token, extra) {
    const tok = String(token || "").trim();
    if (tok.length < 20) return;
    const st = mlnbLoad();
    const had = !!st.token;
    const changed = tok !== st.token;
    st.storeId = MLNB_STORE_ID;
    if (extra && extra.mobile) st.mobile = String(extra.mobile);
    if (changed) {
        st.token = tok;
        st.capturedAt = Date.now();
        st.lastAuthNotifyDate = "";
    }
    const now = Date.now();
    if (changed && now - Number(st.lastCaptureNotifyAt || 0) > MLNB_CAP_NOTIFY_GAP) {
        st.lastCaptureNotifyAt = now;
        mlnbSave(st);
        mlnbNotify(had ? "登录凭据已更新" : "登录凭据已保存", (st.mobile ? st.mobile + " · " : "") + "登录态已自动保存");
    } else {
        mlnbSave(st);
    }
    console.log("[茉莉奶白] CK " + (changed ? "已更新" : "未变化") + "（长度 " + tok.length + "）");
}

function mlnbCaptureRequest() {
    const url = String(($request && $request.url) || "");
    if (url.indexOf("/account-center/oauth/") !== -1) return;
    const headers = $request.headers || {};
    if (!mlnbBrandMatchReq(headers, $request.body || "", url)) return;
    const tok = mlnbHdr(headers, "Qm-User-Token");
    const sid = mlnbHdr(headers, "store-id");
    if (tok) mlnbStoreToken(tok, sid ? { storeId: sid } : null);
}

function mlnbCaptureLogin() {
    const headers = ($request && $request.headers) || {};
    const refA = mlnbRefAppid(headers);
    const reqB = mlnbJson(($request && $request.body) || "") || {};
    const reqAppid = refA || String(reqB.appid || "") || mlnbQueryAppid($request && $request.url);
    if (reqAppid && reqAppid !== MLNB_APPID) return;
    const j = mlnbJson($response && $response.body);
    if (!j || typeof j !== "object" || !j.data || typeof j.data !== "object") return;
    const d = j.data;
    const lt = d.loginToken && typeof d.loginToken === "object" ? d.loginToken : null;
    const tok = d.token || (lt && lt.token) || (d.data && d.data.token) || d.access_token || "";
    if (!tok || typeof tok !== "string") return;
    const storeObj = d.store || (lt && lt.store) || {};
    const sid = storeObj && storeObj.id != null ? String(storeObj.id) : "";
    const sname = storeObj && storeObj.name ? String(storeObj.name) : "";
    if (sid !== MLNB_STORE_ID && reqAppid !== MLNB_APPID && sname.indexOf("茉莉奶白") === -1) return;
    const uobj = d.user || (lt && lt.user) || {};
    const mobile = mlnbMaskMobile(d.purePhoneNumber || d.mobile || d.phoneNumber || uobj.mobile || "");
    mlnbStoreToken(tok, {
        storeId: sid && sid === MLNB_STORE_ID ? sid : (sid || undefined),
        mobile: mobile || undefined
    });
}

async function mlnbReq(st, method, path, body) {
    const headers = {
        "Accept": "v=1.0",
        "content-type": "application/json",
        "Qm-From": "wechat",
        "Qm-From-Type": "catering",
        "store-id": String(st.storeId || MLNB_STORE_ID),
        "Qm-User-Token": String(st.token || ""),
        "Accept-Language": "zh-CN",
        "User-Agent": MLNB_UA,
        "Referer": MLNB_REFERER
    };
    const opts = {
        url: MLNB_BASE + path,
        method: method,
        headers: headers
    };
    if (body !== null && body !== undefined && method !== "GET") opts.body = JSON.stringify(body);
    let lastErr = null;
    for (let attempt = 0; attempt < 2; attempt++) {
        try {
            const res = await __surgeFetch(opts);
            if (!res || res.statusCode < 200 || res.statusCode >= 300) {
                throw new Error("HTTP " + (res && res.statusCode));
            }
            const j = mlnbJson(res.body);
            if (!j || typeof j !== "object") throw new Error("响应非 JSON");
            return j;
        } catch (e) {
            lastErr = e;
            if (attempt === 0) await mlnbSleep(1200);
        }
    }
    throw new Error(mlnbErrText(lastErr));
}

function mlnbAuthFailNotify(st) {
    const fresh = mlnbLoad();
    const day = mlnbCst().day;
    const useSt = fresh.token ? fresh : st;
    if (useSt.lastAuthNotifyDate === day) {
        console.log("[茉莉奶白] CK 仍失效（今日已提醒）");
        return;
    }
    useSt.lastAuthNotifyDate = day;
    mlnbSave(useSt);
    mlnbNotify("登录已过期", (useSt.mobile ? useSt.mobile + " · " : "") + "请重新进入茉莉奶白小程序，再更新青龙变量 QL_MLNB。");
}

async function mlnbStatsChecked(st, actId) {
    let r = null;
    let netErr = "";
    try {
        r = await mlnbReq(st, "POST", "/cmk-center/sign/userSignStatistics", { activityId: actId, appid: MLNB_APPID });
    } catch (e) {
        netErr = mlnbErrText(e);
    }
    if (mlnbIsAuthErr(r)) {
        const fresh = mlnbLoad();
        if (fresh.token && fresh.token !== st.token) {
            st.token = fresh.token;
            st.storeId = fresh.storeId || st.storeId;
            try {
                r = await mlnbReq(st, "POST", "/cmk-center/sign/userSignStatistics", { activityId: actId, appid: MLNB_APPID });
                netErr = "";
            } catch (e) {
                netErr = mlnbErrText(e);
            }
        }
    }
    return { r: r, netErr: netErr, st: st };
}

async function mlnbRunTask() {
    let st = mlnbLoad();
    if (!st.token) {
        mlnbNotify("尚未获取登录凭据", "打开茉莉奶白小程序，再更新青龙变量 QL_MLNB。");
        return;
    }
    const today = mlnbCst().day;
    let actId = st.activityId || MLNB_DEFAULT_ACT;

    try {
        const cfg = await mlnbReq(st, "POST", "/account-center/design/config-profile", {
            app: 1,
            type: "catering.personalserviceV2",
            appid: MLNB_APPID
        });
        if (mlnbIsAuthErr(cfg)) {
            mlnbAuthFailNotify(st);
            return;
        }
        if (cfg && cfg.data && typeof cfg.data.value === "string") {
            const found = mlnbExtractActivityId(cfg.data.value);
            if (found) {
                actId = found;
                st.activityId = found;
                mlnbSave(st);
            }
        }
    } catch (e) {
        console.log("[茉莉奶白] 活动配置刷新跳过：" + mlnbErrText(e));
    }

    let sr = await mlnbStatsChecked(st, actId);
    st = sr.st;
    let stats = sr.r;
    if (mlnbIsAuthErr(stats)) {
        mlnbAuthFailNotify(st);
        return;
    }
    if (!mlnbOk(stats)) {
        mlnbNotify("签到异常", "状态查询失败：" + (stats && stats.message ? stats.message : (sr.netErr || "未知错误")));
        return;
    }

    const before = stats.data || {};
    const wasAlready = Number(before.signStatus) === 1;
    let already = wasAlready;
    let signedNow = false;
    let signFailMsg = "";
    let signRewards = [];

    if (!already) {
        await mlnbSleep(500);
        let act = null;
        let actNetErr = "";
        try {
            act = await mlnbReq(st, "POST", "/cmk-center/sign/takePartInSign", {
                activityId: actId,
                storeId: String(st.storeId || MLNB_STORE_ID),
                appid: MLNB_APPID
            });
        } catch (e) {
            actNetErr = mlnbErrText(e);
        }
        if (mlnbIsAuthErr(act)) {
            const fresh = mlnbLoad();
            if (fresh.token && fresh.token !== st.token) {
                st.token = fresh.token;
                try {
                    act = await mlnbReq(st, "POST", "/cmk-center/sign/takePartInSign", {
                        activityId: actId,
                        storeId: String(st.storeId || MLNB_STORE_ID),
                        appid: MLNB_APPID
                    });
                } catch (e) {
                    act = null;
                    actNetErr = mlnbErrText(e);
                }
            }
            if (mlnbIsAuthErr(act)) {
                mlnbAuthFailNotify(st);
                return;
            }
        }
        if (mlnbOk(act)) {
            signedNow = true;
            signRewards = (act.data && Array.isArray(act.data.rewardDetailList)) ? act.data.rewardDetailList : [];
        } else if (act && /已签|已经签|重复/.test(String(act.message || ""))) {
            already = true;
        } else {
            signFailMsg = act ? String(act.message || ("code " + act.code)) : (actNetErr || "请求失败");
        }
        await mlnbSleep(600);
        const afterSr = await mlnbStatsChecked(st, actId);
        if (mlnbOk(afterSr.r)) stats = afterSr.r;
        else if (mlnbIsAuthErr(afterSr.r)) {
            mlnbAuthFailNotify(afterSr.st);
            return;
        }
    }

    const after = (stats && stats.data) ? stats.data : before;
    const signedOk = Number(after.signStatus) === 1 || signedNow;
    const days = Number(after.signDays || before.signDays || 0);
    const rw0 = Array.isArray(after.rewardList) && after.rewardList.length ? after.rewardList[0] : null;
    const calcType = Number(rw0 && rw0.signCalculateType || 2);
    const calcLabel = calcType === 1 || calcType === 3 ? "连续" : "累计";

    let mobile = st.mobile || "";
    if (!mobile) {
        try {
            const info = await mlnbReq(st, "POST", "/account-center/crm/query-person-info", { appid: MLNB_APPID });
            if (mlnbOk(info) && info.data && info.data.mobilePhone) {
                mobile = mlnbMaskMobile(info.data.mobilePhone);
                st.mobile = mobile;
                mlnbSave(st);
            }
        } catch (e) {}
    }

    let todayIssued = [];
    try {
        const rw = await mlnbReq(st, "POST", "/cmk-center/sign/userReward", {
            activityId: actId,
            pageNo: 1,
            pageSize: 30,
            appid: MLNB_APPID
        });
        if (mlnbOk(rw) && rw.data && Array.isArray(rw.data.list)) {
            const seen = {};
            for (let i = 0; i < rw.data.list.length; i++) {
                const it = rw.data.list[i];
                if (!it || String(it.date || "").slice(0, 10) !== today) continue;
                const nm = mlnbShortName(it);
                if (nm && !seen[nm]) {
                    seen[nm] = true;
                    todayIssued.push(nm);
                }
            }
        }
    } catch (e) {}

    let pointsText = "";
    try {
        const pr = await mlnbReq(st, "GET", "/cmk-center/common/getCrmAvailablePoints?appid=" + MLNB_APPID, null);
        if (pr && pr.data !== null && pr.data !== undefined && typeof pr.data !== "object" && isFinite(Number(pr.data))) {
            pointsText = String(Math.round(Number(pr.data) * 100) / 100);
        }
    } catch (e) {}

    let sub = "";
    if (signedOk && signedNow) sub = "签到成功";
    else if (signedOk) sub = "今日已签到";
    else sub = "签到未完成";
    if (signedOk) sub += " · " + calcLabel + " " + days + " 天";

    const lines = [];
    if (mobile) lines.push("账号：" + mobile);
    if (signFailMsg && !signedOk) lines.push("签到结果：失败（" + signFailMsg.slice(0, 80) + "）");
    else if (signedOk && signedNow) lines.push("签到结果：签到成功");
    else if (signedOk) lines.push("签到结果：今日已签到");

    const signGain = mlnbRewardText(signRewards);
    if (signGain) lines.push("本次获得：" + signGain);
    else if (todayIssued.length) lines.push("今日已领：" + todayIssued.join("、"));

    const milestones = Array.isArray(after.rewardList) ? after.rewardList : [];
    if (milestones.length) {
        const got = milestones.filter(m => Number(m.attain) === 1);
        if (got.length === milestones.length) {
            lines.push("天数奖励：全部 " + milestones.length + " 档已领完");
        } else {
            const gotNums = got.map(m => String(m.signNum) + "天");
            lines.push("天数奖励：已领 " + got.length + "/" + milestones.length + " 档" + (gotNums.length ? "（" + gotNums.join("、") + "）" : ""));
            const nextArr = (Array.isArray(after.nextRewardList) && after.nextRewardList.length) ? after.nextRewardList : milestones.filter(m => Number(m.attain) !== 1);
            const nxt = nextArr[0];
            if (nxt) {
                const nNames = mlnbRewardText(nxt.rewardList) || "阶梯好礼";
                const nd = Number(after.nextSignDays);
                const ndText = isFinite(nd) && nd > 0 ? "（还差 " + nd + " 天）" : "";
                lines.push("下一档奖励：" + nxt.signNum + "天档 " + nNames + ndText);
            }
        }
    }

    const tail = [];
    if (pointsText !== "") tail.push("当前积分 " + pointsText);
    tail.push("CK 状态正常");
    lines.push(tail.join(" · "));

    mlnbNotify(sub, lines.join("\n"));
}

if ((__surgeHasRequest() || __surgeHasResponse()) && (!__surgeCaptureEnabled() || !__surgeHasRequest())) {
    mlnbDone({});
} else if (__surgeHasResponse()) {
    try { mlnbCaptureLogin(); } catch (e) { console.log("[茉莉奶白] 登录捕获异常：" + mlnbErrText(e)); }
    mlnbDone({});
} else if (typeof $request !== "undefined" && $request) {
    try { mlnbCaptureRequest(); } catch (e) { console.log("[茉莉奶白] CK 捕获异常：" + mlnbErrText(e)); }
    mlnbDone({});
} else {
    mlnbRunTask().catch(function (e) {
        mlnbNotify("签到异常", mlnbErrText(e));
    }).then(function () {
        mlnbDone();
    }, function () {
        mlnbDone();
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
