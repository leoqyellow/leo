/*
白帝订奶签到 · 青龙版
cron: 12 8 * * *
new Env('白帝订奶签到');

青龙环境变量  QL_BAIDI
取值位置  白帝订奶官方商城的首页或签到页，店铺编号 19208477。
必填内容  sid 对应本人白帝会话 Extra-Data 中的 sid 或 Cookie 中的 KDTWEAPPSESSIONID。
补充说明  只填该项的值。卫岗和白帝的登录凭据不能混用。checkinId 可省略。

变量值示例（只粘贴下一行 JSON，替换示例值，不加外层引号）
{"sid":"示例"}

已有 Surge 数据可用 baidi_milk_qx_v1。直接填该键保存的 JSON 对象，不要再套一层键名。
仅使用本人凭据。青龙不会自动同步手机数据，请在面板填写，勿将真实值写入脚本。
使用 Node.js 22 或更高版本。只需上传本文件，运行组件已内置。

原作 TG@ZenMoFiShi · ZenmoFeiShi/Qx baidi.js v1.0.1
https://github.com/ZenmoFeiShi/Qx
*/
const config = {"title": "白帝订奶签到", "env": "QL_BAIDI", "keys": ["baidi_milk_qx_v1"], "timeout": 120};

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
        var cur = bdReadState();
        var clean = {
            sid: st.sid || cur.sid || "",
            expiresAt: st.expiresAt || 0,
            nickname: st.nickname || cur.nickname || "",
            checkinId: st.checkinId || cur.checkinId || "",
            capturedAt: st.capturedAt || cur.capturedAt || 0,
            lastRefreshAt: st.lastRefreshAt || cur.lastRefreshAt || 0,
            lastCaptureNotifyAt: Math.max(st.lastCaptureNotifyAt || 0, cur.lastCaptureNotifyAt || 0)
        };
        $persistentStore.write(JSON.stringify(clean), BD_STORE_KEY);
    } catch (e) { console.log(BD_TITLE + " | 写入本地存储异常: " + e); }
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

function bdValidSid(v) {
    var s = String(v === undefined || v === null ? "" : v).replace(/^\s+|\s+$/g, "");
    if (s.length < 10) return "";
    var low = s.toLowerCase();
    if (low === "null" || low === "undefined") return "";
    return s;
}

function bdIsOurShop(url, headers) {
    try {
        var u = String(url || "");
        var hostMatch = u.match(/^https?:\/\/([^\/:?#]+)/i);
        var host = hostMatch ? hostMatch[1].toLowerCase() : "";
        var q = {};
        var qs = u.split("?")[1] || "";
        qs.split("&").forEach(function (kv) {
            if (!kv) return;
            var i = kv.indexOf("=");
            var k = i >= 0 ? kv.slice(0, i) : kv;
            var v = i >= 0 ? kv.slice(i + 1) : "";
            var dk = k, dv = v;
            try { dk = decodeURIComponent(k); dv = decodeURIComponent(v); } catch (e) {}
            q[dk] = dv;
        });
        var ref = String(bdHeader(headers, "Referer") || "");
        var mRef = ref.match(/servicewechat\.com\/([^\/]+)\//i);
        var refApp = mRef ? mRef[1] : "";
        if (refApp && refApp !== BD_APP_ID) return false;

        var kdtQ = String(q.kdt_id || q.kdtId || q.KDT_ID || "");
        var appQ = String(q.app_id || q.appId || q.APP_ID || "");
        if (kdtQ && kdtQ !== BD_KDT_ID) return false;
        if (appQ && appQ !== BD_APP_ID) return false;
        var storeCookie = String(bdHeader(headers,"Cookie") || "").match(/(?:^|;\s*)_kdt_id_=([^;]+)/);
        if (storeCookie && storeCookie[1] !== BD_KDT_ID) return false;
        if (host === "shop19400645.youzan.com" || host === "shop19400645.m.youzan.com") return true;
        if (host !== "h5.youzan.com" && host !== "h5.m.youzan.com") return false;
        if (refApp === BD_APP_ID || kdtQ === BD_KDT_ID || appQ === BD_APP_ID) return true;

        var ck = String(bdHeader(headers, "cookie") || "");
        var mK = ck.match(/(?:^|;\s*)_kdt_id_=(\d+)/);
        if (mK && mK[1] === BD_KDT_ID) return true;
        return false;
    } catch (e) {
        console.log(BD_TITLE + " | 店铺归属判断异常，已忽略本次捕获");
        return false;
    }
}

function bdCapture() {
    try {
        var reqH = ($request && $request.headers) || {};
        var url = String(($request && $request.url) || "");
        var shortPath = url.split("?")[0].replace(/^https?:\/\/[^\/]+/i, "");
        if (!bdIsOurShop(url, reqH)) {
            console.log(BD_TITLE + " | 捕获忽略：非白帝店铺归属 " + shortPath);
            bdDone({});
            return;
        }
        var sid = "";
        var rawExtra = bdHeader(reqH, "extra-data");
        if (rawExtra) {
            try {
                var ed = typeof rawExtra === "string" ? JSON.parse(rawExtra) : rawExtra;
                if (ed && ed.sid !== undefined && ed.sid !== null) sid = bdValidSid(ed.sid);
            } catch (e) {
                console.log(BD_TITLE + " | Extra-Data 解析失败，回退 Cookie 读取");
            }
        }
        if (!sid) {
            var ck = bdHeader(reqH, "cookie");
            if (ck) {
                var m = String(ck).match(/(?:^|;\s*)KDTWEAPPSESSIONID=([^;]+)/i);
                if (m) sid = bdValidSid(m[1]);
            }
        }
        if (!sid) {
            console.log(BD_TITLE + " | 命中规则但未提取到有效 sid（" + shortPath + "），已透传");
            bdDone({});
            return;
        }

        var st = bdReadState();
        var now = Date.now();
        var hadOld = !!bdValidSid(st.sid);
        var oldSid = st.sid || "";

        if (!hadOld) {
            st.sid = sid;
            st.capturedAt = now;
            st.expiresAt = 0;
            st.lastCaptureNotifyAt = now;
            bdWriteState(st);
            console.log(BD_TITLE + " | 首次捕获 sid 成功，已保存");
            bdNotify("登录凭据已保存", "已保存登录凭证\n每日定时签到会自动执行，CK 随每次运行自动续期");
        } else if (oldSid !== sid) {
            st.sid = sid;
            st.capturedAt = now;
            st.expiresAt = 0;
            if (now - (st.lastCaptureNotifyAt || 0) > 30000) {
                st.lastCaptureNotifyAt = now;
                bdWriteState(st);
                console.log(BD_TITLE + " | 捕获到新 sid，已替换并通知");
                bdNotify("登录凭据已更新", "检测到新的登录凭证，已自动替换本地 CK");
            } else {
                bdWriteState(st);
                console.log(BD_TITLE + " | 30 秒内连续轮换 sid，最新 sid 已静默保存");
            }
        } else {
            if (now - (st.lastCaptureNotifyAt || 0) > 60000) {
                var latest = bdReadState();
                if (now - (latest.lastCaptureNotifyAt || 0) > 60000) {
                    st.lastCaptureNotifyAt = now;
                    bdWriteState(st);
                    console.log(BD_TITLE + " | 确认本地 sid 一致有效，已发送已就绪确认");
                    bdNotify("登录凭据已就绪", "本地已保存相同登录凭证，无需重复抓取\n直接运行签到任务即可，CK 每日自动续期");
                } else {
                    console.log(BD_TITLE + " | 并发确认去重，本次静默透传");
                }
            } else {
                console.log(BD_TITLE + " | 相同 sid 60 秒冷却内，静默透传");
            }
        }
    } catch (e) {
        console.log(BD_TITLE + " | 捕获异常: " + e);
    }
    bdDone({});
}

async function bdRun() {
    var st = bdReadState();
    if (!st.sid) {
        bdNotify("尚未获取登录凭据", "请检查青龙变量 QL_BAIDI 的 sid");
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
        bdNotify("登录已过期", "请检查青龙变量 QL_BAIDI 的 sid");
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
            bdNotify("🚫 登录状态异常", "查询签到返回 " + (bMsg || bCode) + "\n请更新青龙变量 QL_BAIDI 的 sid");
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
                        bdNotify("登录已过期", "请检查青龙变量 QL_BAIDI 的 sid");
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
