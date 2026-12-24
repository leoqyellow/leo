/*
老娘舅中式快餐签到 · 青龙版
cron: 10 0,2,4,6,8,10,12,14,16,18,20,22 * * *
new Env('老娘舅中式快餐签到');

青龙环境变量  QL_LAONIANGJIU
取值位置  老娘舅中式快餐小程序首页，查看 qmai.cn 的 /web/ 请求或 mini-app-login 登录响应。
必填内容  token 填请求头 Qm-User-Token 的值，也可以使用登录响应的 data.token。
补充说明  storeId 对应请求头 store-id 或响应 data.store.storeId。只用老娘舅自己的会话。

变量值示例（只粘贴下一行 JSON，替换示例值，不加外层引号）
{"token":"示例"}

已有 Surge 数据可用 laoniangjiu_surge_auth_v1。直接填该键保存的 JSON 对象，不要再套一层键名。
仅使用本人凭据。青龙不会自动同步手机数据，请在面板填写，勿将真实值写入脚本。
使用 Node.js 22 或更高版本。只需上传本文件，运行组件已内置。

原作 TG@ZenMoFiShi（Surge 适配：leoqyellow）
https://github.com/ZenmoFeiShi/Qx
*/
const config = {"title": "老娘舅中式快餐签到", "env": "QL_LAONIANGJIU", "keys": ["laoniangjiu_surge_auth_v1"], "timeout": 120};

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

const LNJ_NAME = "老娘舅中式快餐";
const LNJ_STATE_KEY = "laoniangjiu_surge_auth_v1";
const LNJ_BASE = "https://webapi.qmai.cn/web";
const LNJ_APPID = "wx6970ed1a10abf76e";
const LNJ_STORE_ID = "32090";
const LNJ_ACTIVITY_ID = "1211599998900015105";
const LNJ_SHOP_ID = "292098";
const LNJ_LONGITUDE = 116.03198459201388;
const LNJ_LATITUDE = 33.200481228298614;
const LNJ_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 27_2_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.81(0x1800512c) NetType/WIFI Language/zh_CN";

function lnjHeader(headers, name) {
    const keys = Object.keys(headers || {});
    for (let i = 0; i < keys.length; i++) {
        if (keys[i].toLowerCase() === name.toLowerCase()) return String(headers[keys[i]] || "");
    }
    return "";
}

function lnjJson(text) {
    try { return JSON.parse(text || "{}") || {}; } catch (e) { return {}; }
}

function lnjLoad() {
    let st = {};
    try { st = JSON.parse($persistentStore.read(LNJ_STATE_KEY) || "{}") || {}; } catch (e) { st = {}; }
    if (!st.appid) st.appid = LNJ_APPID;
    if (!st.storeId) st.storeId = LNJ_STORE_ID;
    if (!st.activityId) st.activityId = LNJ_ACTIVITY_ID;
    if (!st.shopId) st.shopId = LNJ_SHOP_ID;
    return st;
}

function lnjSave(st) {
    $persistentStore.write(JSON.stringify(st), LNJ_STATE_KEY);
}

function lnjLog(text) {
    console.log("[老娘舅] " + text);
}

function lnjNotify(title, body) {
    if (!__surgeNotifyEnabled()) return;
    $notification.post(LNJ_NAME, title, body || "");
}

function lnjFmt(n) {
    const v = Number(n);
    if (!isFinite(v)) return String(n);
    return String(Math.round(v * 100) / 100);
}

function lnjCstNow() {
    const d = new Date(Date.now() + 8 * 3600 * 1000);
    const pad = n => (n < 10 ? "0" + n : String(n));
    return {
        day: d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate()),
        hour: d.getUTCHours()
    };
}

function lnjOk(json) {
    return !!json && json.status === true && Number(json.code) === 0;
}

function lnjAuthError(json) {
    const code = Number(json && json.code);
    const msg = String((json && (json.message || json.msg)) || "");
    return code === 9001 || code === 401 || /登录超时|登录失效|登录过期|重新登录|未登录|未授权|token/i.test(msg);
}

function lnjRefererAppid(headers) {
    const ref = lnjHeader(headers, "Referer");
    const m = String(ref).match(/servicewechat\.com\/(wx[0-9a-f]+)\//i);
    return m ? m[1] : "";
}

function lnjSetToken(st, token, fromLogin) {
    const tok = String(token || "").trim();
    if (!tok) return false;
    if (tok === st.token) {
        lnjLog("登录凭据已保存（未变化）（" + tok.length + " 位）");
        __surgeCkNotify(st, lnjSave, lnjNotify, "登录凭据已保存", "之后将每天自动签到");
        return false;
    }
    const had = !!st.token;
    st.token = tok;
    st.updatedAt = Date.now();
    if (fromLogin) st.loginAt = Date.now();
    lnjSave(st);
    lnjLog((had ? "登录凭据已更新" : "登录凭据已保存") + "（" + tok.length + " 位）");
    if (had) __surgeCkNotify(st, lnjSave, lnjNotify, "登录凭据已更新", "之后将使用新凭据签到");
    else __surgeCkNotify(st, lnjSave, lnjNotify, "登录凭据已保存", "之后将每天自动签到");
    return true;
}

function lnjCaptureRequest() {
    const st = lnjLoad();
    const appid = lnjRefererAppid((typeof $request !== "undefined" && $request && $request.headers) || {});
    if (appid && appid !== st.appid) return;
    const tok = lnjHeader($request.headers, "Qm-User-Token");
    const sid = lnjHeader($request.headers, "store-id");
    let changed = false;
    if (sid && sid !== st.storeId) {
        st.storeId = sid;
        changed = true;
    }
    if (tok && tok !== st.token) {
        const had = !!st.token;
        st.token = tok;
        st.updatedAt = Date.now();
        lnjSave(st);
        lnjLog((had ? "登录凭据已更新" : "登录凭据已保存") + "（" + tok.length + " 位）");
        if (had) __surgeCkNotify(st, lnjSave, lnjNotify, "登录凭据已更新", "之后将使用新凭据签到");
        else __surgeCkNotify(st, lnjSave, lnjNotify, "登录凭据已保存", "之后将每天自动签到");
        return;
    }
    if (changed) lnjSave(st);
    if (tok) {
        lnjLog("登录凭据已保存（未变化）（" + tok.length + " 位）");
        __surgeCkNotify(st, lnjSave, lnjNotify, "登录凭据已保存", "之后将每天自动签到");
    }
}

function lnjCaptureLogin() {
    const st = lnjLoad();
    const appid = lnjRefererAppid((typeof $request !== "undefined" && $request && $request.headers) || {});
    if (appid && appid !== st.appid) return;
    const json = lnjJson(typeof $response !== "undefined" && $response ? $response.body : "");
    const data = json && json.data ? json.data : {};
    if (data.token) lnjSetToken(st, data.token, true);
    if (data.store && data.store.storeId && /^\d+$/.test(String(data.store.storeId))) {
        const sid = String(data.store.storeId);
        if (sid !== st.storeId) {
            st.storeId = sid;
            lnjSave(st);
        }
    }
}

async function lnjPost(st, path, body) {
    const headers = {
        "Accept": "v=1.0",
        "content-type": "application/json",
        "Qm-From": "wechat",
        "Qm-From-Type": "catering",
        "store-id": String(st.storeId || LNJ_STORE_ID),
        "Qm-User-Token": String(st.token || ""),
        "Accept-Language": "zh-CN",
        "User-Agent": LNJ_UA,
        "Referer": "https://servicewechat.com/" + (st.appid || LNJ_APPID) + "/346/page-frame.html"
    };
    const opts = {
        url: LNJ_BASE + path,
        method: "POST",
        headers: headers,
        body: JSON.stringify(body)
    };
    let lastErr = null;
    for (let attempt = 0; attempt < 2; attempt++) {
        try {
            const res = await __surgeFetch(opts);
            if (!res || res.statusCode < 200 || res.statusCode >= 300) throw new Error("HTTP " + (res && res.statusCode));
            return lnjJson(res.body);
        } catch (e) {
            lastErr = e;
            if (attempt === 0) await new Promise(resolve => setTimeout(resolve, 1200));
        }
    }
    throw new Error((lastErr && (lastErr.error || lastErr.message)) || String(lastErr || "网络错误"));
}

async function lnjGetShopId(st) {
    try {
        const r = await lnjPost(st, "/mall-apiserver/store/integral/list", {
            longitude: Number(st.longitude || LNJ_LONGITUDE),
            latitude: Number(st.latitude || LNJ_LATITUDE),
            pageNo: 1,
            pageSize: 1,
            appid: st.appid
        });
        const first = lnjOk(r) && Array.isArray(r.data) ? r.data[0] : null;
        const sid = first && first.storeInfo && first.storeInfo.storeId;
        if (sid) {
            const val = String(sid);
            if (val !== st.shopId) {
                st.shopId = val;
                lnjSave(st);
            }
            return val;
        }
    } catch (e) {
        lnjLog("门店查询失败：" + (e.message || e));
    }
    return String(st.shopId || LNJ_SHOP_ID);
}

async function lnjGetGoods(st, shopId) {
    const all = [];
    for (let page = 1; page <= 10; page++) {
        const r = await lnjPost(st, "/mall-apiserver/integral/item/goods", {
            categoryId: "0",
            page: page,
            pageSize: 100,
            shopId: shopId,
            appid: st.appid
        });
        if (!lnjOk(r)) {
            if (page === 1) throw new Error(r.message || "积分商品查询失败");
            break;
        }
        const d = r.data || {};
        const list = Array.isArray(d.data) ? d.data : [];
        list.forEach(item => all.push(item));
        const total = Number(d.total || 0);
        if (!list.length || all.length >= total) break;
    }
    return all;
}

function lnjRedeemable(goods, points) {
    return (goods || []).filter(g => {
        if (!g || g.pointsPrice === null || g.pointsPrice === undefined) return false;
        if (points !== null && Number(g.pointsPrice) > points + 1e-9) return false;
        if (g.remainStocks !== null && g.remainStocks !== undefined && Number(g.remainStocks) <= 0) return false;
        if (g.timeCycleExtraVo && g.timeCycleExtraVo.saleIng === false) return false;
        return true;
    }).sort((a, b) => Number(a.pointsPrice) - Number(b.pointsPrice));
}

async function lnjTask() {
    const st = lnjLoad();
    const now = lnjCstNow();
    if (!st.token) {
        lnjNotify("尚未获取登录凭据", "请打开老娘舅中式快餐小程序首页一次，然后更新青龙变量");
        return;
    }
    const appid = st.appid || LNJ_APPID;
    const activityId = st.activityId || LNJ_ACTIVITY_ID;
    let stats = await lnjPost(st, "/cmk-center/sign/userSignStatistics", { activityId: activityId, appid: appid });
    if (!lnjOk(stats)) {
        if (lnjAuthError(stats)) {
            lnjLog("登录已过期：" + (stats.message || stats.code));
            if (st.lastAuthNotify !== now.day) {
                st.lastAuthNotify = now.day;
                lnjSave(st);
                lnjNotify("登录已过期", "请打开老娘舅中式快餐小程序首页一次，重新登录");
            }
            return;
        }
        throw new Error(stats.message || "签到状态查询失败");
    }
    const before = stats.data || {};
    let already = Number(before.signStatus) === 1;
    if (already && st.lastNotifyDate === now.day) {
        lnjLog("今日已完成，CK 保活成功");
        return;
    }
    if (!already && now.hour < 6) {
        lnjLog("夜间保活完成，白天再签到");
        return;
    }
    let signedNow = false;
    let gain = 0;
    const extras = [];
    if (!already) {
        const act = await lnjPost(st, "/cmk-center/sign/takePartInSign", {
            activityId: activityId,
            storeId: String(st.storeId || LNJ_STORE_ID),
            appid: appid,
            timestamp: String(Date.now()),
            v: 1,
            version: 1
        });
        if (lnjOk(act)) {
            signedNow = true;
            const list = (act.data && Array.isArray(act.data.rewardDetailList)) ? act.data.rewardDetailList : [];
            list.forEach(r => {
                if (!r) return;
                const n = Number(r.sendNum || 0);
                const nm = String(r.rewardName || "");
                if (Number(r.rewardType) === 2 || /积分/.test(nm)) gain += n;
                else if (nm) extras.push(nm + (n > 1 ? "×" + n : ""));
            });
            lnjLog("签到成功" + (gain ? " +" + lnjFmt(gain) + " 积分" : ""));
        } else if (lnjAuthError(act)) {
            lnjLog("登录已过期：" + (act.message || act.code));
            if (st.lastAuthNotify !== now.day) {
                st.lastAuthNotify = now.day;
                lnjSave(st);
                lnjNotify("登录已过期", "请打开老娘舅中式快餐小程序首页一次，重新登录");
            }
            return;
        } else if (/已签/.test(String(act.message || ""))) {
            already = true;
            lnjLog("今日已签到：" + act.message);
        } else {
            throw new Error(act.message || "签到失败");
        }
        const after = await lnjPost(st, "/cmk-center/sign/userSignStatistics", { activityId: activityId, appid: appid });
        if (lnjOk(after)) stats = after;
    }
    const sd = (lnjOk(stats) && stats.data) ? stats.data : before;
    const signDays = Number(sd.signDays || before.signDays || 0);

    let points = null;
    try {
        const p = await lnjPost(st, "/catering/crm/points-info", { appid: appid });
        if (lnjOk(p) && p.data && p.data.totalPoints !== null && p.data.totalPoints !== undefined) points = Number(p.data.totalPoints);
    } catch (e) {
        lnjLog("积分查询失败：" + (e.message || e));
    }
    if (points === null) {
        try {
            const p2 = await lnjPost(st, "/mall-apiserver/integral/user/points-info", { appid: appid });
            if (lnjOk(p2) && p2.data && p2.data.totalPoints !== null && p2.data.totalPoints !== undefined) points = Number(p2.data.totalPoints);
        } catch (e2) {
            lnjLog("积分查询失败：" + (e2.message || e2));
        }
    }

    let goods = [];
    let goodsErr = "";
    try {
        const shopId = await lnjGetShopId(st);
        goods = await lnjGetGoods(st, shopId);
    } catch (e) {
        goodsErr = e.message || String(e);
        lnjLog("可兑换商品查询失败：" + goodsErr);
    }

    const lines = [];
    const head = signedNow ? "✅ 签到成功" : "✅ 今日已签到";
    const gainText = signedNow && gain > 0 ? " +" + lnjFmt(gain) + " 积分" : "";
    const extraText = signedNow && extras.length ? "，获得 " + extras.join("、") : "";
    const daysText = signDays > 0 ? "（连续 " + signDays + " 天）" : "";
    lines.push(head + gainText + extraText + daysText);
    lines.push("当前积分：" + (points === null ? "查询失败" : lnjFmt(points)));

    if (goodsErr) {
        lines.push("可兑换商品：查询失败");
    } else {
        const redeem = lnjRedeemable(goods, points);
        if (redeem.length) {
            lines.push("可兑换商品（" + redeem.length + "）：");
            redeem.slice(0, 5).forEach(g => {
                lines.push("· " + g.goodsName + " " + lnjFmt(g.pointsPrice) + " 积分");
            });
            if (redeem.length > 5) lines.push("…等共 " + redeem.length + " 件");
        } else if (goods.length) {
            const cheapest = lnjRedeemable(goods, null)[0];
            lines.push("可兑换商品：暂无" + (cheapest ? "（最低 " + lnjFmt(cheapest.pointsPrice) + " 积分：" + cheapest.goodsName + "）" : ""));
        } else {
            lines.push("可兑换商品：暂无");
        }
    }
    const body = lines.join("\n");
    lnjLog(body.replace(/\n/g, " | "));
    st.lastNotifyDate = now.day;
    if (signedNow) st.lastSignedDate = now.day;
    lnjSave(st);
    const subtitle = signedNow ? "签到成功" : (already || lnjOk(stats) ? "今日已签到" : "签到失败");
    lnjNotify(subtitle, body);
}

const __surgeHasRequest = typeof $request !== "undefined" && !!$request;
const __surgeHasResponse = typeof $response !== "undefined" && !!$response;
if (__surgeMode() === "capture" && (__surgeHasRequest || __surgeHasResponse)) {
    if (__surgeCaptureEnabled()) {
        try {
            if (__surgeHasResponse) lnjCaptureLogin();
            else lnjCaptureRequest();
        } catch (e) { lnjLog("CK 保存失败：" + ((e && (e.message || e.error)) || e)); }
    }
    $done({});
} else {
    lnjTask().catch(err => {
        const msg = (err && (err.message || err.error)) || String(err || "未知错误");
        lnjLog("任务失败：" + msg);
        lnjNotify("签到失败", msg.slice(0, 160));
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
