/*
白帝订奶签到 · Surge 版
原作 TG@ZenMoFiShi · ZenmoFeiShi/Qx baidi.js v1.0.0
https://github.com/ZenmoFeiShi/Qx
安装同目录的 baidi.sgmodule。进入白帝订奶官方商城小程序首页或签到页，自动签到并核对 30 天奖励。
*/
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
var BD_TITLE = "白帝订奶官方商城";
var BD_STORE_KEY = "baidi_milk_qx_v1";
var BD_KDT_ID = "19208477";
var BD_APP_ID = "wxa1dd37e8fb080d9a";
var BD_DEFAULT_CID = "3145151";
var BD_H5 = "https://h5.youzan.com";
var BD_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 27_2_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.81(0x18005131) NetType/WIFI Language/zh_CN";
var BD_REFERER = "https://servicewechat.com/" + BD_APP_ID + "/204/page-frame.html";
var bdDoneCalled = false;

function bdDone(v) {
    if (bdDoneCalled) return;
    bdDoneCalled = true;
    if (typeof $done === "function") {
        if (v !== undefined) $done(v);
        else $done();
    }
}

function bdNotify(sub, body) {
    var s = sub || "";
    var m = body || "";
    try { console.log(BD_TITLE + " | " + s + "\n" + m); } catch (e) {}
    try { __surgeNotify(BD_TITLE, s, m); } catch (e2) { console.log(BD_TITLE + " notify failed: " + e2); }
}

function bdReadState() {
    try {
        var s = $persistentStore.read(BD_STORE_KEY);
        if (!s) return {};
        var o = JSON.parse(s);
        return (o && typeof o === "object") ? o : {};
    } catch (e) { console.log(BD_TITLE + " 读取本地存储异常"); return {}; }
}

function bdWriteState(st) {
    try {
        var clean = {
            sid: st.sid || "",
            expiresAt: st.expiresAt || 0,
            nickname: st.nickname || "",
            checkinId: st.checkinId || "",
            capturedAt: st.capturedAt || 0,
            lastRefreshAt: st.lastRefreshAt || 0,
            lastCaptureNotifyAt: st.lastCaptureNotifyAt || 0
        };
        $persistentStore.write(JSON.stringify(clean), BD_STORE_KEY);
    } catch (e) { console.log(BD_TITLE + " 写入本地存储异常"); }
}

function bdHeader(headers, name) {
    if (!headers) return null;
    var keys = Object.keys(headers);
    var low = name.toLowerCase();
    for (var i = 0; i < keys.length; i++) {
        if (keys[i].toLowerCase() === low) return headers[keys[i]];
    }
    return null;
}

function bdCookieList(raw) {
    if (!raw) return [];
    if (Array.isArray(raw)) return raw.map(function (x) { return String(x || ""); });
    return String(raw).split(/,(?=\s*[A-Za-z][A-Za-z0-9_\-]*=)/);
}

function bdParseSetCookieSid(headers) {
    var list = bdCookieList(bdHeader(headers, "set-cookie"));
    for (var i = 0; i < list.length; i++) {
        var sc = String(list[i] || "");
        if (!/(?:^|;\s*)KDTWEAPPSESSIONID=/i.test(sc)) continue;
        var m = sc.match(/(?:^|;\s*)KDTWEAPPSESSIONID=([^;]+)/i);
        if (!m) continue;
        var sid = m[1].trim();
        var expMs = 0;
        var em = sc.match(/(?:^|;\s*)expires=([^;]+)/i);
        if (em) {
            var t = Date.parse(em[1].trim());
            if (!isNaN(t)) expMs = t;
        }
        return { sid: sid, expiresAt: expMs };
    }
    return null;
}

function bdApplyRenewal(headers, st, allowNewSid) {
    var sc = bdParseSetCookieSid(headers);
    if (!sc || !sc.sid) return false;
    var changed = false;
    if (allowNewSid && sc.sid !== st.sid) {
        st.sid = sc.sid;
        changed = true;
    }
    if (sc.expiresAt && sc.expiresAt !== st.expiresAt && (allowNewSid || sc.sid === st.sid)) {
        st.expiresAt = sc.expiresAt;
        st.lastRefreshAt = Date.now();
        changed = true;
    }
    return changed;
}

function bdQuery(params) {
    var arr = [];
    for (var k in params) {
        if (Object.prototype.hasOwnProperty.call(params, k) && params[k] !== undefined && params[k] !== null) {
            arr.push(encodeURIComponent(k) + "=" + encodeURIComponent(String(params[k])));
        }
    }
    return arr.length ? "?" + arr.join("&") : "";
}

function bdFetchJson(path, params, st, allowNewSid) {
    var base = { app_id: BD_APP_ID, kdt_id: BD_KDT_ID };
    if (params) {
        for (var k in params) {
            if (Object.prototype.hasOwnProperty.call(params, k)) base[k] = params[k];
        }
    }
    var headers = {
        "Content-Type": "application/json",
        "Accept": "application/json, text/plain, */*",
        "User-Agent": BD_UA,
        "Referer": BD_REFERER,
        "Extra-Data": JSON.stringify({
            is_weapp: 1,
            sid: st.sid || "",
            version: "2.251.7.101",
            client: "weapp",
            bizEnv: "wsc"
        }),
        "Cookie": "KDTWEAPPSESSIONID=" + (st.sid || "") + "; _kdt_id_=" + BD_KDT_ID
    };
    var req = { url: BD_H5 + path + bdQuery(base), method: "GET", headers: headers };
    var timer = null;
    var timeoutP = new Promise(function (resolve) {
        timer = setTimeout(function () { resolve(null); }, 15000);
    });
    var fetchP = __surgeFetch(req).then(function (r) {
        var j = null;
        try { j = JSON.parse((r && r.body) || ""); } catch (e) {}
        return { statusCode: r ? r.statusCode : 0, headers: r ? r.headers : null, json: j };
    }, function () { return null; });
    return Promise.race([fetchP, timeoutP]).then(function (out) {
        if (timer) clearTimeout(timer);
        if (out && out.headers) bdApplyRenewal(out.headers, st, !!allowNewSid);
        return out;
    });
}

function bdSleep(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
}

function bdCheckSession(st) {
    return bdFetchJson("/wscaccount/api/authorize/data.json", {
        appId: BD_APP_ID,
        kdtId: BD_KDT_ID,
        secure: "1"
    }, st, false).then(function (res) {
        if (!res || !res.json) return { netFail: true, hasLogin: false };
        var ui = res.json.data && res.json.data.userInfo;
        var ok = !!(ui && ui.hasLogin === true);
        if (ok) {
            bdApplyRenewal(res.headers, st, true);
            if (ui.nickname) st.nickname = String(ui.nickname);
        }
        return { netFail: false, hasLogin: ok };
    });
}

function bdPrizeText(prize) {
    if (!Array.isArray(prize) || !prize.length) return "奖励";
    var out = [];
    for (var i = 0; i < prize.length; i++) {
        var p = prize[i] || {};
        var d = p.desc;
        var s = "";
        if (d && typeof d === "object") {
            if (p.type === "bonus") {
                s = (d.left || "") + (d.right || "");
            } else {
                s = (d.left || "") + (d.middle !== undefined && d.middle !== null ? String(d.middle) : "") + (d.right || "");
            }
        } else if (typeof d === "string") {
            s = d;
        }
        if (!s && p.descText) s = String(p.descText);
        if (s) out.push(s);
    }
    return out.length ? out.join("、") : "奖励";
}

function bdIsGranted(r) {
    if (!r) return false;
    return r.fetched === true || (!!r.receivedMark && r.receivedMark !== "0") || r.fetched === 1 || r.fetched === "1";
}

function bdFormatDay(ts) {
    if (!ts) return "";
    try {
        return new Date(ts + 8 * 3600 * 1000).toISOString().slice(0, 10);
    } catch (e) { return ""; }
}

function bdRewardLines(before, after) {
    var lines = [];
    var bList = (before && before.rewards) || [];
    var aList = (after && after.rewards) || [];
    var days = (after && typeof after.continuesDay === "number") ? after.continuesDay : 0;
    if (!aList.length) {
        lines.push("连签天数奖励：未配置档位");
        return lines;
    }
    for (var i = 0; i < aList.length; i++) {
        var r = aList[i] || {};
        var dur = Number(r.duration) || 0;
        var pt = bdPrizeText(r.prize);
        var bR = null;
        for (var j = 0; j < bList.length; j++) {
            if (String(bList[j].duration) === String(r.duration)) { bR = bList[j]; break; }
        }
        var grantedNow = bdIsGranted(r);
        var grantedBefore = bdIsGranted(bR);
        var tag = "连签" + dur + "天档";
        if (r.sendFailInfo) {
            lines.push("连签奖励[" + tag + "]：发放失败 ⚠️ " + r.sendFailInfo + "（" + pt + "）");
        } else if (grantedNow && !grantedBefore) {
            lines.push("连签奖励[" + tag + "]：本次已自动领取到账 ✅ " + pt);
        } else if (grantedNow) {
            lines.push("连签奖励[" + tag + "]：已领取 ✅ " + pt);
        } else if (days >= dur && dur > 0) {
            lines.push("连签奖励[" + tag + "]：已达连签天数，待系统发放确认（" + pt + "）");
        } else {
            lines.push("连签奖励[" + tag + "]：进度 " + days + "/" + dur + " 天，满 " + dur + " 天自动发 " + pt);
        }
    }
    return lines;
}

function bdIsOurShop(url, headers) {
    try {
        var u = String(url || "");
        var q = {};
        var qs = u.split("?")[1] || "";
        qs.split("&").forEach(function (kv) {
            if (!kv) return;
            var i = kv.indexOf("=");
            var k = i >= 0 ? kv.slice(0, i) : kv;
            var v = i >= 0 ? kv.slice(i + 1) : "";
            try { q[decodeURIComponent(k)] = decodeURIComponent(v); } catch (e) { q[k] = v; }
        });
        var ref = String(bdHeader(headers, "Referer") || "");
        var mRef = ref.match(/servicewechat\.com\/([^\/]+)\//i);
        if (mRef && mRef[1] !== BD_APP_ID) return false;
        var apps = [q.app_id, q.appId].filter(Boolean);
        var stores = [q.kdt_id, q.kdtId].filter(Boolean);
        var shop = String(bdHeader(headers,"Cookie") || "").match(/(?:^|;\s*)_kdt_id_=([^;]+)/);
        if (shop && shop[1] !== BD_KDT_ID) return false;
        if (apps.some(x => x !== BD_APP_ID) || stores.some(x => x !== BD_KDT_ID)) return false;
        return apps.length + stores.length > 0;
    } catch (e) {
        return false;
    }
}

function bdCapture() {
    try {
        var reqH = ($request && $request.headers) || {};
        if (!bdIsOurShop($request && $request.url, reqH)) {
            console.log(BD_TITLE + " 捕获忽略：非白帝店铺参数");
            bdDone({});
            return;
        }
        var sid = "";
        var rawExtra = bdHeader(reqH, "extra-data");
        if (rawExtra) {
            try {
                var ed = typeof rawExtra === "string" ? JSON.parse(rawExtra) : rawExtra;
                if (ed && ed.sid) sid = String(ed.sid);
            } catch (e) {}
        }
        if (!sid) {
            var ck = bdHeader(reqH, "cookie");
            if (ck) {
                var m = String(ck).match(/(?:^|;\s*)KDTWEAPPSESSIONID=([^;]+)/i);
                if (m) sid = m[1].trim();
            }
        }
        if (sid && sid.length >= 10) {
            var st = bdReadState();
            var hadOld = !!st.sid;
            var oldNotifyAt = st.lastCaptureNotifyAt || 0;
            if (st.sid !== sid) {
                st.sid = sid;
                st.capturedAt = Date.now();
                st.expiresAt = 0;
                var now = Date.now();
                if (!hadOld) {
                    st.lastCaptureNotifyAt = now;
                    bdWriteState(st);
                    bdNotify("登录凭据已保存", "每天自动签到并尝试续期");
                } else if (now - oldNotifyAt > 30000) {
                    st.lastCaptureNotifyAt = now;
                    bdWriteState(st);
                    bdNotify("登录凭据已更新", "之后将使用新凭据签到");
                } else {
                    bdWriteState(st);
                }
            }
        }
    } catch (e) {
        console.log(BD_TITLE + " 捕获异常: " + e);
    }
    bdDone({});
}

async function bdRun() {
    var st = bdReadState();
    if (!st.sid) {
        bdNotify("尚未获取登录凭据", "请打开白帝订奶官方商城首页或签到页，更新登录凭据");
        return;
    }
    var sess = await bdCheckSession(st);
    if (sess.netFail) {
        bdWriteState(st);
        bdNotify("⚠️ 网络异常", "登录状态查询超时或失败，请稍后手动运行一次或等下次定时执行");
        return;
    }
    if (!sess.hasLogin) {
        bdWriteState(st);
        bdNotify("登录已过期", "请打开白帝订奶官方商城首页或签到页，更新登录凭据");
        return;
    }

    var infoRes = await bdFetchJson("/wscump/checkin/check-in-info.json", {}, st, true);
    var checkinId = (infoRes && infoRes.json && infoRes.json.data && (infoRes.json.data.checkInId || infoRes.json.data.checkinId)) || st.checkinId || BD_DEFAULT_CID;
    st.checkinId = String(checkinId);

    var bRes = await bdFetchJson("/wscump/checkin/get_activity_by_yzuid_v2.json", { checkinId: checkinId }, st, true);
    if (!bRes || !bRes.json) {
        bdWriteState(st);
        bdNotify("⚠️ 状态查询失败", "签到活动查询网络异常，请稍后重试");
        return;
    }
    if (bRes.json.code !== 0 || !bRes.json.data) {
        bdWriteState(st);
        var bCode = bRes.json.code;
        var bMsg = bRes.json.msg || "";
        if (bCode === 1000000002 || /userId|登录|授权/.test(String(bMsg))) {
            bdNotify("🚫 登录状态异常", "查询签到返回 " + (bMsg || bCode) + "\n请重新进入小程序签到页一次以刷新 CK");
        } else {
            bdNotify("❌ 状态查询失败", (bMsg || ("code=" + bCode)));
        }
        return;
    }

    var before = bRes.json.data;
    if (before.isOpen === false) {
        bdWriteState(st);
        bdNotify("ℹ️ 签到活动未开放", "当前店铺签到活动已关闭或未开始");
        return;
    }

    var already = !!before.isCheckin;
    var signedNow = false;
    var failText = "";
    var gains = [];

    if (!already) {
        await bdSleep(600);
        var cRes = await bdFetchJson("/wscump/checkin/checkinV2.json", {
            checkinId: checkinId,
            kdt_id: BD_KDT_ID,
            utcOffsetMinutes: -480
        }, st, true);
        if (!cRes || !cRes.json) {
            failText = "签到请求网络异常，未确认结果";
        } else {
            var cj = cRes.json;
            var cd = cj.data || {};
            var cmsg = String(cj.msg || cd.desc || "");
            if (cj.code === 0 && cd.success === true) {
                signedNow = true;
                var list = Array.isArray(cd.list) ? cd.list : [];
                for (var i = 0; i < list.length; i++) {
                    var it = list[i] || {};
                    var infos = it.infos || {};
                    var t = infos.title || infos.copyWriting || "";
                    if (t && it.isSuccess !== false) {
                        if (it.times && Number(it.times) > 1) t += "×" + it.times;
                        gains.push(String(t));
                    }
                }
            } else if (cj.code === 1000030071 || /已签|已经签|签到过|重复/.test(cmsg)) {
                already = true;
            } else {
                if (cj.code === 1000000002 || /userId must be/i.test(cmsg)) {
                    var recheck = await bdCheckSession(st);
                    if (!recheck.netFail && !recheck.hasLogin) {
                        bdWriteState(st);
                        bdNotify("登录已过期", "请打开白帝订奶官方商城首页或签到页，更新登录凭据");
                        return;
                    }
                    failText = /未授权|未注册|绑定手机|手机号/.test(cmsg) ? cmsg : "未注册会员或未授权手机号（请在小程序内授权一次）";
                } else {
                    failText = cmsg || ("签到返回异常 code=" + cj.code + (cd.desc ? " " + cd.desc : ""));
                }
            }
        }
    }

    await bdSleep(800);
    var aRes = await bdFetchJson("/wscump/checkin/get_activity_by_yzuid_v2.json", { checkinId: checkinId }, st, true);
    var after = (aRes && aRes.json && aRes.json.code === 0 && aRes.json.data) ? aRes.json.data : null;
    if (!after) after = before;

    bdWriteState(st);

    var days = (typeof after.continuesDay === "number") ? after.continuesDay : null;
    var sub = "";
    if (signedNow) sub = "✅ 签到成功" + (days !== null ? " · 连签 " + days + " 天" : "");
    else if (already) sub = "✨ 今日已签到" + (days !== null ? " · 连签 " + days + " 天" : "");
    else sub = "❌ 签到失败";

    var lines = [];
    lines.push("账号：" + (st.nickname || "有赞会员"));
    if (failText) lines.push("签到结果：" + failText);
    else if (signedNow) lines.push("签到奖励：" + (gains.length ? gains.join("、") : "已发放"));
    else lines.push("签到奖励：今日已领取");

    var rLines = bdRewardLines(before, after);
    for (var k = 0; k < rLines.length; k++) lines.push(rLines[k]);

    if (st.expiresAt) lines.push("CK 续期：已自动刷新，有效期至 " + bdFormatDay(st.expiresAt));
    else lines.push("CK 状态：有效（已自动续期保持）");

    bdNotify(sub, lines.join("\n"));
}

if ((__surgeHasRequest() || __surgeHasResponse()) && (!__surgeCaptureEnabled() || !__surgeHasRequest())) {
    bdDone({});
} else if (__surgeHasRequest()) {
    bdCapture();
} else {
    var bdStartAt = Date.now();
    console.log(BD_TITLE + " 开始执行签到任务");
    Promise.resolve().then(bdRun).then(function () {
        console.log(BD_TITLE + " 任务结束，耗时 " + (Date.now() - bdStartAt) + " ms");
        bdDone();
    }, function (err) {
        bdNotify("❌ 脚本异常", String((err && err.message) || err).slice(0, 200));
        bdDone();
    });
}
