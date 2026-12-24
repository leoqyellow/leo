/*
WeTalk 签到与视频奖励 · 青龙版
cron: 55 8 * * *
new Env('WeTalk 签到与视频奖励');

青龙环境变量  QL_WETALK
取值位置  打开 WeTalk 的「我的」并等待余额加载，查看 queryBalanceAndBonus 或 getProfile 请求。
必填内容  raw 放网址查询参数的键值对象，无查询串时取表单正文。至少保留 callpin、uniquedeviceid 和 email，参数值保留原编码。
补充说明  其余业务参数也放入 raw，不需要 sign 和 signDate。headers 放必要的业务请求头，label 是显示名。多账号并列添加「账号2」等对象。

变量值示例（只粘贴下一行 JSON，替换示例值，不加外层引号）
{"账号1":{"raw":{"callpin":"示例","uniquedeviceid":"示例","email":"示例"},"headers":{},"label":"账号1"}}

已有 Surge 数据可用 wetalk_qx_accounts_v3。直接填该键保存的 JSON 对象，不要再套一层键名。
仅使用本人凭据。青龙不会自动同步手机数据，请在面板填写，勿将真实值写入脚本。
使用 Node.js 22 或更高版本。只需上传本文件，运行组件已内置。

原作 TG@ZenMoFiShi（Surge 适配：leoqyellow）
https://github.com/ZenmoFeiShi/Qx
*/
const config = {"title": "WeTalk 签到与视频奖励", "env": "QL_WETALK", "keys": ["wetalk_qx_accounts_v3"], "timeout": 600};

function task({$argument, $persistentStore, $httpClient, $notification, $done, console}, module, exports) {
// Surge 平台层：参数 / 通知 / HTTP（对应原版 QX 平台 API）
function __surgeArg() { return typeof $argument !== "undefined" ? String($argument || "") : ""; }
function __surgeNotify(title, subtitle, body) {
    if (/(?:^|&)notify=0(?:&|$)/.test(__surgeArg())) return;
    $notification.post(title || "", subtitle || "", body || "");
}
function __surgeCaptureEnabled() { return !/(?:^|&)capture=0(?:&|$)/.test(__surgeArg()); }
function __surgeMode(hasCaptureContext) {
    const arg = __surgeArg();
    if (/(?:^|&)mode=capture(?:&|$)/.test(arg)) return "capture";
    if (/(?:^|&)mode=task(?:&|$)/.test(arg)) return "task";
    return hasCaptureContext ? "capture" : "task";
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


const WT_NAME = 'WeTalk';
const WT_STORE = 'wetalk_qx_accounts_v3';
const WT_INVITER = 'wetalk_qx_inviter';
const WT_SECRET = '0fOiukQq7jXZV2GRi9LGlO';
const WT_HOST = 'https://api.wetalkapp.com/app/';
const WT_VIDEO_COUNT = 5;
const WT_VIDEO_GAP = 30000;
const wtIsRequest = typeof $request !== 'undefined' && !!$request;
const wtIsResponse = typeof $response !== 'undefined' && !!$response;

function wtDecode(value) {
  try { return decodeURIComponent(String(value || '')); } catch (_) { return String(value || ''); }
}
function wtParse(text) {
  const result = {};
  String(text || '').split('&').forEach(pair => {
    if (!pair) return;
    const i = pair.indexOf('=');
    if (i > 0) result[pair.slice(0, i)] = pair.slice(i + 1);
  });
  return result;
}
function wtCapture(request) {
  const url = String(request.url || '');
  if (url.indexOf('?') >= 0) return wtParse(url.split('?')[1].split('#')[0]);
  return wtParse(request.body || '');
}
function wtSignDate() {
  const d = new Date();
  const z = n => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${z(d.getUTCMonth() + 1)}-${z(d.getUTCDate())} ${z(d.getUTCHours())}:${z(d.getUTCMinutes())}:${z(d.getUTCSeconds())}`;
}
function wtSigned(account, extra) {
  const p = {};
  Object.keys(account.raw).forEach(k => {
    if (k !== 'sign' && k !== 'signDate') p[k] = wtDecode(account.raw[k]);
  });
  Object.keys(extra || {}).forEach(k => { p[k] = extra[k]; });
  p.signDate = wtSignDate();
  const plain = Object.keys(p).sort().map(k => `${k}=${p[k]}`).join('&');
  p.sign = MD5(plain + WT_SECRET);
  return p;
}
function wtHeaders(account) {
  const h = {};
  Object.keys(account.headers || {}).forEach(k => {
    const lower = k.toLowerCase();
    if (['content-length', 'host', ':authority', ':method', ':path', ':scheme', 'cookie'].indexOf(lower) < 0) h[k] = account.headers[k];
  });
  h.Host = 'api.wetalkapp.com';
  h.Accept = 'application/json';
  if (!h['User-Agent'] && !h['user-agent']) h['User-Agent'] = account.ua || 'WeTalk/1.9.4 Alamofire/5.11.2';
  return h;
}
function wtError(err) {
  return (err && (err.error || err.message)) || String(err || '未知错误');
}
function wtUserPolicy() {
  try {
    const env = (typeof $environment !== 'undefined' && $environment.variables) || {};
    const value = env.policy || $persistentStore.read('wetalk_qx_policy') || '';
    return String(value || '').trim();
  } catch (_) { return ''; }
}
function wtPolicyLabel(account) {
  if (account && account.policy === 'direct') return '直连';
  const policy = wtUserPolicy();
  return policy ? `策略 ${policy}` : '默认路由';
}
function wtRequest(account, path, extra) {
  const p = wtSigned(account, extra);
  const query = Object.keys(p).map(k => `${encodeURIComponent(k)}=${encodeURIComponent(p[k])}`).join('&');
  const opts = { hints: false, redirection: true };
  const policy = account.policy === 'direct' ? 'direct' : wtUserPolicy();
  if (policy) opts.policy = policy;
  return __surgeFetch({ url: WT_HOST + path + '?' + query, method: 'GET', headers: wtHeaders(account), opts }).then(resp => {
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
function wtLoad() {
  try { return JSON.parse($persistentStore.read(WT_STORE) || '{}'); } catch (_) { return {}; }
}
function wtSave(store) { $persistentStore.write(JSON.stringify(store), WT_STORE); }
function wtSleep(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }
function wtNotify(title, body) { __surgeNotify(WT_NAME, title, body || ''); }
function wtAccountId(raw) { return MD5((raw.callpin || '') + '|' + (raw.uniquedeviceid || '')).slice(0, 12); }
function wtAmount(result, fallback) {
  if (result.bonus !== undefined) return result.bonus;
  if (result.checkinbonus !== undefined) return result.checkinbonus;
  if (result.videobonus !== undefined) return result.videobonus;
  return fallback;
}

async function wtBalance(id, account, store) {
  try {
    return await wtRequest(account, 'queryBalanceAndBonus');
  } catch (e) {
    if (e.code !== 100008 || account.policy === 'direct') throw e;
    account.policy = 'direct';
    store[id].policy = 'direct';
    wtSave(store);
    return wtRequest(account, 'queryBalanceAndBonus');
  }
}
async function wtExecute(id, account, store) {
  const label = account.label || id;
  const messages = [];
  const before = await wtBalance(id, account, store);
  messages.push(`出口：${wtPolicyLabel(account)}`);
  messages.push(`余额：${before.balance} Coins`);
  if (before.isallowcheckin) {
    try {
      const result = await wtRequest(account, 'checkIn');
      messages.push(`签到：成功，+${wtAmount(result, before.checkinbonus)} Coins`);
    } catch (e) { messages.push(`签到：${wtError(e)}`); }
  } else messages.push(`签到：${before.notallowcheckinreason || '今日已完成'}`);
  let videoOK = 0;
  let videoCoins = 0;
  if (before.isallowvideobonus === false) {
    messages.push(`视频：${before.notallowvideobonusreason || '当前不可领取，跳过无效请求'}`);
  } else for (let i = 1; i <= WT_VIDEO_COUNT; i++) {
    try {
      const result = await wtRequest(account, 'videoBonus');
      const amount = Number(wtAmount(result, before.videobonus)) || 0;
      videoOK++;
      videoCoins += amount;
      messages.push(`视频 ${i}/5：+${amount} Coins`);
    } catch (e) {
      messages.push(`视频 ${i}/5：${wtError(e)}`);
      break;
    }
    if (i < WT_VIDEO_COUNT) await wtSleep(WT_VIDEO_GAP);
  }
  messages.push(`视频合计：成功 ${videoOK}/5，+${videoCoins.toFixed(4)} Coins`);
  const code = $persistentStore.read(WT_INVITER) || '';
  if (before.canSetInviter && code) {
    try { await wtRequest(account, 'setInviter', { inviteCode: code }); messages.push('邀请码：回填成功'); }
    catch (e) { messages.push(`邀请码：${wtError(e)}`); }
  }
  const after = await wtRequest(account, 'queryBalanceAndBonus');
  const delta = Number(after.balance) - Number(before.balance);
  messages.push(`最新余额：${after.balance} Coins（${delta >= 0 ? '+' : ''}${delta.toFixed(4)}）`);
  return `${label}\n${messages.join('\n')}`;
}
async function wtTask() {
  const store = wtLoad();
  const ids = Object.keys(store);
  if (!ids.length) { wtNotify('尚未获取登录凭据', '打开「我的」页，等待余额加载完成'); return; }
  const output = [];
  for (let i = 0; i < ids.length; i++) {
    const account = store[ids[i]];
    try { output.push(await wtExecute(ids[i], account, store)); }
    catch (e) {
      const reason = e && e.code
        ? `请求失败（retcode ${e.code}）：${wtError(e)}`
        : `网络请求失败：${wtError(e)}（请检查青龙网络和登录凭据）`;
      output.push(`${account.label || ids[i]}\n出口：${wtPolicyLabel(account)}\n${reason}`);
    }
    if (i + 1 < ids.length) await wtSleep(3000);
  }
  wtNotify(`执行完成（${ids.length} 个账号）`, output.join('\n——————\n'));
}
function wtCaptureResponse() {
  try {
    const obj = JSON.parse((typeof $response !== 'undefined' && $response && $response.body) || '{}');
    const code = obj && obj.result && obj.result.inviteCode;
    if (code) {
      const changed = $persistentStore.read(WT_INVITER) !== code;
      if (changed) $persistentStore.write(code, WT_INVITER);
      // 每次获取到邀请码都通知，60 秒内只弹一次（邀请码为纯字符串，节流时间戳单独存一个 key）
      const now = Date.now();
      const last = Number($persistentStore.read(WT_INVITER + '_ck_notify_at') || 0);
      if (now - last >= 60000) {
        $persistentStore.write(String(now), WT_INVITER + '_ck_notify_at');
        wtNotify('邀请码已保存', '允许绑定邀请人的账号会在任务中自动回填');
      } else console.log('[WeTalk] 邀请码已获取（通知节流）');
    }
  } catch (e) { console.log(`[WeTalk] 邀请码解析失败：${wtError(e)}`); }
}
function wtCaptureRequest() {
  try {
    const raw = wtCapture($request);
    if (!raw.callpin || !raw.uniquedeviceid || !raw.email) throw new Error('缺少账号、设备或邮箱参数');
    const headers = {};
    let ua = '';
    Object.keys($request.headers || {}).forEach(k => {
      headers[k] = $request.headers[k];
      if (k.toLowerCase() === 'user-agent') ua = $request.headers[k];
    });
    const store = wtLoad();
    const id = wtAccountId(raw);
    const old = store[id];
    const account = { raw, headers, ua, label: wtDecode(raw.email), updatedAt: Date.now() };
    if (old && old.policy) account.policy = old.policy;
    // 每次获取到 CK 都通知，同一账号 60 秒内只弹一次，避免刷屏
    const now = Date.now();
    const shouldNotify = !old || now - (Number(old.ckNotifyAt) || 0) >= 60000;
    account.ckNotifyAt = shouldNotify ? now : old.ckNotifyAt;
    store[id] = account;
    wtSave(store);
    if (shouldNotify) wtNotify('登录凭据已保存', `${account.label}\n账号数：${Object.keys(store).length}`);
    else console.log(`[WeTalk] CK 已静默更新：${account.label}（通知节流）`);
  } catch (e) { wtNotify('获取登录凭据失败', wtError(e)); }
}
if (__surgeMode(wtIsRequest || wtIsResponse) === 'capture' && (wtIsRequest || wtIsResponse)) {
  if (__surgeCaptureEnabled()) {
    if (wtIsResponse) wtCaptureResponse(); else wtCaptureRequest();
  }
  $done({});
} else {
  wtTask().catch(e => wtNotify('任务异常', wtError(e))).then(() => $done(), () => $done());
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
