/*
一点点奶茶签到 · 青龙版
cron: 38 8 * * *
new Env('一点点奶茶签到');

青龙环境变量  QL_ALITTLE
取值位置  打开「1点点 alittleTea+」小程序的「我的」或签到页，查看 crmapi.alittle-group.cn 请求。
必填内容  从网址参数或 JSON 请求体取 token。没有有效 token 时，需要同一账号的 openid 和 unionid 两项尝试续期。
补充说明  ua 和 referer 分别对应 User-Agent 和 Referer。建议保留完整续期信息，默认不自动填写个人资料。

可选变量 QL_ALITTLE_OPTIONS 示例 autoProfile=false&autoResign=true&shareTask=true&shareCap=100

变量值示例（只粘贴下一行 JSON，替换示例值，不加外层引号）
{"token":"示例","openid":"示例","unionid":"示例"}

已有 Surge 数据可用 alittle_qx_auth_v1。直接填该键保存的 JSON 对象，不要再套一层键名。
仅使用本人凭据。青龙不会自动同步手机数据，请在面板填写，勿将真实值写入脚本。
使用 Node.js 22 或更高版本。只需上传本文件，运行组件已内置。

原作 TG@ZenMoFiShi · ZenmoFeiShi/Qx alittle_sign.js v1.0.1
https://github.com/ZenmoFeiShi/Qx
*/
const config = {"title": "一点点奶茶签到", "env": "QL_ALITTLE", "keys": ["alittle_qx_auth_v1"], "timeout": 120};

function task({$argument, $persistentStore, $httpClient, $notification, $done, console}, module, exports) {
$argument += "&" + (process.env.QL_ALITTLE_OPTIONS || "");
var AL_NAME = "一点点奶茶签到";
var AL_STORE = "alittle_qx_auth_v1";
var AL_STATE = "alittle_qx_state_v1";
var AL_API_URL = "https://crmapi.alittle-group.cn/open";
var AL_APP_ID = "202201129689";
var AL_KEY = "4645f747025858aa92bdf966eb3d3abc";
var AL_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 27_2_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.81(0x18005131) NetType/WIFI Language/zh_CN";
var AL_REF = "https://servicewechat.com/wxe87f500c8cef4c8a/342/page-frame.html";

function alMd5(str) {
  function rotl(x, c) { return (x << c) | (x >>> (32 - c)); }
  function toBytes(s) {
    var out = [], i, c;
    for (i = 0; i < s.length; i++) {
      c = s.charCodeAt(i);
      if (c < 0x80) {
        out.push(c);
      } else if (c < 0x800) {
        out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
      } else if (c < 0xd800 || c >= 0xe000) {
        out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
      } else {
        i++;
        c = 0x10000 + (((c & 0x3ff) << 10) | (s.charCodeAt(i) & 0x3ff));
        out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 0x3f), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
      }
    }
    return out;
  }
  var bytes = toBytes(String(str));
  var bitLen = bytes.length * 8;
  var hi = Math.floor(bitLen / 4294967296) >>> 0;
  bytes.push(0x80);
  while (bytes.length % 64 !== 56) bytes.push(0);
  bytes.push(bitLen & 255, (bitLen >>> 8) & 255, (bitLen >>> 16) & 255, (bitLen >>> 24) & 255, hi & 255, (hi >>> 8) & 255, (hi >>> 16) & 255, (hi >>> 24) & 255);
  var a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
  var shifts = [7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21];
  var K = [], i;
  for (i = 0; i < 64; i++) K.push(Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296));
  for (var off = 0; off < bytes.length; off += 64) {
    var M = [], j;
    for (j = 0; j < 16; j++) {
      var p = off + j * 4;
      M[j] = (bytes[p] | (bytes[p + 1] << 8) | (bytes[p + 2] << 16) | (bytes[p + 3] << 24)) >>> 0;
    }
    var A = a0, B = b0, C = c0, D = d0;
    for (var k = 0; k < 64; k++) {
      var F, g;
      if (k < 16) { F = (B & C) | (~B & D); g = k; }
      else if (k < 32) { F = (D & B) | (~D & C); g = (5 * k + 1) % 16; }
      else if (k < 48) { F = B ^ C ^ D; g = (3 * k + 5) % 16; }
      else { F = C ^ (B | ~D); g = (7 * k) % 16; }
      var tmp = D;
      D = C;
      C = B;
      B = (B + rotl((A + F + K[k] + M[g]) >>> 0, shifts[k])) >>> 0;
      A = tmp;
    }
    a0 = (a0 + A) >>> 0; b0 = (b0 + B) >>> 0; c0 = (c0 + C) >>> 0; d0 = (d0 + D) >>> 0;
  }
  function leHex(n) {
    var s = "", q;
    for (q = 0; q < 4; q++) {
      var b = (n >>> (q * 8)) & 0xff;
      s += (b < 16 ? "0" : "") + b.toString(16);
    }
    return s;
  }
  return leHex(a0) + leHex(b0) + leHex(c0) + leHex(d0);
}

function alGet(key, def) {
  try {
    var s = $persistentStore.read(key);
    return s ? JSON.parse(s) : def;
  } catch (e) {
    return def;
  }
}

function alSet(key, val) {
  try { $persistentStore.write(JSON.stringify(val), key); } catch (e) {}
}

function alHeader(h, name) {
  h = h || {};
  var ks = Object.keys(h);
  for (var i = 0; i < ks.length; i++) if (ks[i].toLowerCase() === name.toLowerCase()) return String(h[ks[i]] || "");
  return "";
}

function alParseQuery(str) {
  var out = {};
  if (!str) return out;
  var q = String(str);
  var qi = q.indexOf("?");
  if (qi >= 0) q = q.slice(qi + 1);
  var hi = q.indexOf("#");
  if (hi >= 0) q = q.slice(0, hi);
  var parts = q.split("&");
  for (var i = 0; i < parts.length; i++) {
    if (!parts[i]) continue;
    var eq = parts[i].indexOf("=");
    var k = eq >= 0 ? parts[i].slice(0, eq) : parts[i];
    var v = eq >= 0 ? parts[i].slice(eq + 1) : "";
    try { k = decodeURIComponent(k.replace(/\+/g, " ")); v = decodeURIComponent(v.replace(/\+/g, " ")); } catch (e) {}
    out[k] = v;
  }
  return out;
}

function alMaskPhone(m) {
  m = String(m || "");
  return m.length >= 7 ? m.slice(0, 3) + "****" + m.slice(-4) : "";
}

function alPad(n) { return n < 10 ? "0" + n : String(n); }

function alNowParts() {
  var d = new Date();
  var y = d.getFullYear(), m = d.getMonth() + 1, day = d.getDate();
  return { ymd: "" + y + alPad(m) + alPad(day), ym: y + "-" + alPad(m), yyyymm: "" + y + alPad(m), month: m, daysInMonth: new Date(y, m, 0).getDate(), label: y + "-" + alPad(m) + "-" + alPad(day) };
}

function alWeekKey() {
  var d = new Date();
  var date = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  var dayNum = (date.getDay() + 6) % 7;
  date.setDate(date.getDate() - dayNum + 3);
  var firstThursday = new Date(date.getFullYear(), 0, 4);
  var diff = date - firstThursday;
  var week = 1 + Math.round(diff / (7 * 24 * 3600 * 1000));
  return date.getFullYear() + "-W" + alPad(week);
}


function alNotify(title, subtitle, body) {
  var arg = typeof $argument !== "undefined" ? String($argument || "") : "";
  if (/(?:^|&)notify=0(?:&|$)/.test(arg)) return;
  $notification.post(title, subtitle || "", body || "");
}

function alFetch(request) {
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

function alSleep(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }

function alArgs() {
  var def = { autoProfile: false, autoResign: true, shareTask: true, shareCap: 100, birthday: "2000-01-01", gender: "3", nickName: "", province: "上海市", city: "上海市", area: "徐汇区" };
  var given = {};
  var vars = alParseQuery(typeof $argument === "string" ? $argument : "");
  Object.keys(def).forEach(function (k) {
    if (!Object.prototype.hasOwnProperty.call(vars, k) || typeof vars[k] !== "string") return;
    var v = vars[k].trim();
    if (!v) return;
    if (typeof def[k] === "boolean") {
      if (/^(true|1)$/i.test(v)) def[k] = true;
      else if (/^(false|0)$/i.test(v)) def[k] = false;
      else return;
    } else if (k === "shareCap") {
      if (!/^\d+$/.test(v) || !Number.isSafeInteger(Number(v))) return;
      def[k] = Number(v);
    } else {
      def[k] = v;
    }
    given[k] = true;
  });
  def._given = given;
  return def;
}

function alCapture() {
  if (typeof $request === "undefined" || !$request) { $done({}); return; }
  try {
    var auth = alGet(AL_STORE, {}) || {};
    var st = alGet(AL_STATE, {}) || {};
    var q = alParseQuery($request.url || "");
    if (!q.token && $request.body) {
      try {
        var b = JSON.parse($request.body);
        if (b && typeof b === "object") {
          if (b.token) q.token = String(b.token);
          if (b.openid) q.openid = String(b.openid);
          if (b.unionid) q.unionid = String(b.unionid);
        }
      } catch (e) {}
    }
    var oldToken = auth.token || "";
    var changed = false;
    if (q.token && q.token.length >= 16) {
      if (q.token !== oldToken) changed = true;
      auth.token = q.token;
      auth.updatedAt = Date.now();
    }
    if (q.openid && q.openid !== auth.openid) auth.openid = q.openid;
    if (q.unionid && q.unionid !== auth.unionid) auth.unionid = q.unionid;
    var ua = alHeader($request.headers, "User-Agent");
    var ref = alHeader($request.headers, "Referer");
    if (ua && ref.indexOf("wxe87f500c8cef4c8a") >= 0) auth.ua = ua;
    else if (ua && /MicroMessenger/.test(ua)) auth.ua = ua;
    if (ref && ref.indexOf("servicewechat.com") >= 0) auth.referer = ref;
    alSet(AL_STORE, auth);
    var now = Date.now();
    if (q.token && q.token.length >= 16 && now - (st.lastCapNotify || 0) >= 60000) {
      st.lastCapNotify = now;
      alSet(AL_STATE, st);
      alNotify(AL_NAME, "登录凭据已保存", "登录过期后将尝试自动续期");
    }
    console.log("[" + AL_NAME + "] 捕获检查 token长度=" + (auth.token || "").length + " openid=" + (auth.openid ? "有" : "无") + " unionid=" + (auth.unionid ? "有" : "无"));
  } catch (e) {
    console.log("[" + AL_NAME + "] 捕获异常 " + String(e));
  }
  $done({});
}

function alMakeOpts(method, extra, token, openid, ua, referer) {
  var p = { method: method, app_id: AL_APP_ID, sign_type: "MD5", version: "1.0.0" };
  if (token) p.token = String(token);
  if (openid) p.openid = String(openid);
  if (extra) {
    for (var k in extra) {
      if (extra[k] !== undefined && extra[k] !== null) p[k] = String(extra[k]);
    }
  }
  var ks = Object.keys(p).sort();
  var s = ks.map(function (key) { return key + "=" + p[key]; }).join("&") + "&key=" + AL_KEY;
  p.sign = alMd5(s);
  var qs = Object.keys(p).map(function (key) { return encodeURIComponent(key) + "=" + encodeURIComponent(p[key]); }).join("&");
  return {
    url: AL_API_URL + "?" + qs,
    method: "GET",
    headers: { "Content-Type": "application/json", "User-Agent": ua || AL_UA, "Referer": referer || AL_REF },
    opts: { hints: false }
  };
}

function alFetchJson(opts, timeoutMs) {
  return new Promise(function (resolve) {
    var done = false;
    var timer = setTimeout(function () {
      if (done) return;
      done = true;
      resolve({ errCode: -408, errMsg: "请求超时" });
    }, timeoutMs || 12000);
    alFetch(opts).then(function (r) {
      if (done) return;
      done = true;
      clearTimeout(timer);
      try {
        var j = JSON.parse(r.body);
        j._http = r.statusCode;
        resolve(j);
      } catch (e) {
        resolve({ errCode: -500, errMsg: "非JSON响应(" + (r && r.statusCode) + ")" });
      }
    }, function (err) {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve({ errCode: -501, errMsg: String((err && err.error) || err || "网络异常").slice(0, 80) });
    });
  });
}

function alCreateClient(auth) {
  var ctx = { auth: auth, token: auth.token || "", openid: auth.openid || "", unionid: auth.unionid || "" };

  function refresh() {
    if (!ctx.openid || !ctx.unionid) {
      return Promise.resolve({ ok: false, errMsg: "缺少openid或unionid，请打开一次小程序" });
    }
    var opts = alMakeOpts("crm.member.wechat.user.login", { openid: ctx.openid, unionid: ctx.unionid }, null, null, ctx.auth.ua, ctx.auth.referer);
    return alFetchJson(opts, 12000).then(function (j) {
      if (j && j.errCode === 10000 && j.data && j.data.token) {
        ctx.token = j.data.token;
        ctx.auth.token = ctx.token;
        if (j.data.member_id) ctx.auth.memberId = j.data.member_id;
        if (j.data.account && /^\d{11}$/.test(String(j.data.account))) ctx.auth.mobile = String(j.data.account);
        ctx.auth.isMember = j.data.is_member;
        ctx.auth.loginAt = Date.now();
        alSet(AL_STORE, ctx.auth);
        return { ok: true, data: j.data };
      }
      return { ok: false, errCode: j && j.errCode, errMsg: (j && j.errMsg) || "刷新CK失败" };
    });
  }

  function api(method, extra, retried) {
    var run = function () {
      var opts = alMakeOpts(method, extra, ctx.token, ctx.openid, ctx.auth.ua, ctx.auth.referer);
      return alFetchJson(opts, 12000);
    };
    var start = ctx.token ? run() : refresh().then(function (r) { return r.ok ? run() : { errCode: -401, errMsg: r.errMsg }; });
    return start.then(function (j) {
      var invalid = j && (j.errCode === 10004 || j.errMsg === "无效的token");
      if (invalid && !retried && ctx.openid && ctx.unionid) {
        return refresh().then(function (r) {
          if (r.ok) return api(method, extra, true);
          return j;
        });
      }
      return j;
    });
  }

  function detail() {
    return api("crm.member.detail", { mobile: "", platform: "WECHAT", thirdparty_type: ctx.unionid ? "unionid" : "openid", thirdparty_id: ctx.unionid || ctx.openid }).then(function (j) {
      if (j && j.errCode === 10000 && j.data) {
        if (j.data.mobile) ctx.auth.mobile = String(j.data.mobile);
        return { ok: true, d: j.data };
      }
      return { ok: false, errMsg: (j && j.errMsg) || "查询会员资料失败" };
    });
  }

  function signConfig() {
    return api("crm.activity.sign.in.config", {}).then(function (j) {
      if (j && j.errCode === 10000 && j.data) return { ok: true, d: j.data };
      return { ok: false, errMsg: (j && j.errMsg) || "查询签到状态失败" };
    });
  }

  return { ctx: ctx, refresh: refresh, api: api, detail: detail, signConfig: signConfig };
}

function alTierName(key, d, daysInMonth) {
  if (key === "sign_3") return "连签3天(" + (d.d_3 || 5) + "积分)";
  if (key === "sign_7") return "连签7天(" + (d.d_7 || 10) + "积分)";
  if (key === "sign_10") return "连签10天(" + (d.d_10 || "9折券") + ")";
  if (key === "sign_month") return "满签" + (daysInMonth || 30) + "天(" + (d.d_month || 20) + "积分)";
  return key;
}

function alRunSign(c, args, parts, lines) {
  return c.signConfig().then(function (cfg0) {
    if (!cfg0.ok) { lines.push("签到：状态查询失败（" + cfg0.errMsg + "）"); return; }
    var beforeTask = cfg0.d.task || {};
    var todayItem = (cfg0.d.list || []).filter(function (x) { return String(x.day) === parts.ymd; })[0];
    var isSigned = !!(todayItem && Number(todayItem.is_sgin) === 1);

    function afterDaily() {
      return c.signConfig().then(function (cfg1) {
        if (!cfg1.ok) return cfg0;
        return cfg1;
      }).then(function (cfgNow) {
        return alRunResign(c, args, parts, cfgNow, lines).then(function (fin) {
          var finalTask = (fin.d.task) || {};
          var d = fin.d || cfgNow.d || {};
          var newly = [];
          ["sign_3", "sign_7", "sign_10", "sign_month"].forEach(function (k) {
            if (Number(beforeTask[k] || 0) === 0 && Number(finalTask[k] || 0) !== 0) newly.push(alTierName(k, d, parts.daysInMonth));
          });
          var doneCount = ["sign_3", "sign_7", "sign_10", "sign_month"].filter(function (k) { return Number(finalTask[k] || 0) !== 0; }).length;
          if (newly.length) lines.push("连签奖励：已随签到发放 " + newly.join("、"));
          else lines.push("连签奖励：已达成 " + doneCount + "/4 档（当前连签 " + (d.sign_d || 0) + " 天）");
        });
      });
    }

    if (isSigned) {
      lines.push("签到：今日已签到（连续 " + (cfg0.d.sign_d || 0) + " 天）");
      return afterDaily();
    }
    return c.api("crm.activity.sign.in.sign", {}).then(function (sj) {
      if (sj && sj.errCode === 10000 && sj.data) {
        var sd = sj.data;
        var t = Number(sd.type || 1);
        var pt = Number(sd.bonus);
        var ptTxt = isFinite(pt) && pt > 0 ? "+" + pt + "积分" : "";
        var tagMap = { 1: "签到成功", 2: "签到成功并达成连签3天奖励", 3: "签到成功并达成连签7天奖励", 5: "签到成功并达成连签10天券奖励", 4: "签到成功并达成整月满签奖励" };
        var sub = sd.up_desc ? "（" + sd.up_desc + "）" : "";
        lines.push("签到：" + (tagMap[t] || sd.up_title || "签到成功") + " " + ptTxt + sub);
      } else {
        var msg = (sj && sj.errMsg) || "未知错误";
        if (/已签|重复|签到过/.test(msg)) lines.push("签到：今日已签到（" + msg + "）");
        else lines.push("签到：失败（" + msg + "）");
      }
      return alSleep(600).then(afterDaily);
    });
  });
}

function alRunResign(c, args, parts, cfgNow, lines) {
  if (!args.autoResign) return Promise.resolve(cfgNow);
  var wc = Number(cfgNow.d.week_count || 0);
  if (wc <= 0) {
    lines.push("补签：本周补签次数已用完（0次）");
    return Promise.resolve(cfgNow);
  }
  return c.api("crm.activity.sign.in.list", { month: parts.ym }).then(function (ml) {
    if (!ml || ml.errCode !== 10000 || !ml.data || !ml.data.list) {
      lines.push("补签：月历查询失败");
      return cfgNow;
    }
    var missed = ml.data.list.filter(function (x) {
      var dy = String(x.day || x.day2 || "").replace(/-/g, "");
      return dy.length === 8 && dy.slice(0, 6) === parts.yyyymm && dy < parts.ymd && Number(x.is_sgin) === 0;
    });
    missed.sort(function (a, b) { return String(a.day).localeCompare(String(b.day)); });
    var todo = missed.slice(0, wc);
    if (!todo.length) {
      lines.push("补签：本月无需补签（本周剩 " + wc + " 次）");
      return cfgNow;
    }
    var okDays = [], lastErr = "";
    var chain = Promise.resolve();
    todo.forEach(function (item) {
      chain = chain.then(function () {
        if (lastErr) return;
        var dy = String(item.day || item.day2 || "").replace(/-/g, "");
        return alSleep(700).then(function () {
          return c.api("crm.activity.sign.in.sign", { day: dy });
        }).then(function (rj) {
          if (rj && rj.errCode === 10000) okDays.push(String(item.day2 || dy).slice(5));
          else lastErr = (rj && rj.errMsg) || "补签失败";
        });
      });
    });
    return chain.then(function () {
      return alSleep(500).then(function () {
        return c.signConfig().then(function (cfg2) {
          var fin = cfg2.ok ? cfg2 : cfgNow;
          var txt = "补签：成功补 " + okDays.length + " 天";
          if (okDays.length) txt += "（" + okDays.join("、") + "）";
          if (lastErr) txt += "，中断：" + lastErr;
          txt += "；本周剩 " + Number(fin.d.week_count || 0) + " 次";
          lines.push(txt);
          return fin;
        });
      });
    });
  }).catch(function () {
    lines.push("补签：执行异常已跳过");
    return cfgNow;
  });
}

function alRunProfile(c, args, lines) {
  if (!args.autoProfile) return c.detail().then(function () { lines.push("资料任务：开关已关闭"); });
  return c.detail().then(function (res) {
    if (!res.ok) { lines.push("资料任务：资料查询失败（" + res.errMsg + "）"); return; }
    return c.signConfig().then(function (sc) {
      var d = res.d || {};
      var cd = sc.ok ? Number((sc.d.task || {}).complete_data || 0) : -1;
      var perfectDone = (Number(d.is_perfect) === 1) || (cd > 0);
      if (perfectDone) {
        lines.push("资料100积分：资料已完善（任务已完成态）");
        return;
      }
      var given = args._given || {};
      var nick = given.nickName && args.nickName ? args.nickName : (d.nickname || args.nickName || ("茶友" + Math.floor(1000 + Math.random() * 9000)));
      var gender = given.gender ? args.gender : ((d.gender !== undefined && d.gender !== null && d.gender !== "") ? d.gender : args.gender);
      var birthday = given.birthday ? args.birthday : (d.birthday || args.birthday);
      var province = d.province || args.province;
      var city = d.city || args.city;
      var area = d.area || args.area;
      var payload = {
        nickname: String(nick),
        gender: String(gender),
        birthday: String(birthday || ""),
        province: String(province || ""),
        city: String(city || ""),
        area: String(area || "")
      };
      if (d.mobile) payload.mobile = String(d.mobile);
      if (d.avatar) payload.avatar = String(d.avatar);
      payload.platform = "WECHAT";
      payload.thirdparty_type = c.ctx.unionid ? "unionid" : "openid";
      payload.thirdparty_id = c.ctx.unionid || c.ctx.openid;
      var b0 = Number(d.bonus);
      return c.api("crm.member.perfect", payload).then(function (pf) {
        return alSleep(800).then(function () {
          return c.detail().then(function (res2) {
            var b1 = res2.ok ? Number(res2.d.bonus) : NaN;
            var isB = pf && pf.data ? Number(pf.data.is_bonus || 0) : 0;
            if (pf && pf.errCode === 10000 && ((isFinite(b1) && isFinite(b0) && b1 > b0) || isB === 1)) {
              var gain = isFinite(b1) && isFinite(b0) && b1 > b0 ? (b1 - b0) : 100;
              lines.push("资料100积分：已自动完善资料并领取 +" + gain + "积分");
            } else if (pf && pf.errCode === 10000) {
              var np = (res2.ok && res2.d.is_perfect !== undefined) ? res2.d.is_perfect : "?";
              lines.push("资料100积分：资料已提交（服务端未发分 is_bonus=" + isB + "，完善态=" + np + "）");
            } else {
              lines.push("资料100积分：提交失败（" + ((pf && pf.errMsg) || "未知错误") + "）");
            }
          });
        });
      });
    });
  });
}

function alRunTasks(c, args, lines) {
  return c.api("crm.activity.msg.check50", {}).then(function (c50) {
    if (c50 && c50.errCode === 10000 && c50.data) {
      var isSign = String(c50.data.is_sign);
      if (isSign === "2") {
        return alSleep(400).then(function () {
          return c.api("crm.activity.msg.get50", {}).then(function (g50) {
            if (g50 && g50.errCode === 10000) {
              var pt = g50.data && g50.data.integral !== undefined ? Number(g50.data.integral) : (Number(c50.data.integral) || 50);
              lines.push("订阅保持奖励：领取成功 +" + pt + "积分");
            } else {
              lines.push("订阅保持奖励：领取失败（" + ((g50 && g50.errMsg) || "") + "）");
            }
          });
        });
      }
      lines.push("订阅保持奖励：50积分已领取");
    } else {
      lines.push("订阅保持奖励：状态查询失败");
    }
  }).then(function () {
    if (!args.shareTask) return;
    return c.detail().then(function (d0) {
      if (!d0.ok) { lines.push("分享积分：余额查询失败"); return; }
      var st = alGet(AL_STATE, {}) || {};
      var wk = alWeekKey();
      if (!st.shareWeek || st.shareWeek.key !== wk) st.shareWeek = { key: wk, earned: 0, capped: false };
      if (Number(st.shareWeek.earned || 0) >= args.shareCap) st.shareWeek.capped = true;
      if (st.shareWeek.capped) {
        alSet(AL_STATE, Object.assign(alGet(AL_STATE, {}) || {}, { shareWeek: st.shareWeek }));
        lines.push("分享积分：本周奖励已领满（上限 " + args.shareCap + " 积分）");
        return;
      }
      return c.api("crm.activity.get.in.all", {}).then(function (ga) {
        var bp = ga && ga.data && ga.data.bonus_prize_info ? ga.data.bonus_prize_info : {};
        var actId = bp.id || "106";
        var actName = bp.name || "积分抽奖";
        var earnedRun = 0, cnt = 0, stopReason = "";
        var bal = Number(d0.d.bonus);
        var maxRounds = 12;
        var step = function (i) {
          if (i >= maxRounds) return Promise.resolve();
          if (Number(st.shareWeek.earned || 0) >= args.shareCap) { stopReason = "cap"; return Promise.resolve(); }
          var rnd = Math.random().toString(36).slice(2, 14);
          var memberPart = c.ctx.auth.memberId || "m";
          var sn = "pointlottery_" + memberPart + "_" + rnd;
          return c.api("crm.activity.share.integral", { sn: sn, activity_id: String(actId), activity_name: String(actName), type: "2" }).then(function (sh) {
            return alSleep(700).then(function () {
              return c.detail().then(function (dn) {
                if (sh && sh.errCode !== 10000) {
                  var m = sh.errMsg || "领取受限";
                  if (/上限|最多|已达/.test(m)) { st.shareWeek.capped = true; stopReason = "cap"; }
                  else stopReason = m;
                  return;
                }
                if (dn.ok && typeof dn.d.bonus === "number" && isFinite(bal) && dn.d.bonus > bal) {
                  var gain = dn.d.bonus - bal;
                  bal = dn.d.bonus;
                  earnedRun += gain;
                  cnt++;
                  st.shareWeek.earned = Number(st.shareWeek.earned || 0) + gain;
                  if (st.shareWeek.earned >= args.shareCap) { st.shareWeek.capped = true; stopReason = "cap"; return; }
                } else if (dn.ok && typeof dn.d.bonus === "number" && isFinite(bal) && dn.d.bonus <= bal) {
                  st.shareWeek.capped = true;
                  stopReason = "cap";
                  return;
                } else {
                  stopReason = "积分变动确认超时";
                  return;
                }
                return step(i + 1);
              });
            });
          });
        };
        return step(0).then(function () {
          alSet(AL_STATE, Object.assign(alGet(AL_STATE, {}) || {}, { shareWeek: st.shareWeek }));
          var txt = "分享积分：";
          if (cnt > 0) txt += "完成 " + cnt + " 次，+" + earnedRun + "积分";
          else if (st.shareWeek.capped) txt += "本周已领满";
          else txt += "未完成";
          if (st.shareWeek.capped) txt += "（本周 " + args.shareCap + " 积分上限已达）";
          else if (stopReason && cnt === 0) txt += "（" + stopReason + "）";
          lines.push(txt);
        });
      });
    });
  });
}

function alMain() {
  var finished = false;
  function finish() {
    if (finished) return;
    finished = true;
    $done();
  }

  var args = alArgs();
  var parts = alNowParts();
  var auth = alGet(AL_STORE, {}) || {};
  var lines = [];

  if (!auth.token && !(auth.openid && auth.unionid)) {
    alNotify(AL_NAME, "尚未获取登录凭据", "请打开「1点点 alittleTea+」小程序，进入「我的」");
    finish();
    return;
  }

  var c = alCreateClient(auth);
  var pre = (auth.openid && auth.unionid) ? c.refresh() : Promise.resolve({ ok: !!auth.token, errMsg: "无openid/unionid，使用已存token" });

  pre.then(function (r) {
    if (!r.ok && !c.ctx.token) {
      alNotify(AL_NAME, "登录过期，自动续期失败", r.errMsg || "请重新打开「1点点 alittleTea+」小程序更新登录凭据");
      finish();
      return null;
    }
    return c.detail().then(function (d0) {
      if (!d0.ok) {
        alNotify(AL_NAME, "登录态校验失败", (d0.errMsg || "无效的token") + "；请打开一次「1点点 alittleTea+」小程序更新登录凭据");
        finish();
        return null;
      }
      if (Number(c.ctx.auth.isMember) === 2) {
        alNotify(AL_NAME, "非正式会员", "账号尚未开通一点点会员，请先在小程序完成入会");
        finish();
        return null;
      }
      var startBonus = Number(d0.d.bonus);
      var phone = alMaskPhone(d0.d.mobile || auth.mobile);
      var tag = phone || "会员账号";
      return alRunSign(c, args, parts, lines).then(function () {
        return alRunProfile(c, args, lines);
      }).then(function () {
        return alRunTasks(c, args, lines);
      }).then(function () {
        return alSleep(800).then(function () { return c.detail(); });
      }).then(function (df) {
        var fin = df.ok ? df.d : null;
        if (fin && isFinite(startBonus) && typeof fin.bonus === "number" && fin.bonus !== startBonus) {
          var diff = fin.bonus - startBonus;
          lines.push("积分变动：" + (diff > 0 ? "+" : "") + diff + "（当前积分 " + fin.bonus + "）");
        } else if (fin && typeof fin.bonus === "number") {
          lines.push("当前积分：" + fin.bonus);
        }
        alNotify(AL_NAME + " · " + tag, lines[0] ? lines[0].replace(/^签到：/, "") : "执行完成", lines.join("\n"));
        console.log("[" + AL_NAME + "] 完成 " + lines.join(" | ").slice(0, 300));
        alSet(AL_STATE, Object.assign(alGet(AL_STATE, {}) || {}, { lastRun: Date.now(), lastLines: lines }));
        finish();
      });
    });
  }).catch(function (e) {
    alNotify(AL_NAME, "脚本异常", String((e && e.message) || e).slice(0, 100));
    finish();
  });
}

function alMode() {
  var arg = typeof $argument !== "undefined" ? String($argument || "") : "";
  if (/(?:^|&)mode=capture(?:&|$)/.test(arg)) return "capture";
  if (/(?:^|&)mode=task(?:&|$)/.test(arg)) return "task";
  return (typeof $request !== "undefined" && $request && $request.headers) ? "capture" : "task";
}

(function () {
  try {
    var hasReq = typeof $request !== "undefined" && $request && $request.headers;
    if (alMode() === "capture" && hasReq) {
      var arg = typeof $argument !== "undefined" ? String($argument || "") : "";
      if (/(?:^|&)capture=0(?:&|$)/.test(arg)) $done({});
      else alCapture();
    } else {
      alMain();
    }
  } catch (e) {
    if ((typeof $response !== "undefined" && $response) || (typeof $request !== "undefined" && $request)) {
      try { $done({}); } catch (e2) {}
    } else {
      try { alNotify(AL_NAME, "运行异常", String(e)); $done(); } catch (e3) {}
    }
  }
})();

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
