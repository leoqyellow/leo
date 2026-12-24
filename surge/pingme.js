/*
PingMe 每日签到与视频奖励（Surge 版）

原作者：TG@ZenMoFiShi
原版：Quantumult X（https://github.com/ZenmoFeiShi/Qx）
Surge 适配：leoqyellow
说明：打开 PingMe「我的」页，等待余额加载完成即可捕获账号参数（邀请码由 getInviteCode 响应捕获），之后每天按设定时间自动签到并领取 5 次视频奖励（每次间隔 30 秒，任务较长）。需开启 MitM 并信任证书。
注：原版 QX task_local 的 require-devices 设备绑定与 opts.hints 在 Surge 无对应项，已丢弃；policy 仍透传给 Surge $httpClient（direct 转为 DIRECT），自定义策略可通过持久化键 pingme_qx_policy 或 argument policy= 指定，模块未暴露该参数。

安装同目录的 pingme.sgmodule 即可；手动配置如下：

[Script]
PingMe CK 捕获 = type=http-request, pattern=^https:\/\/api\.pingmeapp\.net\/app\/(queryBalanceAndBonus|getProfile|getInviteCode|queryInviteInfo), requires-body={{{capture}}}, max-size=1048576, timeout=10, script-path=https://raw.githubusercontent.com/leoqyellow/leo/main/surge/pingme.js, argument=mode=capture&notify={{{notify}}}&capture={{{capture}}}
PingMe 邀请码捕获 = type=http-response, pattern=^https:\/\/api\.pingmeapp\.net\/app\/getInviteCode, requires-body={{{capture}}}, max-size=1048576, timeout=10, script-path=https://raw.githubusercontent.com/leoqyellow/leo/main/surge/pingme.js, argument=mode=capture&notify={{{notify}}}&capture={{{capture}}}
PingMe 签到与视频奖励 = type=cron, cronexp="{{{minute}}} {{{hour}}} * * *", wake-system=true, timeout=300, script-path=https://raw.githubusercontent.com/leoqyellow/leo/main/surge/pingme.js, argument=mode=task&notify={{{notify}}}

[MITM]
hostname = %APPEND% api.pingmeapp.net
*/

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
function surgeFetch(request) {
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
// CK 捕获通知：每次捕获都通知，同一脚本 60 秒内只弹一次，避免刷屏
function surgeCkDue(lastAt) {
  return surgeNotifyEnabled && Date.now() - (Number(lastAt) || 0) >= 60000;
}

function MD5(string) {
  function RotateLeft(lValue, iShiftBits) { return (lValue << iShiftBits) | (lValue >>> (32 - iShiftBits)); }
  function AddUnsigned(lX, lY) {
    const lX4 = lX & 0x40000000, lY4 = lY & 0x40000000, lX8 = lX & 0x80000000, lY8 = lY & 0x80000000;
    const lResult = (lX & 0x3FFFFFFF) + (lY & 0x3FFFFFFF);
    if (lX4 & lY4) return lResult ^ 0x80000000 ^ lX8 ^ lY8;
    if (lX4 | lY4) return (lResult & 0x40000000) ? (lResult ^ 0xC0000000 ^ lX8 ^ lY8) : (lResult ^ 0x40000000 ^ lX8 ^ lY8);
    return lResult ^ lX8 ^ lY8;
  }
  function F(x, y, z) { return (x & y) | ((~x) & z); }
  function G(x, y, z) { return (x & z) | (y & (~z)); }
  function H(x, y, z) { return x ^ y ^ z; }
  function I(x, y, z) { return y ^ (x | (~z)); }
  function FF(a, b, c, d, x, s, ac) { a = AddUnsigned(a, AddUnsigned(AddUnsigned(F(b, c, d), x), ac)); return AddUnsigned(RotateLeft(a, s), b); }
  function GG(a, b, c, d, x, s, ac) { a = AddUnsigned(a, AddUnsigned(AddUnsigned(G(b, c, d), x), ac)); return AddUnsigned(RotateLeft(a, s), b); }
  function HH(a, b, c, d, x, s, ac) { a = AddUnsigned(a, AddUnsigned(AddUnsigned(H(b, c, d), x), ac)); return AddUnsigned(RotateLeft(a, s), b); }
  function II(a, b, c, d, x, s, ac) { a = AddUnsigned(a, AddUnsigned(AddUnsigned(I(b, c, d), x), ac)); return AddUnsigned(RotateLeft(a, s), b); }
  function ConvertToWordArray(str) {
    const lMessageLength = str.length;
    const lNumberOfWords_temp1 = lMessageLength + 8;
    const lNumberOfWords_temp2 = (lNumberOfWords_temp1 - (lNumberOfWords_temp1 % 64)) / 64;
    const lNumberOfWords = (lNumberOfWords_temp2 + 1) * 16;
    const lWordArray = Array(lNumberOfWords - 1).fill(0);
    let lBytePosition = 0, lByteCount = 0;
    while (lByteCount < lMessageLength) {
      const lWordCount = (lByteCount - (lByteCount % 4)) / 4;
      lBytePosition = (lByteCount % 4) * 8;
      lWordArray[lWordCount] |= str.charCodeAt(lByteCount) << lBytePosition;
      lByteCount++;
    }
    const lWordCount = (lByteCount - (lByteCount % 4)) / 4;
    lBytePosition = (lByteCount % 4) * 8;
    lWordArray[lWordCount] |= 0x80 << lBytePosition;
    lWordArray[lNumberOfWords - 2] = lMessageLength << 3;
    lWordArray[lNumberOfWords - 1] = lMessageLength >>> 29;
    return lWordArray;
  }
  function WordToHex(lValue) {
    let WordToHexValue = '';
    for (let lCount = 0; lCount <= 3; lCount++) {
      const lByte = (lValue >>> (lCount * 8)) & 255;
      const WordToHexValue_temp = '0' + lByte.toString(16);
      WordToHexValue += WordToHexValue_temp.substr(WordToHexValue_temp.length - 2, 2);
    }
    return WordToHexValue;
  }
  const x = ConvertToWordArray(string);
  let a = 0x67452301, b = 0xEFCDAB89, c = 0x98BADCFE, d = 0x10325476;
  const S11 = 7, S12 = 12, S13 = 17, S14 = 22, S21 = 5, S22 = 9, S23 = 14, S24 = 20;
  const S31 = 4, S32 = 11, S33 = 16, S34 = 23, S41 = 6, S42 = 10, S43 = 15, S44 = 21;
  for (let k = 0; k < x.length; k += 16) {
    const AA = a, BB = b, CC = c, DD = d;
    a = FF(a,b,c,d,x[k+0],S11,0xD76AA478); d = FF(d,a,b,c,x[k+1],S12,0xE8C7B756); c = FF(c,d,a,b,x[k+2],S13,0x242070DB); b = FF(b,c,d,a,x[k+3],S14,0xC1BDCEEE);
    a = FF(a,b,c,d,x[k+4],S11,0xF57C0FAF); d = FF(d,a,b,c,x[k+5],S12,0x4787C62A); c = FF(c,d,a,b,x[k+6],S13,0xA8304613); b = FF(b,c,d,a,x[k+7],S14,0xFD469501);
    a = FF(a,b,c,d,x[k+8],S11,0x698098D8); d = FF(d,a,b,c,x[k+9],S12,0x8B44F7AF); c = FF(c,d,a,b,x[k+10],S13,0xFFFF5BB1); b = FF(b,c,d,a,x[k+11],S14,0x895CD7BE);
    a = FF(a,b,c,d,x[k+12],S11,0x6B901122); d = FF(d,a,b,c,x[k+13],S12,0xFD987193); c = FF(c,d,a,b,x[k+14],S13,0xA679438E); b = FF(b,c,d,a,x[k+15],S14,0x49B40821);
    a = GG(a,b,c,d,x[k+1],S21,0xF61E2562); d = GG(d,a,b,c,x[k+6],S22,0xC040B340); c = GG(c,d,a,b,x[k+11],S23,0x265E5A51); b = GG(b,c,d,a,x[k+0],S24,0xE9B6C7AA);
    a = GG(a,b,c,d,x[k+5],S21,0xD62F105D); d = GG(d,a,b,c,x[k+10],S22,0x02441453); c = GG(c,d,a,b,x[k+15],S23,0xD8A1E681); b = GG(b,c,d,a,x[k+4],S24,0xE7D3FBC8);
    a = GG(a,b,c,d,x[k+9],S21,0x21E1CDE6); d = GG(d,a,b,c,x[k+14],S22,0xC33707D6); c = GG(c,d,a,b,x[k+3],S23,0xF4D50D87); b = GG(b,c,d,a,x[k+8],S24,0x455A14ED);
    a = GG(a,b,c,d,x[k+13],S21,0xA9E3E905); d = GG(d,a,b,c,x[k+2],S22,0xFCEFA3F8); c = GG(c,d,a,b,x[k+7],S23,0x676F02D9); b = GG(b,c,d,a,x[k+12],S24,0x8D2A4C8A);
    a = HH(a,b,c,d,x[k+5],S31,0xFFFA3942); d = HH(d,a,b,c,x[k+8],S32,0x8771F681); c = HH(c,d,a,b,x[k+11],S33,0x6D9D6122); b = HH(b,c,d,a,x[k+14],S34,0xFDE5380C);
    a = HH(a,b,c,d,x[k+1],S31,0xA4BEEA44); d = HH(d,a,b,c,x[k+4],S32,0x4BDECFA9); c = HH(c,d,a,b,x[k+7],S33,0xF6BB4B60); b = HH(b,c,d,a,x[k+10],S34,0xBEBFBC70);
    a = HH(a,b,c,d,x[k+13],S31,0x289B7EC6); d = HH(d,a,b,c,x[k+0],S32,0xEAA127FA); c = HH(c,d,a,b,x[k+3],S33,0xD4EF3085); b = HH(b,c,d,a,x[k+6],S34,0x04881D05);
    a = HH(a,b,c,d,x[k+9],S31,0xD9D4D039); d = HH(d,a,b,c,x[k+12],S32,0xE6DB99E5); c = HH(c,d,a,b,x[k+15],S33,0x1FA27CF8); b = HH(b,c,d,a,x[k+2],S34,0xC4AC5665);
    a = II(a,b,c,d,x[k+0],S41,0xF4292244); d = II(d,a,b,c,x[k+7],S42,0x432AFF97); c = II(c,d,a,b,x[k+14],S43,0xAB9423A7); b = II(b,c,d,a,x[k+5],S44,0xFC93A039);
    a = II(a,b,c,d,x[k+12],S41,0x655B59C3); d = II(d,a,b,c,x[k+3],S42,0x8F0CCC92); c = II(c,d,a,b,x[k+10],S43,0xFFEFF47D); b = II(b,c,d,a,x[k+1],S44,0x85845DD1);
    a = II(a,b,c,d,x[k+8],S41,0x6FA87E4F); d = II(d,a,b,c,x[k+15],S42,0xFE2CE6E0); c = II(c,d,a,b,x[k+6],S43,0xA3014314); b = II(b,c,d,a,x[k+13],S44,0x4E0811A1);
    a = II(a,b,c,d,x[k+4],S41,0xF7537E82); d = II(d,a,b,c,x[k+11],S42,0xBD3AF235); c = II(c,d,a,b,x[k+2],S43,0x2AD7D2BB); b = II(b,c,d,a,x[k+9],S44,0xEB86D391);
    a = AddUnsigned(a,AA); b = AddUnsigned(b,BB); c = AddUnsigned(c,CC); d = AddUnsigned(d,DD);
  }
  return (WordToHex(a) + WordToHex(b) + WordToHex(c) + WordToHex(d)).toLowerCase();
}


const PM_NAME = 'PingMe';
const PM_STORE = 'pingme_qx_accounts_v3';
const PM_INVITER = 'pingme_qx_inviter';
const PM_SECRET = '0fOiukQq7jXZV2GRi9LGlO';
const PM_HOST = 'https://api.pingmeapp.net/app/';
const PM_VIDEO_COUNT = 5;
const PM_VIDEO_GAP = 30000;
const pmIsResponse = surgeMode === 'capture' && surgeHasResponse;
const pmIsRequest = surgeMode === 'capture' && !surgeHasResponse && surgeHasRequest;

function pmDecode(value) {
  try { return decodeURIComponent(String(value || '')); } catch (_) { return String(value || ''); }
}
function pmParse(text) {
  const result = {};
  String(text || '').split('&').forEach(pair => {
    if (!pair) return;
    const i = pair.indexOf('=');
    if (i > 0) result[pair.slice(0, i)] = pair.slice(i + 1);
  });
  return result;
}
function pmCapture(request) {
  const url = String(request.url || '');
  if (url.indexOf('?') >= 0) return pmParse(url.split('?')[1].split('#')[0]);
  return pmParse(request.body || '');
}
function pmSignDate() {
  const d = new Date();
  const z = n => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${z(d.getUTCMonth() + 1)}-${z(d.getUTCDate())} ${z(d.getUTCHours())}:${z(d.getUTCMinutes())}:${z(d.getUTCSeconds())}`;
}
function pmSigned(account, extra) {
  const p = {};
  Object.keys(account.raw).forEach(k => {
    if (k !== 'sign' && k !== 'signDate') p[k] = pmDecode(account.raw[k]);
  });
  Object.keys(extra || {}).forEach(k => { p[k] = extra[k]; });
  p.signDate = pmSignDate();
  const plain = Object.keys(p).sort().map(k => `${k}=${p[k]}`).join('&');
  p.sign = MD5(plain + PM_SECRET);
  return p;
}
function pmHeaders(account) {
  const h = {};
  Object.keys(account.headers || {}).forEach(k => {
    const lower = k.toLowerCase();
    if (['content-length', 'host', ':authority', ':method', ':path', ':scheme', 'cookie'].indexOf(lower) < 0) h[k] = account.headers[k];
  });
  h.Host = 'api.pingmeapp.net';
  h.Accept = 'application/json';
  if (!h['User-Agent'] && !h['user-agent']) h['User-Agent'] = account.ua || 'PingMe/1.9.4 Alamofire/5.11.2';
  return h;
}
function pmError(err) {
  return (err && (err.error || err.message)) || String(err || '未知错误');
}
function pmUserPolicy() {
  try {
    const value = surgeArgVal('policy') || $persistentStore.read('pingme_qx_policy') || '';
    return String(value || '').trim();
  } catch (_) { return ''; }
}
function pmPolicyLabel(account) {
  if (account && account.policy === 'direct') return '直连';
  const policy = pmUserPolicy();
  return policy ? `策略 ${policy}` : '默认路由';
}
function pmRequest(account, path, extra) {
  const p = pmSigned(account, extra);
  const query = Object.keys(p).map(k => `${encodeURIComponent(k)}=${encodeURIComponent(p[k])}`).join('&');
  const opts = { hints: false, redirection: true };
  const policy = account.policy === 'direct' ? 'direct' : pmUserPolicy();
  if (policy) opts.policy = policy;
  return surgeFetch({ url: PM_HOST + path + '?' + query, method: 'GET', headers: pmHeaders(account), opts }).then(resp => {
    let obj;
    try { obj = JSON.parse(resp.body || '{}'); } catch (_) { throw new Error(`HTTP ${resp.statusCode}，响应不是 JSON`); }
    if (resp.statusCode !== 200) throw new Error(`HTTP ${resp.statusCode}`);
    if (obj.retcode !== undefined && obj.retcode !== 0) {
      const error = new Error(obj.retmsg || '业务请求失败');
      error.code = obj.retcode;
      throw error;
    }
    return obj.result !== undefined ? obj.result : obj;
  });
}
function pmLoad() {
  try { return JSON.parse($persistentStore.read(PM_STORE) || '{}'); } catch (_) { return {}; }
}
function pmSave(store) { $persistentStore.write(JSON.stringify(store), PM_STORE); }
function pmSleep(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }
function pmNotify(title, body) { surgeNotify(PM_NAME, title, body || ''); }
function pmAccountId(raw) { return MD5((raw.callpin || '') + '|' + (raw.uniquedeviceid || '')).slice(0, 12); }
function pmAmount(result, fallback) {
  if (result.bonus !== undefined) return result.bonus;
  if (result.checkinbonus !== undefined) return result.checkinbonus;
  if (result.videobonus !== undefined) return result.videobonus;
  return fallback;
}

async function pmBalance(id, account, store) {
  try {
    return await pmRequest(account, 'queryBalanceAndBonus');
  } catch (e) {
    if (e.code !== 100008 || account.policy === 'direct') throw e;
    account.policy = 'direct';
    store[id].policy = 'direct';
    pmSave(store);
    return pmRequest(account, 'queryBalanceAndBonus');
  }
}
async function pmExecute(id, account, store) {
  const label = account.label || id;
  const messages = [];
  const before = await pmBalance(id, account, store);
  messages.push(`出口：${pmPolicyLabel(account)}`);
  messages.push(`余额：${before.balance} Coins`);
  if (before.isallowcheckin) {
    try {
      const result = await pmRequest(account, 'checkIn');
      messages.push(`签到：成功，+${pmAmount(result, before.checkinbonus)} Coins`);
    } catch (e) { messages.push(`签到：${pmError(e)}`); }
  } else messages.push(`签到：${before.notallowcheckinreason || '今日已完成'}`);
  let videoOK = 0;
  let videoCoins = 0;
  if (before.isallowvideobonus === false) {
    messages.push(`视频：${before.notallowvideobonusreason || '当前不可领取，跳过无效请求'}`);
  } else for (let i = 1; i <= PM_VIDEO_COUNT; i++) {
    try {
      const result = await pmRequest(account, 'videoBonus');
      const amount = Number(pmAmount(result, before.videobonus)) || 0;
      videoOK++;
      videoCoins += amount;
      messages.push(`视频 ${i}/5：+${amount} Coins`);
    } catch (e) {
      messages.push(`视频 ${i}/5：${pmError(e)}`);
      break;
    }
    if (i < PM_VIDEO_COUNT) await pmSleep(PM_VIDEO_GAP);
  }
  messages.push(`视频合计：成功 ${videoOK}/5，+${videoCoins.toFixed(4)} Coins`);
  const code = $persistentStore.read(PM_INVITER) || '';
  if (before.canSetInviter && code) {
    try { await pmRequest(account, 'setInviter', { inviteCode: code }); messages.push('邀请码：回填成功'); }
    catch (e) { messages.push(`邀请码：${pmError(e)}`); }
  }
  const after = await pmRequest(account, 'queryBalanceAndBonus');
  const delta = Number(after.balance) - Number(before.balance);
  messages.push(`最新余额：${after.balance} Coins（${delta >= 0 ? '+' : ''}${delta.toFixed(4)}）`);
  return `${label}\n${messages.join('\n')}`;
}
async function pmTask() {
  const store = pmLoad();
  const ids = Object.keys(store);
  if (!ids.length) { pmNotify('需要重新获取 CK', '打开「我的」页，等待余额加载完成'); return; }
  const output = [];
  for (let i = 0; i < ids.length; i++) {
    const account = store[ids[i]];
    try { output.push(await pmExecute(ids[i], account, store)); }
    catch (e) {
      const reason = e && e.code
        ? `请求失败（retcode ${e.code}）：${pmError(e)}`
        : `网络请求失败：${pmError(e)}（检查 Surge 运行状态与节点/策略，非 CK 失效）`;
      output.push(`${account.label || ids[i]}\n出口：${pmPolicyLabel(account)}\n${reason}`);
    }
    if (i + 1 < ids.length) await pmSleep(3000);
  }
  pmNotify(`执行完成（${ids.length} 个账号）`, output.join('\n——————\n'));
}
if (surgeMode === 'capture' && (surgeHasRequest || surgeHasResponse) && !surgeCaptureEnabled) {
  $done({});
} else if (pmIsResponse) {
  try {
    const obj = JSON.parse($response.body || '{}');
    const code = obj && obj.result && obj.result.inviteCode;
    if (code) {
      if ($persistentStore.read(PM_INVITER) !== code) $persistentStore.write(code, PM_INVITER);
      const ckDue = surgeCkDue($persistentStore.read(PM_INVITER + '_ck_notify_at'));
      if (ckDue) {
        $persistentStore.write(String(Date.now()), PM_INVITER + '_ck_notify_at');
        pmNotify('邀请码已保存', '允许绑定邀请人的账号会在任务中自动回填');
      }
    }
  } catch (e) { console.log(`[PingMe] 邀请码解析失败：${pmError(e)}`); }
  $done({});
} else if (pmIsRequest) {
  try {
    const raw = pmCapture($request);
    if (!raw.callpin || !raw.uniquedeviceid || !raw.email) throw new Error('缺少账号、设备或邮箱参数');
    const headers = {};
    let ua = '';
    Object.keys($request.headers || {}).forEach(k => {
      headers[k] = $request.headers[k];
      if (k.toLowerCase() === 'user-agent') ua = $request.headers[k];
    });
    const store = pmLoad();
    const id = pmAccountId(raw);
    const old = store[id];
    const account = { raw, headers, ua, label: pmDecode(raw.email), updatedAt: Date.now() };
    if (old && old.policy) account.policy = old.policy;
    store[id] = account;
    pmSave(store);
    const ckDue = surgeCkDue($persistentStore.read(PM_STORE + '_ck_notify_at'));
    if (ckDue) {
      $persistentStore.write(String(Date.now()), PM_STORE + '_ck_notify_at');
      pmNotify('CK 已获取', `${account.label}\n账号数：${Object.keys(store).length}`);
    } else console.log(`[PingMe] CK 已更新（通知节流中）：${account.label}`);
  } catch (e) { pmNotify('CK 获取失败', pmError(e)); }
  $done({});
} else {
  if (surgeMode === 'capture') console.log('[PingMe] 手动运行无请求可捕获，改为执行签到');
  pmTask().catch(e => pmNotify('任务异常', pmError(e))).then(() => $done(), () => $done());
}
