/*
一点万象签到 · 青龙版
cron: 1 0 * * *
new Env('一点万象签到');

青龙环境变量  QL_MIXC
取值位置  在一点万象 App 进入万象星签到页，查看 /mixc/gateway 中 platform 为 h5 的请求。
必填内容  取表单正文的 token、deviceParams、mallNo，分别进行一次 URL 解码。deviceParams 保持字符串，mallNo 为当前商场编号。
补充说明  platform 用 h5。可保留 appId、appVersion、osVersion 等同名表单项。不要填整个表单字符串。

变量值示例（只粘贴下一行 JSON，替换示例值，不加外层引号）
{"token":"示例","deviceParams":"示例","mallNo":"示例","platform":"h5"}

已有 Surge 数据可用 mixc_signin_params。直接填该键保存的 JSON 对象，不要再套一层键名。
仅使用本人凭据。青龙不会自动同步手机数据，请在面板填写，勿将真实值写入脚本。
使用 Node.js 22 或更高版本。只需上传本文件，运行组件已内置。

原作 怎么肥事（Surge 适配：leoqyellow）
https://github.com/ZenmoFeiShi/Qx
*/
const config = {"title": "一点万象签到", "env": "QL_MIXC", "keys": ["mixc_signin_params"], "timeout": 60};

function task({$argument, $persistentStore, $httpClient, $notification, $done, console}, module, exports) {
// ---- Surge 平台层（适配新增，签到逻辑与原版一致）----
const surgeArg = typeof $argument !== "undefined" ? String($argument || "") : "";
function surgeArgVal(key) {
  const m = surgeArg.match(new RegExp("(?:^|&)" + key + "=([^&]*)"));
  return m ? m[1] : "";
}
const surgeNotifyEnabled = surgeArgVal("notify") !== "0";
const surgeCaptureEnabled = surgeArgVal("capture") !== "0";
const surgeHasRequest = typeof $request !== "undefined" && !!$request;
const surgeHasResponse = typeof $response !== "undefined" && !!$response;
const surgeMode = surgeArgVal("mode") === "capture" ? "capture"
  : surgeArgVal("mode") === "task" ? "task"
  : (surgeHasRequest || surgeHasResponse) ? "capture" : "task";
function surgeNotify(title, subtitle, body, opts) {
  if (!surgeNotifyEnabled) return;
  const url = opts && (opts["open-url"] || opts.openUrl || opts.url);
  if (url) $notification.post(title, subtitle || "", body || "", { action: "open-url", url: String(url) });
  else $notification.post(title, subtitle || "", body || "");
}

// CK 捕获通知：每次捕获都通知，同一脚本 60 秒内只弹一次，避免刷屏
function surgeCkDue(lastAt) {
  return surgeNotifyEnabled && Date.now() - (Number(lastAt) || 0) >= 60000;
}

const STORE_KEY = "mixc_signin_params";

function readStore() {
  const v = $persistentStore.read(STORE_KEY);
  if (!v) return null;
  try { return JSON.parse(v); } catch (e) { return null; }
}

function writeStore(obj) {
  return $persistentStore.write(JSON.stringify(obj), STORE_KEY);
}

function notify(title, sub, body) {
  surgeNotify(title, sub, body);
}

function finish() { $done(); }

function passthrough() {
  if (typeof $done === "function") $done({});
}

function httpPost(url, headers, body, cb) {
  $httpClient.post({ url: url, headers: headers, body: body, timeout: 15 }, function (err, resp, data) {
    if (err) cb(typeof err === "string" ? err : JSON.stringify(err), null);
    else if (resp.status >= 400) cb("HTTP " + resp.status, null);
    else cb(null, data);
  });
}

function parseForm(str) {
  const out = {};
  if (!str) return out;
  str.split("&").forEach(function (kv) {
    const i = kv.indexOf("=");
    if (i < 0) return;
    const k = kv.substring(0, i);
    const v = kv.substring(i + 1);
    try { out[k] = decodeURIComponent(v); } catch (e) { out[k] = v; }
  });
  return out;
}

const SECRET = "P@Gkbu0shTNHjhM!7F";

function md5(string) {
  function RL(x, c) { return (x << c) | (x >>> (32 - c)); }
  function AU(x, y) {
    const x4 = (x & 0x40000000), y4 = (y & 0x40000000);
    const x8 = (x & 0x80000000), y8 = (y & 0x80000000);
    const r = (x & 0x3FFFFFFF) + (y & 0x3FFFFFFF);
    if (x4 & y4) return (r ^ 0x80000000 ^ x8 ^ y8);
    if (x4 | y4) { if (r & 0x40000000) return (r ^ 0xC0000000 ^ x8 ^ y8); else return (r ^ 0x40000000 ^ x8 ^ y8); }
    return (r ^ x8 ^ y8);
  }
  function F(x, y, z) { return (x & y) | ((~x) & z); }
  function G(x, y, z) { return (x & z) | (y & (~z)); }
  function H(x, y, z) { return (x ^ y ^ z); }
  function I(x, y, z) { return (y ^ (x | (~z))); }
  function FF(a, b, c, d, x, s, ac) { a = AU(a, AU(AU(F(b, c, d), x), ac)); return AU(RL(a, s), b); }
  function GG(a, b, c, d, x, s, ac) { a = AU(a, AU(AU(G(b, c, d), x), ac)); return AU(RL(a, s), b); }
  function HH(a, b, c, d, x, s, ac) { a = AU(a, AU(AU(H(b, c, d), x), ac)); return AU(RL(a, s), b); }
  function II(a, b, c, d, x, s, ac) { a = AU(a, AU(AU(I(b, c, d), x), ac)); return AU(RL(a, s), b); }
  function CW(str) {
    let lWC; const lML = str.length, lNWT = lML + 8;
    const lNW = ((lNWT - (lNWT % 64)) / 64 + 1) * 16;
    const lWA = Array(lNW - 1); let lBP = 0, lBC = 0;
    while (lBC < lML) { lWC = (lBC - (lBC % 4)) / 4; lBP = (lBC % 4) * 8; lWA[lWC] = (lWA[lWC] | (str.charCodeAt(lBC) << lBP)); lBC++; }
    lWC = (lBC - (lBC % 4)) / 4; lBP = (lBC % 4) * 8; lWA[lWC] = lWA[lWC] | (0x80 << lBP);
    lWA[lNW - 2] = lML << 3; lWA[lNW - 1] = lML >>> 29; return lWA;
  }
  function WTH(lV) { let WTHV = "", WTHVT = "", lByte, lCount; for (lCount = 0; lCount <= 3; lCount++) { lByte = (lV >>> (lCount * 8)) & 255; WTHVT = "0" + lByte.toString(16); WTHV += WTHVT.substr(WTHVT.length - 2, 2); } return WTHV; }
  function U8E(s) { s = s.replace(/\r\n/g, "\n"); let u = ""; for (let n = 0; n < s.length; n++) { const c = s.charCodeAt(n); if (c < 128) { u += String.fromCharCode(c); } else if ((c > 127) && (c < 2048)) { u += String.fromCharCode((c >> 6) | 192); u += String.fromCharCode((c & 63) | 128); } else { u += String.fromCharCode((c >> 12) | 224); u += String.fromCharCode(((c >> 6) & 63) | 128); u += String.fromCharCode((c & 63) | 128); } } return u; }
  let x = [], k, AA, BB, CC, DD, a, b, c, d;
  const S11 = 7, S12 = 12, S13 = 17, S14 = 22, S21 = 5, S22 = 9, S23 = 14, S24 = 20, S31 = 4, S32 = 11, S33 = 16, S34 = 23, S41 = 6, S42 = 10, S43 = 15, S44 = 21;
  string = U8E(string); x = CW(string);
  a = 0x67452301; b = 0xEFCDAB89; c = 0x98BADCFE; d = 0x10325476;
  for (k = 0; k < x.length; k += 16) {
    AA = a; BB = b; CC = c; DD = d;
    a = FF(a, b, c, d, x[k + 0], S11, 0xD76AA478); d = FF(d, a, b, c, x[k + 1], S12, 0xE8C7B756); c = FF(c, d, a, b, x[k + 2], S13, 0x242070DB); b = FF(b, c, d, a, x[k + 3], S14, 0xC1BDCEEE);
    a = FF(a, b, c, d, x[k + 4], S11, 0xF57C0FAF); d = FF(d, a, b, c, x[k + 5], S12, 0x4787C62A); c = FF(c, d, a, b, x[k + 6], S13, 0xA8304613); b = FF(b, c, d, a, x[k + 7], S14, 0xFD469501);
    a = FF(a, b, c, d, x[k + 8], S11, 0x698098D8); d = FF(d, a, b, c, x[k + 9], S12, 0x8B44F7AF); c = FF(c, d, a, b, x[k + 10], S13, 0xFFFF5BB1); b = FF(b, c, d, a, x[k + 11], S14, 0x895CD7BE);
    a = FF(a, b, c, d, x[k + 12], S11, 0x6B901122); d = FF(d, a, b, c, x[k + 13], S12, 0xFD987193); c = FF(c, d, a, b, x[k + 14], S13, 0xA679438E); b = FF(b, c, d, a, x[k + 15], S14, 0x49B40821);
    a = GG(a, b, c, d, x[k + 1], S21, 0xF61E2562); d = GG(d, a, b, c, x[k + 6], S22, 0xC040B340); c = GG(c, d, a, b, x[k + 11], S23, 0x265E5A51); b = GG(b, c, d, a, x[k + 0], S24, 0xE9B6C7AA);
    a = GG(a, b, c, d, x[k + 5], S21, 0xD62F105D); d = GG(d, a, b, c, x[k + 10], S22, 0x2441453); c = GG(c, d, a, b, x[k + 15], S23, 0xD8A1E681); b = GG(b, c, d, a, x[k + 4], S24, 0xE7D3FBC8);
    a = GG(a, b, c, d, x[k + 9], S21, 0x21E1CDE6); d = GG(d, a, b, c, x[k + 14], S22, 0xC33707D6); c = GG(c, d, a, b, x[k + 3], S23, 0xF4D50D87); b = GG(b, c, d, a, x[k + 8], S24, 0x455A14ED);
    a = GG(a, b, c, d, x[k + 13], S21, 0xA9E3E905); d = GG(d, a, b, c, x[k + 2], S22, 0xFCEFA3F8); c = GG(c, d, a, b, x[k + 7], S23, 0x676F02D9); b = GG(b, c, d, a, x[k + 12], S24, 0x8D2A4C8A);
    a = HH(a, b, c, d, x[k + 5], S31, 0xFFFA3942); d = HH(d, a, b, c, x[k + 8], S32, 0x8771F681); c = HH(c, d, a, b, x[k + 11], S33, 0x6D9D6122); b = HH(b, c, d, a, x[k + 14], S34, 0xFDE5380C);
    a = HH(a, b, c, d, x[k + 1], S31, 0xA4BEEA44); d = HH(d, a, b, c, x[k + 4], S32, 0x4BDECFA9); c = HH(c, d, a, b, x[k + 7], S33, 0xF6BB4B60); b = HH(b, c, d, a, x[k + 10], S34, 0xBEBFBC70);
    a = HH(a, b, c, d, x[k + 13], S31, 0x289B7EC6); d = HH(d, a, b, c, x[k + 0], S32, 0xEAA127FA); c = HH(c, d, a, b, x[k + 3], S33, 0xD4EF3085); b = HH(b, c, d, a, x[k + 6], S34, 0x4881D05);
    a = HH(a, b, c, d, x[k + 9], S31, 0xD9D4D039); d = HH(d, a, b, c, x[k + 12], S32, 0xE6DB99E5); c = HH(c, d, a, b, x[k + 15], S33, 0x1FA27CF8); b = HH(b, c, d, a, x[k + 2], S34, 0xC4AC5665);
    a = II(a, b, c, d, x[k + 0], S41, 0xF4292244); d = II(d, a, b, c, x[k + 7], S42, 0x432AFF97); c = II(c, d, a, b, x[k + 14], S43, 0xAB9423A7); b = II(b, c, d, a, x[k + 5], S44, 0xFC93A039);
    a = II(a, b, c, d, x[k + 12], S41, 0x655B59C3); d = II(d, a, b, c, x[k + 3], S42, 0x8F0CCC92); c = II(c, d, a, b, x[k + 10], S43, 0xFFEFF47D); b = II(b, c, d, a, x[k + 1], S44, 0x85845DD1);
    a = II(a, b, c, d, x[k + 8], S41, 0x6FA87E4F); d = II(d, a, b, c, x[k + 15], S42, 0xFE2CE6E0); c = II(c, d, a, b, x[k + 6], S43, 0xA3014314); b = II(b, c, d, a, x[k + 13], S44, 0x4E0811A1);
    a = II(a, b, c, d, x[k + 4], S41, 0xF7537E82); d = II(d, a, b, c, x[k + 11], S42, 0xBD3AF235); c = II(c, d, a, b, x[k + 2], S43, 0x2AD7D2BB); b = II(b, c, d, a, x[k + 9], S44, 0xEB86D391);
    a = AU(a, AA); b = AU(b, BB); c = AU(c, CC); d = AU(d, DD);
  }
  return (WTH(a) + WTH(b) + WTH(c) + WTH(d)).toLowerCase();
}

function calcSign(p) {
  const keys = Object.keys(p).sort();
  let t = "";
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i], v = p[k];
    if (v || v === 0 || v === "") t += k + "=" + v + "&";
  }
  return md5(t + SECRET);
}

function pad2(n) { return n < 10 ? "0" + n : "" + n; }
function nowDate() {
  const d = new Date();
  return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()) + " " + pad2(d.getHours()) + ":" + pad2(d.getMinutes()) + ":" + pad2(d.getSeconds());
}

const KEEP = ["X-Mixc-Swimlane", "appId", "appVersion", "deviceParams", "imei", "mallNo", "osVersion", "params", "platform", "token"];

function doCapture() {
  const url = $request.url || "";
  if (url.indexOf("/mixc/gateway") < 0) { passthrough(); return; }
  const form = parseForm($request.body || "");
  if (form.platform !== "h5" || !form.token || !form.deviceParams) { passthrough(); return; }
  const saved = {};
  for (let i = 0; i < KEEP.length; i++) {
    const k = KEEP[i];
    if (form[k] !== undefined) saved[k] = form[k];
  }
  if (!saved.appId) saved.appId = "68a91a5bac6a4f3e91bf4b42856785c6";
  if (!saved.platform) saved.platform = "h5";
  if (!saved.apiVersion) saved.apiVersion = "1.0";
  const prev = readStore();
  const changed = !prev || prev.token !== saved.token || prev.mallNo !== saved.mallNo;
  const ckDue = surgeCkDue(prev && prev.ckNotifyAt);
  saved.ckNotifyAt = ckDue ? Date.now() : ((prev && prev.ckNotifyAt) || 0);
  writeStore(saved);
  if (ckDue) notify("万象星签到", changed ? "签到参数已更新" : "签到参数已保存", "商场 " + saved.mallNo + " · 之后将每天自动签到");
  passthrough();
}

function buildBody(p) {
  const parts = [];
  Object.keys(p).forEach(function (k) {
    parts.push(k + "=" + encodeURIComponent(p[k]));
  });
  return parts.join("&");
}

function b64encode(str) {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let out = "", i = 0;
  const bytes = [];
  for (let n = 0; n < str.length; n++) {
    const c = str.charCodeAt(n);
    if (c < 128) bytes.push(c);
    else if (c < 2048) { bytes.push((c >> 6) | 192); bytes.push((c & 63) | 128); }
    else { bytes.push((c >> 12) | 224); bytes.push(((c >> 6) & 63) | 128); bytes.push((c & 63) | 128); }
  }
  while (i < bytes.length) {
    const b1 = bytes[i++];
    const b2 = i < bytes.length ? bytes[i++] : NaN;
    const b3 = i < bytes.length ? bytes[i++] : NaN;
    const e1 = b1 >> 2;
    const e2 = ((b1 & 3) << 4) | (b2 >> 4);
    let e3 = ((b2 & 15) << 2) | (b3 >> 6);
    let e4 = b3 & 63;
    if (isNaN(b2)) { e3 = e4 = 64; }
    else if (isNaN(b3)) { e4 = 64; }
    out += chars.charAt(e1) + chars.charAt(e2) + (e3 === 64 ? "=" : chars.charAt(e3)) + (e4 === 64 ? "=" : chars.charAt(e4));
  }
  return out;
}

function doSign() {
  const cfg = readStore();
  if (!cfg || !cfg.token) {
    notify("万象星签到", "尚未保存签到参数", "请在一点万象 App 打开万象星签到页");
    finish();
    return;
  }
  const ms = Date.now();
  const p = {
    "X-Mixc-Swimlane": cfg["X-Mixc-Swimlane"] || "s1",
    action: "mixc.app.memberSign.sign",
    apiVersion: cfg.apiVersion || "1.0",
    appId: cfg.appId || "68a91a5bac6a4f3e91bf4b42856785c6",
    appVersion: cfg.appVersion || "4.2.0",
    date: nowDate(),
    deviceParams: cfg.deviceParams,
    imei: cfg.imei || "",
    mallNo: cfg.mallNo,
    osVersion: cfg.osVersion || "26.5",
    params: b64encode(JSON.stringify({ mallNo: cfg.mallNo })),
    platform: "h5",
    t: "" + ms,
    timestamp: "" + (ms + 3),
    token: cfg.token
  };
  p.sign = calcSign(p);
  const headers = {
    "Content-Type": "application/x-www-form-urlencoded",
    "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) crland/4.4.0 grayscale/0 /MIXCAPP/4.2.0 AnalysysAgent/Hybrid",
    "Origin": "https://app.mixcapp.com",
    "Referer": "https://app.mixcapp.com/m/m-" + cfg.mallNo + "/signIn?mallNo=" + cfg.mallNo,
    "Accept": "application/json, text/plain, */*",
    "Accept-Language": "zh-CN,zh-Hans;q=0.9"
  };
  httpPost("https://app.mixcapp.com/mixc/gateway", headers, buildBody(p), function (err, body) {
    if (err) { notify("万象星签到", "请求异常 ❌", "" + err); finish(); return; }
    let r = null;
    try { r = JSON.parse(body); } catch (e) { notify("万象星签到", "解析失败 ❌", "请检查接口返回和登录状态"); finish(); return; }
    if (r.code === 0 && r.data) {
      const got = r.data.point != null ? r.data.point : (r.data.signDataMap && r.data.signDataMap.todayPoint);
      const total = r.data.userPoints != null ? r.data.userPoints : "";
      notify("万象星签到", "签到成功 🎉", "本次+" + got + "积分" + (total !== "" ? " · 当前" + total : ""));
    } else if (r.message && r.message.indexOf("已签到") >= 0) {
      notify("万象星签到", "今日已签到 ✅", r.message);
    } else if (r.message && (r.message.indexOf("频繁") >= 0 || r.message.indexOf("稍后") >= 0)) {
      notify("万象星签到", "请求频繁 ⏳", r.message + "，请稍后查看签到状态");
    } else if (r.code === 401 || (r.message && (r.message.indexOf("登录") >= 0 || r.message.indexOf("token") >= 0))) {
      notify("万象星签到", "登录态失效 ❌", "请在一点万象 App 重新打开万象星签到页");
    } else {
      notify("万象星签到", "签到失败 ❌", "code=" + r.code + " " + (r.message || ""));
    }
    finish();
  });
}

if (surgeMode === "capture" && surgeHasRequest && $request.url) {
  if (surgeCaptureEnabled) doCapture();
  else passthrough();
} else {
  doSign();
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
