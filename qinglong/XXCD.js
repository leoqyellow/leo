/*
星星充电签到与任务 · 青龙版
cron: 50 8 * * *
new Env('星星充电签到与任务');

青龙环境变量  QL_XXCD
取值位置  星星充电小程序的「星积分」，查看 gateway.sccncdn.com 或 gateway.starcharge.com 的 /apph5/ 请求。
必填内容  token 填请求头 Authorization 去掉 Bearer 和空格后的值，或取网址参数 longToken 或 token 解码后的值。
补充说明  userId 对应 userid，openId 对应 x-uid。expireTime 是实际过期时间的毫秒时间戳，不确定时省略。

变量值示例（只粘贴下一行 JSON，替换示例值，不加外层引号）
{"token":"示例"}

已有 Surge 数据可用 xxcd_qx_auth_v1。直接填该键保存的 JSON 对象，不要再套一层键名。
仅使用本人凭据。青龙不会自动同步手机数据，请在面板填写，勿将真实值写入脚本。
使用 Node.js 22 或更高版本。只需上传本文件，运行组件已内置。

原作 TG@ZenMoFiShi（Surge 适配：leoqyellow）
https://github.com/ZenmoFeiShi/Qx
*/
const config = {"title": "星星充电签到与任务", "env": "QL_XXCD", "keys": ["xxcd_qx_auth_v1"], "timeout": 120};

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
const XXCD_NAME = "星星充电";
const XXCD_AUTH_KEY = "xxcd_qx_auth_v1";
const XXCD_SM2_PUB = "04BF7E8F5399634458895E49D71CD042C32BA22773EC929DCD8E9228BDF877F0929AAE8B12B7FCDF25D2BF63517CD23AC2737A9C78958BB0849C767DE4FC1A29CA";
const XXCD_HOSTS = ["https://gateway.starcharge.com", "https://gateway.sccncdn.com"];
const XXCD_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 27_2_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.81(0x1800512c) NetType/WIFI Language/zh_CN miniProgram/wxb8e2ba3a621b447d";

function xxcdUtf8(str) {
  const out = [];
  for (let i = 0; i < str.length; i++) {
    let c = str.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) {
      const c2 = str.charCodeAt(i + 1);
      if (c2 >= 0xdc00 && c2 <= 0xdfff) {
        c = 0x10000 + ((c - 0xd800) << 10) + (c2 - 0xdc00);
        i++;
      }
    }
    if (c < 0x80) out.push(c);
    else if (c < 0x800) {
      out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    } else if (c < 0x10000) {
      out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    } else {
      out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
  }
  return out;
}

function xxcdBytesToHex(arr) {
  let s = "";
  for (let i = 0; i < arr.length; i++) {
    const b = arr[i] & 255;
    s += (b < 16 ? "0" : "") + b.toString(16);
  }
  return s;
}

function xxcdHexToBytes(hex) {
  const out = [];
  let h = hex.length % 2 ? "0" + hex : hex;
  for (let i = 0; i < h.length; i += 2) out.push(parseInt(h.substr(i, 2), 16));
  return out;
}

function xxcdMd5(input) {
  const msg = typeof input === "string" ? xxcdUtf8(input) : input.slice();
  const len = msg.length;
  const bitLen = len * 8;
  const padLen = (56 - ((len + 1) % 64) + 64) % 64;
  const bytes = msg.concat([0x80], new Array(padLen).fill(0));
  const lo = bitLen >>> 0;
  const hi = Math.floor(bitLen / 4294967296) >>> 0;
  bytes.push(lo & 255, (lo >>> 8) & 255, (lo >>> 16) & 255, (lo >>> 24) & 255, hi & 255, (hi >>> 8) & 255, (hi >>> 16) & 255, (hi >>> 24) & 255);
  if (!xxcdMd5.K) {
    xxcdMd5.K = [];
    for (let i = 0; i < 64; i++) xxcdMd5.K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) >>> 0;
  }
  const K = xxcdMd5.K;
  const S = [7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21];
  let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
  for (let off = 0; off < bytes.length; off += 64) {
    const M = new Array(16);
    for (let j = 0; j < 16; j++) {
      const p = off + j * 4;
      M[j] = (bytes[p] | (bytes[p + 1] << 8) | (bytes[p + 2] << 16) | (bytes[p + 3] << 24)) >>> 0;
    }
    let A = a0, B = b0, C = c0, D = d0;
    for (let i = 0; i < 64; i++) {
      let F, g;
      if (i < 16) {
        F = (B & C) | (~B & D);
        g = i;
      } else if (i < 32) {
        F = (D & B) | (~D & C);
        g = (5 * i + 1) % 16;
      } else if (i < 48) {
        F = B ^ C ^ D;
        g = (3 * i + 5) % 16;
      } else {
        F = C ^ (B | ~D);
        g = (7 * i) % 16;
      }
      const F2 = (F + A + K[i] + M[g]) >>> 0;
      const sh = S[i];
      const tmp = D;
      D = C;
      C = B;
      B = (B + (((F2 << sh) | (F2 >>> (32 - sh))) >>> 0)) >>> 0;
      A = tmp;
    }
    a0 = (a0 + A) >>> 0;
    b0 = (b0 + B) >>> 0;
    c0 = (c0 + C) >>> 0;
    d0 = (d0 + D) >>> 0;
  }
  let hex = "";
  const vals = [a0, b0, c0, d0];
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      const b = (vals[i] >>> (j * 8)) & 255;
      hex += (b < 16 ? "0" : "") + b.toString(16);
    }
  }
  return hex;
}

function xxcdSm3(input) {
  const msg = typeof input === "string" ? xxcdUtf8(input) : input.slice();
  const len = msg.length;
  const bitLen = len * 8;
  const padLen = (56 - ((len + 1) % 64) + 64) % 64;
  const bytes = msg.concat([0x80], new Array(padLen).fill(0));
  const hi = Math.floor(bitLen / 4294967296) >>> 0;
  const lo = bitLen >>> 0;
  bytes.push((hi >>> 24) & 255, (hi >>> 16) & 255, (hi >>> 8) & 255, hi & 255, (lo >>> 24) & 255, (lo >>> 16) & 255, (lo >>> 8) & 255, lo & 255);
  const V = [0x7380166f, 0x4914b2b9, 0x172442d7, 0xda8a0600, 0xa96f30bc, 0x163138aa, 0xe38dee4d, 0xb0fb0e4e];
  const rotl = (x, n) => {
    n %= 32;
    return n === 0 ? x >>> 0 : (((x << n) | (x >>> (32 - n))) >>> 0);
  };
  const P0 = x => (x ^ rotl(x, 9) ^ rotl(x, 17)) >>> 0;
  const P1 = x => (x ^ rotl(x, 15) ^ rotl(x, 23)) >>> 0;
  const W = new Array(68);
  const W1 = new Array(64);
  for (let off = 0; off < bytes.length; off += 64) {
    for (let j = 0; j < 16; j++) {
      const p = off + j * 4;
      W[j] = ((bytes[p] << 24) | (bytes[p + 1] << 16) | (bytes[p + 2] << 8) | bytes[p + 3]) >>> 0;
    }
    for (let j = 16; j < 68; j++) {
      W[j] = (P1((W[j - 16] ^ W[j - 9] ^ rotl(W[j - 3], 15)) >>> 0) ^ rotl(W[j - 13], 7) ^ W[j - 6]) >>> 0;
    }
    for (let j = 0; j < 64; j++) W1[j] = (W[j] ^ W[j + 4]) >>> 0;
    let A = V[0], B = V[1], C = V[2], D = V[3], E = V[4], F = V[5], G = V[6], H = V[7];
    for (let j = 0; j < 64; j++) {
      const T = j < 16 ? 0x79cc4519 : 0x7a879d8a;
      const SS1 = rotl((rotl(A, 12) + E + rotl(T, j)) >>> 0, 7);
      const SS2 = (SS1 ^ rotl(A, 12)) >>> 0;
      const FF = j < 16 ? (A ^ B ^ C) >>> 0 : ((A & B) | (A & C) | (B & C)) >>> 0;
      const GG = j < 16 ? (E ^ F ^ G) >>> 0 : ((E & F) | (~E & G)) >>> 0;
      const TT1 = (FF + D + SS2 + W1[j]) >>> 0;
      const TT2 = (GG + H + SS1 + W[j]) >>> 0;
      D = C;
      C = rotl(B, 9);
      B = A;
      A = TT1;
      H = G;
      G = rotl(F, 19);
      F = E;
      E = P0(TT2);
    }
    V[0] = (V[0] ^ A) >>> 0;
    V[1] = (V[1] ^ B) >>> 0;
    V[2] = (V[2] ^ C) >>> 0;
    V[3] = (V[3] ^ D) >>> 0;
    V[4] = (V[4] ^ E) >>> 0;
    V[5] = (V[5] ^ F) >>> 0;
    V[6] = (V[6] ^ G) >>> 0;
    V[7] = (V[7] ^ H) >>> 0;
  }
  const out = [];
  for (let i = 0; i < 8; i++) {
    out.push((V[i] >>> 24) & 255, (V[i] >>> 16) & 255, (V[i] >>> 8) & 255, V[i] & 255);
  }
  return out;
}

const XXCD_SM2 = (function () {
  const P = 0xFFFFFFFEFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF00000000FFFFFFFFFFFFFFFFn;
  const A = 0xFFFFFFFEFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF00000000FFFFFFFFFFFFFFFCn;
  const N = 0xFFFFFFFEFFFFFFFFFFFFFFFFFFFFFFFF7203DF6B21C6052B53BBF40939D54123n;
  const GX = 0x32C4AE2C1F1981195F9904466A39C9948FE30BBFF2660BE1715A4589334C74C7n;
  const GY = 0xBC3736A2F4F6779C59BDCEE36B692153D0A9877CC62A474002DF32E52139F0A0n;
  const mod = x => {
    const r = x % P;
    return r >= 0n ? r : r + P;
  };
  function inv(a) {
    let t = 0n, newt = 1n, r = P, newr = mod(a);
    while (newr !== 0n) {
      const q = r / newr;
      const nt = t - q * newt;
      t = newt;
      newt = nt;
      const nr = r - q * newr;
      r = newr;
      newr = nr;
    }
    if (r !== 1n) throw new Error("sm2 inverse");
    return t < 0n ? t + P : t;
  }
  const INF = { x: 0n, y: 1n, z: 0n };
  function jDouble(pt) {
    if (pt.z === 0n || pt.y === 0n) return INF;
    const X = pt.x, Y = pt.y, Z = pt.z;
    const Y2 = mod(Y * Y);
    const S = mod(4n * X * Y2);
    const Z2 = mod(Z * Z);
    const M = mod(3n * X * X + A * mod(Z2 * Z2));
    const X3 = mod(M * M - 2n * S);
    const Y3 = mod(M * (S - X3) - 8n * mod(Y2 * Y2));
    const Z3 = mod(2n * Y * Z);
    return { x: X3, y: Y3, z: Z3 };
  }
  function jAdd(p1, p2) {
    if (p1.z === 0n) return p2;
    if (p2.z === 0n) return p1;
    const Z1Z1 = mod(p1.z * p1.z);
    const Z2Z2 = mod(p2.z * p2.z);
    const U1 = mod(p1.x * Z2Z2);
    const U2 = mod(p2.x * Z1Z1);
    const S1 = mod(p1.y * p2.z * Z2Z2);
    const S2 = mod(p2.y * p1.z * Z1Z1);
    const H = mod(U2 - U1);
    const R = mod(S2 - S1);
    if (H === 0n) return R === 0n ? jDouble(p1) : INF;
    const H2 = mod(H * H);
    const H3 = mod(H * H2);
    const V = mod(U1 * H2);
    const X3 = mod(R * R - H3 - 2n * V);
    const Y3 = mod(R * (V - X3) - S1 * H3);
    const Z3 = mod(H * p1.z * p2.z);
    return { x: X3, y: Y3, z: Z3 };
  }
  function jMul(k, pt) {
    let result = INF, add = pt;
    while (k > 0n) {
      if (k & 1n) result = jAdd(result, add);
      add = jDouble(add);
      k >>= 1n;
    }
    return result;
  }
  function toAffine(pt) {
    if (pt.z === 0n) throw new Error("sm2 infinity");
    const zinv = inv(pt.z);
    const z2 = mod(zinv * zinv);
    const z3 = mod(z2 * zinv);
    return { x: mod(pt.x * z2), y: mod(pt.y * z3) };
  }
  function fixedHex(n, bytes) {
    let h = n.toString(16);
    const want = (bytes || 32) * 2;
    while (h.length < want) h = "0" + h;
    return h.slice(-want);
  }
  function randomScalar() {
    let h = "";
    for (let i = 0; i < 64; i++) h += Math.floor(Math.random() * 16).toString(16);
    return BigInt("0x" + h) % (N - 1n) + 1n;
  }
  function kdf(z, klen) {
    const out = [];
    let ct = 1;
    while (out.length < klen) {
      const ctb = [(ct >>> 24) & 255, (ct >>> 16) & 255, (ct >>> 8) & 255, ct & 255];
      const h = xxcdSm3(z.concat(ctb));
      for (let i = 0; i < h.length; i++) out.push(h[i]);
      ct++;
    }
    return out.slice(0, klen);
  }
  const pubBody = XXCD_SM2_PUB.slice(2);
  const PUB = { x: BigInt("0x" + pubBody.slice(0, 64)), y: BigInt("0x" + pubBody.slice(64, 128)), z: 1n };
  const G = { x: GX, y: GY, z: 1n };
  function encrypt(text) {
    const msg = xxcdUtf8(text);
    let k = randomScalar();
    while (k <= 0n || k >= N) k = randomScalar();
    const c1 = toAffine(jMul(k, G));
    const s = toAffine(jMul(k, PUB));
    const x2b = xxcdHexToBytes(fixedHex(s.x, 32));
    const y2b = xxcdHexToBytes(fixedHex(s.y, 32));
    const t = kdf(x2b.concat(y2b), msg.length);
    const c2 = [];
    for (let i = 0; i < msg.length; i++) c2.push((msg[i] ^ t[i]) & 255);
    const c3 = xxcdSm3(x2b.concat(msg, y2b));
    return "04" + fixedHex(c1.x, 32) + fixedHex(c1.y, 32) + xxcdBytesToHex(c2) + xxcdBytesToHex(c3);
  }
  return { encrypt: encrypt };
})();

function xxcdJson(text) {
  try {
    return JSON.parse(text || "{}");
  } catch (e) {
    return {};
  }
}

function xxcdHeader(headers, name) {
  const lower = name.toLowerCase();
  const keys = Object.keys(headers || {});
  for (let i = 0; i < keys.length; i++) {
    if (keys[i].toLowerCase() === lower) return headers[keys[i]];
  }
  return "";
}

function xxcdB64UrlDecode(str) {
  let s = String(str || "").replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let out = "";
  for (let i = 0; i < s.length; i += 4) {
    const a = chars.indexOf(s[i]);
    const b = chars.indexOf(s[i + 1]);
    const c = chars.indexOf(s[i + 2]);
    const d = chars.indexOf(s[i + 3]);
    const n = (a << 18) | (b << 12) | ((c < 0 ? 0 : c) << 6) | (d < 0 ? 0 : d);
    out += String.fromCharCode((n >> 16) & 255);
    if (s[i + 2] !== "=") out += String.fromCharCode((n >> 8) & 255);
    if (s[i + 3] !== "=") out += String.fromCharCode(n & 255);
  }
  return out;
}

function xxcdJwtPayload(token) {
  const parts = String(token || "").split(".");
  if (parts.length !== 3) return null;
  try {
    return xxcdJson(xxcdB64UrlDecode(parts[1]));
  } catch (e) {
    return null;
  }
}

function xxcdTokenExpireMs(token) {
  const payload = xxcdJwtPayload(token);
  if (!payload) return 0;
  if (payload.expireTime) return Number(payload.expireTime);
  if (payload.exp) return Number(payload.exp) * 1000;
  return 0;
}

function xxcdUuid4() {
  let out = "";
  for (let i = 0; i < 32; i++) {
    if (i === 8 || i === 12 || i === 16 || i === 20) out += "-";
    let r = Math.floor(Math.random() * 16);
    if (i === 12) r = 4;
    if (i === 16) r = (r & 3) | 8;
    out += r.toString(16);
  }
  return out;
}

function xxcdCstDate() {
  return new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
}

function xxcdFmtDate(ms) {
  if (!ms) return "未知";
  const d = new Date(Number(ms) + 8 * 3600000);
  return d.toISOString().slice(5, 10);
}

function xxcdUrlStringify(obj, encodeKeys) {
  const keys = Object.keys(obj);
  const out = [];
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    out.push((encodeKeys ? encodeURIComponent(k) : k) + "=" + obj[k]);
  }
  return out.join("&");
}

function xxcdClean(obj) {
  const out = {};
  const keys = Object.keys(obj || {});
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    const v = obj[k];
    if (v !== undefined && v !== null && v !== "") out[k] = v;
  }
  return out;
}

function xxcdSign(params, timestamp) {
  const obj = {};
  const withTs = Object.assign({}, params, { timestamp: timestamp });
  Object.keys(withTs).sort().forEach(k => {
    obj[k] = withTs[k];
  });
  const raw = xxcdUrlStringify(obj, false);
  return xxcdMd5(xxcdMd5(raw) + timestamp).toUpperCase();
}

function xxcdBuildHeaders(auth, sig, timestamp, isPost) {
  const headers = {
    Accept: "application/json, text/plain, */*",
    Authorization: auth.token,
    "userId": auth.userId || "",
    "x-uid": auth.openId || "",
    "channel-id": String(auth.channelId || "100"),
    appVersion: String(auth.appVersion || "8.13.3.2"),
    "X-Encrypted": "true",
    positCity: String(auth.positCity || auth.city || "341600"),
    memberAdType: auth.memberAdType || "",
    "X-Ca-Timestamp": String(timestamp),
    "X-Ca-Signature": sig,
    Origin: "https://scm-app-h5.starcharge.com",
    Referer: "https://scm-app-h5.starcharge.com/",
    "User-Agent": XXCD_UA
  };
  if (isPost) headers["Content-Type"] = "application/x-www-form-urlencoded";
  return headers;
}

async function xxcdRequest(method, path, params, bff, auth) {
  const clean = xxcdClean(params || {});
  const nonce = xxcdUuid4();
  const payload = Object.assign({}, clean, { nonce: nonce });
  const timestamp = Date.now();
  const sig = xxcdSign(Object.assign({}, payload, { timestamp: timestamp }), timestamp);
  const bodyPlain = xxcdUrlStringify(payload, true);
  const cipher = XXCD_SM2.encrypt(bodyPlain);
  const isPost = method === "POST";
  const suffix = (bff ? "/apph5/v2" : "/apph5") + "/xcxApiV2/wechat/" + path;
  let lastErr = null;
  for (let i = 0; i < XXCD_HOSTS.length; i++) {
    const url = XXCD_HOSTS[i] + suffix + (isPost ? "" : "?data=" + cipher);
    const headers = xxcdBuildHeaders(auth, sig, timestamp, isPost);
    let resp;
    try {
      resp = await __surgeFetch({
        url: url,
        method: method,
        headers: headers,
        body: isPost ? "data=" + cipher : undefined
      });
    } catch (e) {
      lastErr = e;
      continue;
    }
    const status = Number(resp.statusCode || 0);
    const text = resp.body || "";
    let json;
    try {
      json = JSON.parse(text);
    } catch (e) {
      lastErr = new Error("HTTP " + status + " 非 JSON 响应");
      if (status >= 500 || status === 0) continue;
      break;
    }
    const code = String(json.code === undefined ? "" : json.code);
    console.log(XXCD_NAME + " " + method + " " + path + " -> " + (code || status));
    if (code === "200") return json;
    if (code === "10403" || code === "10404") {
      const err = new Error("登录凭据已失效");
      err.xxcdAuthExpired = true;
      throw err;
    }
    const msg = json.text || json.msg || json.message || ("接口返回 " + code);
    const err = new Error(msg);
    err.xxcdCode = code;
    throw err;
  }
  throw lastErr || new Error("网络请求失败");
}

async function xxcdGet(path, params, bff, auth) {
  return xxcdRequest("GET", path, params, bff, auth);
}

async function xxcdPost(path, params, bff, auth) {
  return xxcdRequest("POST", path, params, bff, auth);
}

function xxcdLoadAuth() {
  return xxcdJson($persistentStore.read(XXCD_AUTH_KEY) || "{}");
}

function xxcdSaveAuth(next, notify) {
  const old = xxcdLoadAuth();
  $persistentStore.write(JSON.stringify(next), XXCD_AUTH_KEY);
  if (notify) {
    const title = !old.token ? "登录凭据已保存" : (old.token !== next.token ? "登录凭据已更新" : "登录凭据已确认");
    __surgeNotify(XXCD_NAME, title, "凭据有效期至 " + xxcdFmtDate(next.expireTime) + "，可执行每日任务");
  }
}

async function xxcdRefreshAuth(auth) {
  const res = await xxcdRequest("GET", "user/refreshToken", { token: auth.token }, false, auth);
  const d = res.data || {};
  if (!d.token) return auth;
  const exp = Number(d.expireTime) || xxcdTokenExpireMs(d.token);
  if (!exp || exp <= 0) return auth;
  const oldExp = Number(auth.expireTime) || xxcdTokenExpireMs(auth.token);
  if (d.token !== auth.token || exp > oldExp) {
    const payload = xxcdJwtPayload(d.token) || {};
    const next = Object.assign({}, auth, {
      token: d.token,
      expireTime: exp,
      userId: auth.userId || payload.userId || "",
      updatedAt: Date.now()
    });
    $persistentStore.write(JSON.stringify(next), XXCD_AUTH_KEY);
    console.log(XXCD_NAME + " CK 已自动续期，有效期至 " + xxcdFmtDate(exp));
    return next;
  }
  return auth;
}

function xxcdCapture(req) {
  const headers = req && req.headers ? req.headers : {};
  let token = String(xxcdHeader(headers, "authorization") || "").trim();
  token = token.replace(/^bearer\s+/i, "");
  if (!token && req && req.url) {
    const m = String(req.url).match(/[?&](?:longToken|token)=([^&]+)/);
    if (m) token = decodeURIComponent(m[1]);
  }
  if (!token || token.split(".").length !== 3) return;
  const payload = xxcdJwtPayload(token);
  if (!payload) return;
  const expireMs = Number(payload.expireTime) || (Number(payload.exp) * 1000) || 0;
  if (!expireMs || expireMs <= Date.now()) return;
  const old = xxcdLoadAuth();
  const oldExp = Number(old.expireTime) || xxcdTokenExpireMs(old.token);
  if (old.token && token !== old.token && oldExp && expireMs < oldExp) return;
  const next = {
    token: token,
    userId: String(xxcdHeader(headers, "userid") || payload.userId || old.userId || ""),
    openId: String(xxcdHeader(headers, "x-uid") || old.openId || ""),
    channelId: String(xxcdHeader(headers, "channel-id") || old.channelId || "100"),
    appVersion: String(xxcdHeader(headers, "appversion") || old.appVersion || "8.13.3.2"),
    positCity: String(xxcdHeader(headers, "positcity") || old.positCity || old.city || "341600"),
    city: String(xxcdHeader(headers, "positcity") || old.city || "341600"),
    memberAdType: String(xxcdHeader(headers, "memberadtype") || old.memberAdType || ""),
    lmdTag: String(xxcdHeader(headers, "lmdtag") || old.lmdTag || "5"),
    expireTime: expireMs,
    updatedAt: Date.now()
  };
  const changed = old.token !== next.token || old.userId !== next.userId || old.openId !== next.openId || old.expireTime !== next.expireTime || old.positCity !== next.positCity;
  const now = Date.now();
  const lastNotice = Number(old.ckNotifyAt || 0);
  const shouldNotify = old.token !== next.token || now - lastNotice >= 60000;
  next.ckNotifyAt = shouldNotify ? now : lastNotice;
  if (changed || shouldNotify) {
    console.log(XXCD_NAME + " CK 已" + (changed ? "保存" : "确认") + "，有效期至 " + xxcdFmtDate(expireMs));
    xxcdSaveAuth(next, shouldNotify);
  }
}

function xxcdTaskLabel(taskType) {
  switch (Number(taskType)) {
    case 1:
    case 2:
      return "需充电";
    case 3:
      return "需车辆认证";
    case 4:
      return "需添加车辆";
    case 5:
      return "需完善资料";
    case 9:
      return "需会员权益";
    default:
      return "需手动完成";
  }
}

function xxcdFmtPoints(v) {
  const n = Number(v || 0);
  return String(Math.round(n * 100) / 100);
}

async function xxcdRun() {
  let auth = xxcdLoadAuth();
  if (!auth || !auth.token) {
    __surgeNotify(XXCD_NAME, "尚未获取登录凭据", "请打开星星充电小程序并进入「星积分」页面，然后更新青龙环境变量 QL_XXCD");
    return;
  }
  let refreshed = false;
  try {
    const oldToken = auth.token;
    auth = await xxcdRefreshAuth(auth);
    if (auth.token !== oldToken) refreshed = true;
  } catch (e) {
    console.log(XXCD_NAME + " CK 续期检查失败：" + (e.message || e));
  }
  const exp = Number(auth.expireTime) || xxcdTokenExpireMs(auth.token);
  if (!exp || exp <= Date.now()) {
    __surgeNotify(XXCD_NAME, "登录凭据已过期", "请打开星星充电小程序并进入「星积分」页面，然后更新青龙环境变量 QL_XXCD");
    return;
  }
  auth.expireTime = exp;
  const city = String(auth.city || auth.positCity || "341600");
  const lines = [];
  let progress = 0;

  const userRes = await xxcdGet("star/point/user", { city: city }, true, auth);
  const userData = userRes.data || {};
  const pointsBefore = Number(userData.points || 0);

  let signedToday = false;
  try {
    const cal = await xxcdGet("starPoint/sign/calendar", { date: xxcdCstDate() }, false, auth);
    const days = Array.isArray(cal.data) ? cal.data : [];
    const todayKey = xxcdCstDate().slice(5).replace("-", ".");
    const today = days.find(d => d.today === true) || days.find(d => d.displayDate === todayKey);
    signedToday = !!(today && today.sign);
  } catch (e) {
    if (e.xxcdAuthExpired) throw e;
    console.log(XXCD_NAME + " 签到日历查询失败：" + (e.message || e));
  }
  if (!signedToday) {
    try {
      const sign = await xxcdPost("starPoint/sign", {}, false, auth);
      const sd = sign.data || {};
      progress++;
      const gained = Number(sd.basePoint || 0);
      const continuous = Number(sd.continuousDay || 0);
      lines.push("签到：成功 +" + xxcdFmtPoints(gained) + " 积分" + (continuous ? "（连续 " + continuous + " 天）" : ""));
    } catch (e) {
      if (e.xxcdAuthExpired) throw e;
      lines.push("签到：失败（" + (e.message || e) + "）");
    }
  } else {
    lines.push("签到：今日已签到");
  }

  try {
    const agg = await xxcdGet("star/rule/aggregate", { city: city }, false, auth);
    const aggData = agg.data || {};
    const ruleRewards = [];
    const ruleLists = [aggData.weekRules, aggData.monthRules];
    for (let i = 0; i < ruleLists.length; i++) {
      const rules = Array.isArray(ruleLists[i]) ? ruleLists[i] : [];
      for (let j = 0; j < rules.length; j++) {
        const r = rules[j];
        if (Number(r.receivedStatus) === 1 && r.ruleId) {
          try {
            const res = await xxcdPost("star/rule/get", { ruleId: r.ruleId, cycleId: r.cycleId }, false, auth);
            const gained = Number((res.data || {}).actualIntegral || 0);
            ruleRewards.push((r.ruleName || "充电奖励") + (gained ? " +" + xxcdFmtPoints(gained) : ""));
            progress++;
          } catch (e) {
            if (e.xxcdAuthExpired) throw e;
            console.log(XXCD_NAME + " 充电奖励领取失败：" + (e.message || e));
          }
        }
      }
    }
    if (ruleRewards.length) lines.push("充电奖励：" + ruleRewards.join("、"));

    const starTasks = Array.isArray(aggData.starTaskList) ? aggData.starTaskList : [];
    const starClaims = [];
    for (let i = 0; i < starTasks.length; i++) {
      const st = starTasks[i];
      if (Number(st.userTaskStatus) === 2 && st.taskId) {
        try {
          await xxcdPost("star/task/get", { city: city, taskId: st.taskId, taskType: st.taskType }, false, auth);
          starClaims.push((st.taskName || "新客任务") + (st.awardValue ? " +" + st.awardValue : ""));
          progress++;
        } catch (e) {
          if (e.xxcdAuthExpired) throw e;
          console.log(XXCD_NAME + " 新客任务领取失败：" + (e.message || e));
        }
      }
    }
    if (starClaims.length) lines.push("新客奖励：" + starClaims.join("、"));
  } catch (e) {
    if (e.xxcdAuthExpired) throw e;
    console.log(XXCD_NAME + " 规则奖励查询失败：" + (e.message || e));
  }

  const claimedTasks = [];
  const taskRewards = [];
  const pending = [];
  try {
    const modelsRes = await xxcdGet("userTask/model/list", { city: city }, false, auth);
    const models = Array.isArray(modelsRes.data) ? modelsRes.data : [];
    const tried = {};
    let finalTasks = [];
    for (let round = 0; round < 4; round++) {
      let did = false;
      finalTasks = [];
      for (let mi = 0; mi < models.length; mi++) {
        const model = models[mi];
        const listRes = await xxcdGet("userTask/list", { page: 1, pagecount: 20, modelId: model.id }, false, auth);
        const tasks = Array.isArray(listRes.data) ? listRes.data : [];
        for (let ti = 0; ti < tasks.length; ti++) {
          const t = tasks[ti];
          finalTasks.push(t);
          if (Number(t.taskStatus) === 1 && !tried["get:" + t.taskId]) {
            tried["get:" + t.taskId] = 1;
            try {
              await xxcdGet("userTask/get", { taskId: t.taskId, taskType: t.taskType }, false, auth);
              claimedTasks.push(t.taskName || "任务");
              did = true;
              progress++;
            } catch (e) {
              if (e.xxcdAuthExpired) throw e;
              console.log(XXCD_NAME + " 领取任务失败：" + (e.message || e));
            }
          } else if (Number(t.taskStatus) === 4 && t.rewardRecordId && !tried["reward:" + t.rewardRecordId]) {
            tried["reward:" + t.rewardRecordId] = 1;
            try {
              await xxcdGet("userTask/reward/get", { rewardRecordId: t.rewardRecordId }, false, auth);
              let val = "";
              if (Array.isArray(t.rewardValues) && t.rewardValues[0] && t.rewardValues[0].rewardValue) val = " +" + t.rewardValues[0].rewardValue;
              taskRewards.push((t.taskName || "任务奖励") + val);
              did = true;
              progress++;
            } catch (e) {
              if (e.xxcdAuthExpired) throw e;
              console.log(XXCD_NAME + " 领取奖励失败：" + (e.message || e));
            }
          }
        }
      }
      if (!did) break;
    }
    if (claimedTasks.length) lines.push("领取任务：" + claimedTasks.join("、"));
    if (taskRewards.length) lines.push("领取奖励：" + taskRewards.join("、"));
    const seen = {};
    for (let i = 0; i < finalTasks.length; i++) {
      const t = finalTasks[i];
      if (Number(t.taskStatus) === 2 && !seen[t.taskId]) {
        seen[t.taskId] = 1;
        pending.push((t.taskName || "任务") + "（" + xxcdTaskLabel(t.taskType) + "）");
      }
    }
    if (pending.length) lines.push("待完成：" + pending.slice(0, 4).join("、") + (pending.length > 4 ? " 等" + pending.length + "项" : ""));
  } catch (e) {
    if (e.xxcdAuthExpired) throw e;
    lines.push("任务：查询失败（" + (e.message || e) + "）");
  }

  let pointsAfter = pointsBefore;
  try {
    const after = await xxcdGet("star/point/user", { city: city }, true, auth);
    pointsAfter = Number((after.data || {}).points || pointsBefore);
  } catch (e) {
    if (e.xxcdAuthExpired) throw e;
  }
  const diff = pointsAfter - pointsBefore;
  lines.push("积分：" + xxcdFmtPoints(pointsBefore) + " → " + xxcdFmtPoints(pointsAfter) + (diff ? "（" + (diff > 0 ? "+" : "") + xxcdFmtPoints(diff) + "）" : ""));
  const daysLeft = Math.floor((exp - Date.now()) / 86400000);
  if (refreshed) lines.push("登录已自动续期");
  if (daysLeft <= 2) lines.push("凭据将于 " + xxcdFmtDate(exp) + " 过期，请打开星星充电小程序自动更新");
  else lines.push("凭据有效期至 " + xxcdFmtDate(exp));

  let title;
  if (diff > 0) title = "任务完成 +" + xxcdFmtPoints(diff) + " 积分";
  else if (progress > 0) title = "任务执行完成";
  else title = "今日任务无变化";
  __surgeNotify(XXCD_NAME, title, lines.join("\n"));
}

if (__surgeIsCapture()) {
  if (__surgeCaptureEnabled()) {
    try {
      xxcdCapture(typeof $request !== "undefined" ? $request : null);
    } catch (e) {
      console.log(XXCD_NAME + " 凭据保存失败：" + (e.message || e));
    }
  }
  $done({});
} else {
  (async () => {
    try {
      await xxcdRun();
    } catch (e) {
      console.log(XXCD_NAME + " 执行失败：" + (e.message || e));
      if (e.xxcdAuthExpired) {
        __surgeNotify(XXCD_NAME, "登录凭据已失效", "请打开星星充电小程序并进入「星积分」页面，然后更新青龙环境变量 QL_XXCD");
      } else {
        __surgeNotify(XXCD_NAME, "执行失败", String(e.message || e));
      }
    } finally {
      $done();
    }
  })();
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
