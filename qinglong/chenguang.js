/*
晨光牛奶新鲜订签到 · 青龙版
cron: 16 8 * * *
new Env('晨光牛奶新鲜订签到');

青龙环境变量  QL_CHENGUANG
取值位置  晨光牛奶新鲜订小程序的签到页，使用本人会员信息。
必填内容  openid 和 vipId 至少填一个。vipId 对应会员信息中的 oid，openid 用于重新查询会员信息。
补充说明  target 可填目标商品关键词，不指定时自动挑选。保留同一账号的字段，缺少的可选字段请删除。

变量值示例（只粘贴下一行 JSON，替换示例值，不加外层引号）
{"vipId":"示例","openid":"示例","target":""}

已有 Surge 数据可用 chenguang_milk_qx_v1。直接填该键保存的 JSON 对象，不要再套一层键名。
仅使用本人凭据。青龙不会自动同步手机数据，请在面板填写，勿将真实值写入脚本。
使用 Node.js 22 或更高版本。只需上传本文件，运行组件已内置。

原作 TG@ZenMoFiShi · ZenmoFeiShi/Qx chenguang.js v1.0.2
https://github.com/ZenmoFeiShi/Qx
*/
const config = {"title": "晨光牛奶新鲜订签到", "env": "QL_CHENGUANG", "keys": ["chenguang_milk_qx_v1"], "timeout": 120};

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
var CG_TITLE = "晨光牛奶新鲜订";
var CG_KEY = "chenguang_milk_qx_v1";
var CG_COM = "CGRY";
var CG_NZ = "CGRY87";
var CG_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 27_2_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.81(0x18005131) NetType/WIFI Language/zh_CN";
var CG_REF = "https://servicewechat.com/wx932ecb7b1a882869/67/page-frame.html";
var CG_WWW = "https://www.tianshangding.net";
var CG_VIP = "https://vip.tianshangding.net";
var cgFinished = false, cgTimer;

function cgDone(v) {
    if (cgFinished) return;
    cgFinished = true;
    clearTimeout(cgTimer);
    if (typeof $done === "function") {
        try {
            if (v !== undefined) $done(v);
            else $done();
        } catch (e) {}
    }
}

function cgNotify(sub, body) {
    var s = sub || "";
    var m = body || "";
    try { console.log(CG_TITLE + " | " + s + "\n" + m); } catch (e) {}
    try { __surgeNotify(CG_TITLE, s, m); } catch (e2) { console.log(CG_TITLE + " 通知发送失败: " + e2); }
}

function cgReadState() {
    try {
        var raw = $persistentStore.read(CG_KEY);
        if (!raw) return {};
        var o = JSON.parse(raw);
        return (o && typeof o === "object" && !Array.isArray(o)) ? o : {};
    } catch (e) { console.log(CG_TITLE + " 读取本地存储异常"); return {}; }
}

function cgWriteState(st) {
    var keep = [
        "openid", "target", "vipId", "comId", "nzid",
        "name", "telephone", "ua", "referer", "targetSpid",
        "pointsCache", "capturedAt", "lastRefreshAt",
        "lastCaptureNotifyKey", "lastCaptureNotifyAt"
    ];
    var cur = cgReadState();
    var merged = {};
    for (var i = 0; i < keep.length; i++) {
        var k = keep[i];
        if (cur[k] !== undefined && cur[k] !== null) merged[k] = cur[k];
        if (st[k] !== undefined && st[k] !== null && st[k] !== "") merged[k] = st[k];
    }
    if (st.openid === undefined || st.openid === "") {
        if (cur.openid) merged.openid = cur.openid;
    }
    if (st.vipId === undefined || st.vipId === "") {
        if (cur.vipId) merged.vipId = cur.vipId;
    }
    merged.lastCaptureNotifyAt = Math.max(st.lastCaptureNotifyAt || 0, cur.lastCaptureNotifyAt || 0);
    merged.capturedAt = Math.max(st.capturedAt || 0, cur.capturedAt || 0);
    try { $persistentStore.write(JSON.stringify(merged), CG_KEY); } catch (e) { console.log(CG_TITLE + " | 写入本地存储异常: " + e); }
}

function cgHeader(h, name) {
    if (!h) return "";
    var low = name.toLowerCase();
    for (var k in h) {
        if (Object.prototype.hasOwnProperty.call(h, k) && k.toLowerCase() === low) return h[k] || "";
    }
    return "";
}

function cgParam(url, name) {
    if (!url) return "";
    var re = new RegExp("[?&]" + name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "=([^&#]*)");
    var m = url.match(re);
    if (!m) return "";
    try { return decodeURIComponent(m[1]); } catch (e) { return m[1]; }
}

function cgParse(text) {
    if (!text) return null;
    var o = null;
    try { o = JSON.parse(text); } catch (e) { return null; }
    if (o && typeof o === "object" && !Array.isArray(o) && o.d !== undefined) {
        if (typeof o.d === "string") {
            try { return JSON.parse(o.d); } catch (e2) { return o.d; }
        }
        return o.d;
    }
    return o;
}

function cgTailPhone(p) {
    p = String(p || "").replace(/\D/g, "");
    return p.length >= 4 ? p.slice(-4) : "";
}

function cgNum(v, def) {
    var n = parseFloat(v);
    return isFinite(n) ? n : (def || 0);
}

function cgFmtNum(n) {
    n = Math.round(cgNum(n, 0) * 100) / 100;
    return (n % 1 === 0) ? String(n) : n.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
}

function cgBjToday() {
    var d = new Date(Date.now() + 8 * 3600 * 1000);
    var y = d.getUTCFullYear();
    var m = d.getUTCMonth() + 1;
    var day = d.getUTCDate();
    var ymd = y + "-" + (m < 10 ? "0" + m : m) + "-" + (day < 10 ? "0" + day : day);
    return { ymd: ymd, year: y, month: m };
}

function cgSleep(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
}

function cgFetch(method, url, obj, st) {
    var headers = {
        "User-Agent": (st && st.ua) || CG_UA,
        "Referer": (st && st.referer) || CG_REF,
        "Accept": "*/*"
    };
    var opts = {
        url: url,
        method: method,
        headers: headers,
        opts: { hints: false, redirection: true }
    };
    if (obj !== null && obj !== undefined) {
        headers["Content-Type"] = "application/json;charset=utf-8";
        opts.body = JSON.stringify(obj);
    }
    return __surgeFetch(opts).then(function (r) {
        var body = r && r.body !== undefined ? r.body : "";
        return { status: r ? r.statusCode : 0, json: cgParse(body), text: body };
    }, function (err) {
        var msg = "";
        try { msg = String((err && err.error) || err || "网络异常"); } catch (e) { msg = "网络异常"; }
        return { status: -1, json: null, text: "", error: msg.slice(0, 120) };
    });
}

function cgOk(j) {
    return !!(j && (j.success === true || j.code === 10000 || j.code === 200));
}

function cgGetVipListUrl(openid, comId) {
    return CG_WWW + "/XcxWebService/TsdXcx.asmx/get_vipId?openid=" + encodeURIComponent(openid) + "&comid=" + encodeURIComponent(comId || CG_COM);
}

function cgPickMember(arr) {
    if (!Array.isArray(arr) || !arr.length) return null;
    for (var i = 0; i < arr.length; i++) {
        if (arr[i] && arr[i].oid && String(arr[i].status) === "1") return arr[i];
    }
    for (var j = 0; j < arr.length; j++) {
        if (arr[j] && arr[j].oid) return arr[j];
    }
    return null;
}

function cgApplyMember(st, m) {
    if (!m) return;
    if (m.oid) st.vipId = String(m.oid);
    if (m.com_id) st.comId = String(m.com_id);
    if (m.openid) st.openid = String(m.openid);
    if (m.name !== undefined && m.name !== null) st.name = String(m.name);
    if (m.telephone !== undefined && m.telephone !== null) st.telephone = String(m.telephone);
    if (m.points !== undefined && m.points !== null && isFinite(parseFloat(m.points))) {
        st.pointsCache = cgNum(m.points, 0);
    }
}

function cgCapture() {
    try {
        var st = cgReadState();
        var hadCk = !!(st.vipId || st.openid);
        var beforeId = st.vipId || st.openid || "";
        var url = ($request && $request.url) || "";
        var reqH = ($request && $request.headers) || {};
        var shortPath = String(url).split("?")[0].replace(/^https?:\/\/[^\/]+/i, "");

        var ua = cgHeader(reqH, "User-Agent");
        var ref = cgHeader(reqH, "Referer");
        var app = String(ref || "").match(/servicewechat[.]com[/](wx[a-z0-9]+)/i);
        if (app && app[1] !== "wx932ecb7b1a882869") return cgDone({});
        if (ua && ua.indexOf("MicroMessenger") >= 0) st.ua = ua;
        if (ref && ref.indexOf("servicewechat.com") >= 0 && ref.indexOf("wx932ecb7b1a882869") >= 0) st.referer = ref;

        var qOpenid = cgParam(url, "openid");
        if (qOpenid && qOpenid.length >= 10) st.openid = qOpenid;
        var qNz = cgParam(url, "nzid");
        if (qNz && /^CGRY\d+$/i.test(qNz)) st.nzid = qNz;
        var qCom = cgParam(url, "comid");
        if (qCom && qCom === CG_COM) st.comId = qCom;
        var qVip = cgParam(url, "vipId");
        if (qVip && qVip.length >= 16 && qVip !== "undefined" && qVip !== "null") st.vipId = qVip;

        if (typeof $response !== "undefined" && $response) {
            var j = cgParse($response.body || "");
            if (/getopenid_v2|get_sessionkey/i.test(url)) {
                if (j && typeof j === "object") {
                    var src = j;
                    if (!src.openid && j.data && typeof j.data === "object") src = j.data;
                    if (src.openid) st.openid = String(src.openid);
                }
            } else if (/get_vipid/i.test(url)) {
                var m = cgPickMember(j);
                if (m) cgApplyMember(st, m);
            }
        } else if ($request && $request.body && url.indexOf("vip.tianshangding.net") >= 0) {
            var bj = cgParse($request.body);
            if (bj && typeof bj === "object") {
                if (!st.vipId && bj.vipId && String(bj.vipId).length >= 16) st.vipId = String(bj.vipId);
                if (bj.comId && String(bj.comId) === CG_COM) st.comId = String(bj.comId);
            }
        }

        if (!st.comId) st.comId = CG_COM;
        var spid = cgParam(url, "spid");
        if (spid && /jifen/i.test(url)) st.targetSpid = spid;

        if (!st.vipId && !st.openid) return cgDone({});
        st.capturedAt = Date.now();

        var nowId = st.vipId || "";
        var nowKey = nowId || st.openid || "";
        var didNotify = false;
        if (nowKey) {
            var latest = cgReadState();
            var lastKey = latest.lastCaptureNotifyKey || "";
            var lastAt = latest.lastCaptureNotifyAt || st.lastCaptureNotifyAt || 0;
            var now = Date.now();
            if (!lastKey || nowKey !== lastKey || (now - lastAt > 6 * 3600 * 1000)) {
                st.lastCaptureNotifyKey = nowKey;
                st.lastCaptureNotifyAt = now;
                cgWriteState(st);
                didNotify = true;
                var tail = cgTailPhone(st.telephone);
                if (nowId) {
                    cgNotify(
                        "登录凭据已" + (hadCk && nowId !== beforeId ? "更新" : "获取"),
                        "凭证：" + (st.openid ? "openid + vipId（支持自动刷新）" : "vipId 已捕获") +
                        (tail ? "\n手机号尾号：" + tail : "") +
                        "\n同一账号 6 小时内不重复提醒"
                    );
                } else {
                    cgNotify(
                        "登录凭据已保存",
                        "已捕获 openid 登录凭证（运行任务时自动换取会员信息）" +
                        (tail ? "\n手机号尾号：" + tail : "") +
                        "\n同一账号 6 小时内不重复提醒"
                    );
                }
            }
        }
        if (!didNotify) {
            cgWriteState(st);
            console.log(CG_TITLE + " | 捕获处理完成（" + shortPath + "，openid:" + (st.openid ? "有" : "无") + " vipId:" + (st.vipId ? "有" : "无") + "，去重或冷却中不重复通知）");
        }
    } catch (e) {
        try { console.log(CG_TITLE + " | 捕获异常已放行: " + e); } catch (e2) {}
    }
    cgDone({});
}

async function cgRefreshCk(st) {
    if (st.openid) {
        var r = await cgFetch("GET", cgGetVipListUrl(st.openid, st.comId || CG_COM), null, st);
        var m = cgPickMember(r.json);
        if (m && m.oid) {
            cgApplyMember(st, m);
            st.lastRefreshAt = Date.now();
            cgWriteState(st);
            var tail = cgTailPhone(m.telephone);
            return {
                ok: true,
                member: m,
                ckLine: "CK：已自动刷新并校验有效" + (tail ? "（尾号" + tail + "）" : "")
            };
        }
    }
    if (st.vipId) {
        var u = CG_VIP + "/api/appApi/getVipContinuousDays?vipId=" + encodeURIComponent(st.vipId);
        var r2 = await cgFetch("POST", u, { vipId: "" }, st);
        if (r2.status === 200 && cgOk(r2.json) && r2.json.data !== undefined && r2.json.data !== null && r2.json.data !== "") {
            st.lastRefreshAt = Date.now();
            cgWriteState(st);
            return {
                ok: true,
                member: null,
                contDays: cgNum(r2.json.data, 0),
                ckLine: "CK：会员信息校验通过"
            };
        }
    }
    return { ok: false };
}

function cgFetchGoods(st) {
    var nz = st.nzid || CG_NZ;
    var url = CG_WWW + "/XcxWebService/TsdXcx.asmx/get_online_jifen_sp?dnqd=WX&nzid=" + encodeURIComponent(nz) + "&first_mlid=";
    return cgFetch("GET", url, null, st).then(function (r) {
        var list = cgParseGoods(r.json);
        if (list.length || nz === CG_NZ) return list;
        var url2 = CG_WWW + "/XcxWebService/TsdXcx.asmx/get_online_jifen_sp?dnqd=WX&nzid=" + encodeURIComponent(CG_NZ) + "&first_mlid=";
        return cgFetch("GET", url2, null, st).then(function (r2) {
            return cgParseGoods(r2.json);
        });
    });
}

function cgParseGoods(j) {
    var out = [];
    var seen = {};
    if (!j || typeof j !== "object" || !j.online_sp || typeof j.online_sp !== "object") return out;
    var sp = j.online_sp;
    var keys = Object.keys(sp).sort(function (a, b) {
        if (a === "hd_jifen") return -1;
        if (b === "hd_jifen") return 1;
        return 0;
    });
    for (var i = 0; i < keys.length; i++) {
        var arr = sp[keys[i]];
        if (!Array.isArray(arr)) continue;
        for (var k = 0; k < arr.length; k++) {
            var it = arr[k];
            if (!it || !it.spid || seen[it.spid]) continue;
            var rawCost = it.price;
            if (rawCost === undefined || rawCost === null) rawCost = it.sale_price;
            if (rawCost === undefined || rawCost === null) rawCost = it.real_price;
            var cost = cgNum(rawCost, 0);
            if (cost <= 0) continue;
            seen[it.spid] = true;
            out.push({
                spid: String(it.spid),
                name: String(it.spmc || it.spid),
                cost: cost,
                stock: !(it.shouqing === true || it.xiajia === true)
            });
        }
    }
    return out;
}

function cgParseRules(j) {
    var out = [];
    if (!cgOk(j) || !Array.isArray(j.data)) return out;
    for (var i = 0; i < j.data.length; i++) {
        var d = cgNum(j.data[i] && j.data[i].continuousDays, 0);
        var p = cgNum(j.data[i] && j.data[i].rewardPoints, 0);
        if (d > 0) out.push({ d: d, p: p });
    }
    out.sort(function (a, b) { return a.d - b.d; });
    return out;
}

function cgDaysNeeded(need, streak, basePts, rules) {
    if (need <= 0) return 0;
    if (basePts <= 0 && (!rules || !rules.length)) return null;
    var acc = 0;
    var days = 0;
    var s = streak || 0;
    while (days < 200000) {
        days++;
        s++;
        var gain = basePts;
        for (var i = 0; i < rules.length; i++) {
            if (rules[i].d === s) gain += rules[i].p;
        }
        acc += gain;
        if (acc >= need) return days;
    }
    return null;
}

function cgFmtDays(days) {
    if (days === null || days === undefined) return "暂无法估算";
    if (days <= 0) return "今天即可兑换";
    if (days < 365) return "预计还需约 " + days + " 天";
    return "预计还需约 " + days + " 天（约 " + (days / 365).toFixed(1) + " 年）";
}

function cgShortGoods(g, curPoints, streak, basePts, rules) {
    var s = g.name + " 需" + cgFmtNum(g.cost) + "分";
    if (curPoints === null || curPoints === undefined) return s;
    var diff = Math.max(0, g.cost - curPoints);
    if (diff <= 0) return s + "（积分已够）";
    var d = cgDaysNeeded(diff, streak, basePts, rules);
    s += "（差" + cgFmtNum(diff) + "分";
    if (d !== null) s += "，约" + d + "天";
    return s + "）";
}

function cgGetRecords(vipId, year, month, st) {
    var u = CG_VIP + "/api/rewardManage/checkin/getUserRecords?vipId=" + encodeURIComponent(vipId) +
        "&year=" + encodeURIComponent(year) + "&month=" + encodeURIComponent(month);
    return cgFetch("POST", u, { vipId: "" }, st).then(function (r) {
        if (r.status === 200 && cgOk(r.json) && Array.isArray(r.json.data)) return r.json.data;
        return [];
    });
}

function cgGetContDays(vipId, st) {
    var u = CG_VIP + "/api/appApi/getVipContinuousDays?vipId=" + encodeURIComponent(vipId);
    return cgFetch("POST", u, { vipId: "" }, st).then(function (r) {
        if (r.status === 200 && cgOk(r.json) && r.json.data !== undefined && r.json.data !== null && r.json.data !== "") {
            return cgNum(r.json.data, 0);
        }
        return null;
    });
}

function cgFindTodayRec(list, ymd) {
    if (!Array.isArray(list)) return null;
    for (var i = 0; i < list.length; i++) {
        if (list[i] && String(list[i].checkinDate || "").slice(0, 10) === ymd) return list[i];
    }
    return null;
}

function cgParseTargetArg() {
    var kw = "";
    try {
        if (typeof $argument === "string" && $argument) {
            if ($argument.indexOf("=") >= 0) {
                var parts = $argument.split("&");
                for (var i = 0; i < parts.length; i++) {
                    var kv = parts[i].split("=");
                    if (kv[0].replace(/^\s+|\s+$/g, "") === "target" && kv[1]) {
                        try { kw = decodeURIComponent(kv.slice(1).join("=")); } catch (e) { kw = kv.slice(1).join("="); }
                    }
                }
            } else {
                kw = $argument;
            }
        }
        if (!kw) {
            var saved = $persistentStore.read("chenguang_target");
            if (saved) kw = String(saved);
        }
    } catch (e) { console.log(CG_TITLE + " 读取目标参数异常"); }
    return kw.replace(/^\s+|\s+$/g, "");
}

function cgPickTarget(goods, targetKw, st) {
    var note = "";
    if (targetKw) {
        var low = targetKw.toLowerCase();
        var matches = goods.filter(function (g) {
            return g.name.toLowerCase().indexOf(low) >= 0 ||
                g.spid.toLowerCase() === low ||
                g.spid.toLowerCase().indexOf(low) >= 0;
        });
        if (matches.length) {
            matches.sort(function (a, b) { return a.cost - b.cost; });
            return { target: matches[0], note: note };
        }
        note = "提示：未找到「" + targetKw + "」商品，已按默认目标估算";
    }
    if (st.targetSpid) {
        for (var i = 0; i < goods.length; i++) {
            if (goods[i].spid === st.targetSpid) return { target: goods[i], note: note };
        }
    }
    var pool = goods.filter(function (g) { return g.stock; });
    if (!pool.length) pool = goods;
    if (!pool.length) return { target: null, note: note };
    pool.sort(function (a, b) { return a.cost - b.cost; });
    return { target: pool[0], note: note };
}

async function cgRunTask() {
    var st = cgReadState();
    var targetKw = cgParseTargetArg() || String(st.target || "").trim();
    if (targetKw === "自动") targetKw = "";
    var ck = await cgRefreshCk(st);
    if (!ck.ok) {
        cgNotify("未能确认会员信息", "请检查青龙变量 QL_CHENGUANG 的 openid 或 vipId");
        return;
    }

    var comId = st.comId || CG_COM;
    var vid = st.vipId;
    var today = cgBjToday();

    var prePack = await Promise.all([
        cgFetch("POST", CG_VIP + "/api/appApi/getAppContinueCheckInReward?comId=" + encodeURIComponent(comId), { vipId: "" }, st),
        cgFetch("POST", CG_VIP + "/api/appApi/getAppCheckInRule?comId=" + encodeURIComponent(comId), { comId: comId }, st),
        cgFetchGoods(st),
        cgGetRecords(vid, today.year, today.month, st),
        cgGetContDays(vid, st)
    ]);

    var rules = cgParseRules(prePack[0].json);
    var basePts = 1;
    if (cgOk(prePack[1].json) && prePack[1].json.data && prePack[1].json.data.rewardPoint !== undefined) {
        basePts = cgNum(prePack[1].json.data.rewardPoint, 1);
    }
    var goods = prePack[2] || [];
    var preRecords = prePack[3] || [];
    var preStreak = prePack[4];
    var preTodayRec = cgFindTodayRec(preRecords, today.ymd);
    var memberLast = ck.member && ck.member.last_checkin_date ? String(ck.member.last_checkin_date).slice(0, 10) : "";
    var alreadySigned = !!preTodayRec || memberLast === today.ymd;

    var signedNow = false;
    var signFailMsg = "";
    var signData = null;
    var prePoints = (ck.member && ck.member.points !== undefined && ck.member.points !== null && isFinite(parseFloat(ck.member.points))) ?
        cgNum(ck.member.points, 0) : (typeof st.pointsCache === "number" ? st.pointsCache : null);
    var memberFromPost = false;

    if (!alreadySigned) {
        var du = CG_VIP + "/api/rewardManage/checkin/doCheckIn?vipId=" + encodeURIComponent(vid);
        var dr = await cgFetch("POST", du, { vipId: "" }, st);
        var dj = dr.json;
        if (dr.status === 200 && cgOk(dj)) {
            signedNow = true;
            signData = dj.data || null;
        } else if (dj && dj.message && String(dj.message).indexOf("已签到") >= 0) {
            alreadySigned = true;
        } else {
            signFailMsg = (dj && dj.message) ? String(dj.message) : (dr.error || ("HTTP " + dr.status));
        }
        await cgSleep(500);
        var postPack = await Promise.all([
            cgGetRecords(vid, today.year, today.month, st),
            cgGetContDays(vid, st),
            st.openid ? cgFetch("GET", cgGetVipListUrl(st.openid, comId), null, st) : Promise.resolve(null)
        ]);
        var postRecs = postPack[0] || [];
        var postTodayRec = cgFindTodayRec(postRecs, today.ymd);
        var postStreak = postPack[1];
        var postMember = cgPickMember(postPack[2] ? postPack[2].json : null);
        if (postTodayRec) {
            preTodayRec = postTodayRec;
            preRecords = postRecs;
        }
        if (postStreak !== null && postStreak !== undefined) preStreak = postStreak;
        if (postMember) {
            cgApplyMember(st, postMember);
            ck.member = postMember;
            memberFromPost = true;
        }
    }

    if (!signedNow && !alreadySigned && preTodayRec) {
        alreadySigned = true;
        signFailMsg = "";
    }

    var streak = 0;
    if (preStreak !== null && preStreak !== undefined) streak = preStreak;
    else if (signData && signData.continuousDays) streak = cgNum(signData.continuousDays, 0);
    else if (ck.member && ck.member.checkin_continuous_days !== undefined) streak = cgNum(ck.member.checkin_continuous_days, 0);
    if (signedNow && streak < 1) streak = Math.max(1, cgNum(signData && signData.continuousDays, 1));

    var todayRec = preTodayRec || cgFindTodayRec(preRecords, today.ymd);
    var baseEarned = basePts;
    var contEarned = 0;
    var pointEarned = 0;
    if (todayRec) {
        baseEarned = cgNum(todayRec.basePoints, basePts);
        contEarned = cgNum(todayRec.continuousPoints, 0);
        pointEarned = cgNum(todayRec.pointEarned, baseEarned + contEarned);
    } else if (signData) {
        pointEarned = cgNum(signData.points, basePts);
        var rm = String(signData.remark || "").match(/连续签到奖励积分[：:]\s*([\d.]+)/);
        if (rm) contEarned = cgNum(rm[1], 0);
        else contEarned = Math.max(0, pointEarned - baseEarned);
        baseEarned = Math.max(0, pointEarned - contEarned);
    }

    var curPoints = null;
    if (memberFromPost && ck.member && ck.member.points !== undefined && ck.member.points !== null) {
        curPoints = cgNum(ck.member.points, 0);
    } else if (signedNow && prePoints !== null) {
        curPoints = prePoints + pointEarned;
    } else if (prePoints !== null) {
        curPoints = prePoints;
    }
    if (curPoints !== null) st.pointsCache = curPoints;
    cgWriteState(st);

    var lines = [];
    lines.push(ck.ckLine);

    var sub = "";
    if (signedNow) {
        sub = "签到成功 · 连签 " + streak + " 天";
        lines.push("签到：本次成功 +" + cgFmtNum(pointEarned) + " 积分｜连签 " + streak + " 天");
    } else if (alreadySigned || todayRec) {
        sub = "今日已签到 · 连签 " + streak + " 天";
        lines.push("签到：今日已签" + (pointEarned > 0 ? "（+" + cgFmtNum(pointEarned) + " 分）" : "") + "｜连签 " + streak + " 天");
    } else {
        sub = "签到失败";
        lines.push("签到：失败（" + (signFailMsg || "未知原因") + "）");
    }

    if (contEarned > 0) {
        var hitTier = "";
        for (var ri = 0; ri < rules.length; ri++) {
            if (rules[ri].d === streak) hitTier = "（" + rules[ri].d + "天档）";
        }
        lines.push("天数奖励：已自动领取 +" + cgFmtNum(contEarned) + " 分" + hitTier);
    } else {
        var nextRule = null;
        for (var rj = 0; rj < rules.length; rj++) {
            if (rules[rj].d > streak) { nextRule = rules[rj]; break; }
        }
        if (nextRule) {
            lines.push("天数奖励：再签 " + (nextRule.d - streak) + " 天自动得 +" + cgFmtNum(nextRule.p) + " 分（" + nextRule.d + "天档）");
        } else if (rules.length) {
            lines.push("天数奖励：已达最高 " + rules[rules.length - 1].d + " 天档，今日 +0");
        } else {
            lines.push("天数奖励：店铺未配置连签档位奖励");
        }
    }

    var picked = cgPickTarget(goods, targetKw, st);
    if (picked.note) lines.push(picked.note);
    if (!goods.length) {
        lines.push("兑换商品：积分商城暂未查到上架商品");
    } else if (picked.target) {
        var tg = picked.target;
        lines.push("目标兑换：" + tg.name + "（需 " + cgFmtNum(tg.cost) + " 积分）" + (tg.stock ? "" : " [缺货/下架]"));
        if (curPoints === null || curPoints === undefined) {
            lines.push("当前积分：暂未读取到（打开一次小程序首页可补全）");
        } else {
            var diff = tg.cost - curPoints;
            if (diff <= 0) {
                lines.push("当前 " + cgFmtNum(curPoints) + " 积分｜已够兑换（多 " + cgFmtNum(-diff) + "）");
                lines.push("预计时间：积分已够，可直接兑换");
            } else {
                lines.push("积分缺口：现有 " + cgFmtNum(curPoints) + "｜还差 " + cgFmtNum(diff) + " 积分");
                lines.push(cgFmtDays(cgDaysNeeded(diff, streak, basePts, rules)));
            }
        }
        if (!targetKw && goods.length > 1) {
            var others = goods.filter(function (g) { return g.spid !== tg.spid; });
            others.sort(function (a, b) {
                if (a.stock !== b.stock) return a.stock ? -1 : 1;
                return a.cost - b.cost;
            });
            for (var oi = 0; oi < Math.min(2, others.length); oi++) {
                lines.push("其他：" + cgShortGoods(others[oi], curPoints, streak, basePts, rules));
            }
        }
    }

    var basis = "测算口径：日签+" + cgFmtNum(basePts);
    if (rules.length) {
        var rparts = [];
        for (var bi = 0; bi < rules.length; bi++) rparts.push(rules[bi].d + "天+" + cgFmtNum(rules[bi].p));
        basis += "，连签 " + rparts.join("/");
    }
    lines.push(basis + "（不含消费/分享）");

    cgNotify(sub, lines.join("\n"));
}

if ((__surgeHasRequest() || __surgeHasResponse()) && (!__surgeCaptureEnabled() || !__surgeHasRequest())) {
    cgDone({});
} else if (__surgeHasRequest()) {
    cgCapture();
} else {
    cgTimer = setTimeout(function () {
        if (!cgFinished) {
            try { console.log(CG_TITLE + " 任务超时兜底结束"); } catch (e) {}
            cgDone();
        }
    }, 55000);
    var cgStartAt = Date.now();
    console.log(CG_TITLE + " 开始执行签到任务");
    Promise.resolve().then(cgRunTask).then(function () {
        console.log(CG_TITLE + " 任务结束，耗时 " + (Date.now() - cgStartAt) + " ms");
        cgDone();
    }, function (err) {
        cgNotify("脚本异常", String((err && err.message) || err).slice(0, 200));
        cgDone();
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
