/*
洪泽论坛 每日签到（多账号）（Surge 版）

原作者：怎么肥事
原版：Quantumult X（https://github.com/ZenmoFeiShi/Qx）
Surge 适配：leoqyellow
说明：打开洪泽论坛 App 进入「我的」页面触发 getUserInfo 请求捕获账号凭证，多账号逐个登录各捕获一次，之后每天按设定时间自动签到。需开启 MitM 并信任证书。

安装同目录的 hongze.sgmodule 即可；手动配置如下：

[Script]
洪泽论坛 CK 捕获 = type=http-request, pattern=^https:\/\/app\.hongze\.net\/mag\/user\/v1\/User\/getUserInfo, timeout=10, script-path=https://raw.githubusercontent.com/leoqyellow/leo/main/surge/hongze.js, argument=mode=capture&notify={{{notify}}}&capture={{{capture}}}
洪泽论坛签到 = type=cron, cronexp="{{{minute}}} {{{hour}}} * * *", wake-system=true, timeout=60, script-path=https://raw.githubusercontent.com/leoqyellow/leo/main/surge/hongze.js, argument=mode=task&notify={{{notify}}}

[MITM]
hostname = %APPEND% app.hongze.net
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
    const method = String(request.method || "GET").toUpperCase();
    const options = { url: request.url, headers: request.headers || {} };
    if (request.body !== undefined) options.body = request.body;
    // QX opts：policy 透传给 Surge $httpClient（direct/reject 转 Surge 大写写法）；
    // hints/redirection 等 QX 专有 opts 无 Surge 对应项，丢弃。
    let policy = request.policy || (request.opts && request.opts.policy) || "";
    if (/^direct$/i.test(policy)) policy = "DIRECT";
    else if (/^reject$/i.test(policy)) policy = "REJECT";
    if (policy) options.policy = policy;
    const cb = function (error, response, data) {
      if (error) { reject({ error: String(error) }); return; }
      resolve({
        statusCode: response ? (response.status || response.statusCode || 0) : 0,
        headers: response ? (response.headers || {}) : {},
        body: data || ""
      });
    };
    const fn = $httpClient[method.toLowerCase()];
    if (typeof fn === "function") fn(options, cb);
    else reject({ error: "不支持的请求方法：" + method });
  });
}
// CK 捕获通知：每次捕获都通知，同一脚本 60 秒内只弹一次，避免刷屏
function surgeCkDue(lastAt) {
  return surgeNotifyEnabled && Date.now() - (Number(lastAt) || 0) >= 60000;
}

const ckKey = "hongze_accounts";

function readAccounts() {
  try {
    const raw = $persistentStore.read(ckKey);
    const obj = raw ? JSON.parse(raw) : {};
    return obj && typeof obj === "object" ? obj : {};
  } catch (e) {
    return {};
  }
}

function saveAccounts(obj) {
  $persistentStore.write(JSON.stringify(obj), ckKey);
}

(function () {
if (surgeMode === "capture" && surgeHasRequest && !surgeCaptureEnabled) {
  $done({});
} else if (surgeMode === "capture" && surgeHasRequest) {
  const headers = $request.headers;

  const cookie = headers["Cookie"] || headers["cookie"] || "";
  const ua = headers["User-Agent"] || headers["user-agent"] || "";

  const persist = cookie
    .split(";")
    .map(s => s.trim())
    .filter(s => /^[a-f0-9]{32}=[a-f0-9]{32}$/i.test(s))
    .join("; ");

  if (!persist) {
    $done({});
  } else {
    const uid = persist.split("=")[1];

    const accounts = readAccounts();
    const isNew = !accounts[uid];

    accounts[uid] = {
      "User-Agent": ua || "MAGAPPX",
      "Cookie": persist
    };

    saveAccounts(accounts);
    // 账号对象以 uid 为键，不能塞时间戳字段，节流时间单独存一个键
    const ckDue = surgeCkDue($persistentStore.read(ckKey + "_ck_notify_at"));
    if (ckDue) $persistentStore.write(String(Date.now()), ckKey + "_ck_notify_at");

    const total = Object.keys(accounts).length;
    console.log(`【洪泽论坛】${isNew ? "新增" : "更新"}账号 ${uid}，当前共 ${total} 个`);

    if (ckDue) surgeNotify("洪泽论坛签到", `${isNew ? "新增" : "更新"}账号成功`, `当前共 ${total} 个账号，凭证已保存`);
    $done({});
  }
} else {
  if (surgeMode === "capture") console.log("【洪泽论坛】手动运行无请求可捕获，改为执行签到");
  const accounts = readAccounts();
  const uids = Object.keys(accounts);

  if (uids.length === 0) {
    surgeNotify("洪泽论坛签到", "⚠️ 未获取到账号", "请先打开App进入「我的」页面触发获取");
    console.log("【洪泽论坛】无账号，无法执行签到");
    $done();
    return;
  }

  function signIn(uid, ckObj) {
    const request = {
      url: "https://app.hongze.net/mag/sign/v1/sign/sign",
      method: "GET",
      headers: {
        "Host": "app.hongze.net",
        "User-Agent": ckObj["User-Agent"],
        "Cookie": ckObj["Cookie"],
        "Accept": "*/*",
        "Accept-Encoding": "gzip, deflate, br",
        "Accept-Language": "zh-CN,zh-Hans;q=0.9",
        "X-Requested-With": "XMLHttpRequest"
      }
    };

    return new Promise(resolve => {
      surgeFetch(request).then(res => {
        console.log(`【洪泽论坛】账号${uid} 响应：${res.statusCode}\n${res.body}`);
        let line;
        try {
          const data = JSON.parse(res.body);
          if (data.success === true || data.code === 100 || data.code === 0) {
            const des = data.data?.des || "签到成功";
            const cont = data.data?.continue_des || "";
            line = `✅ ${uid.slice(0, 6)}… ${des}${cont ? ` | ${cont}` : ""}`;
          } else {
            line = `⚠️ ${uid.slice(0, 6)}… ${data.msg || "失败"}`;
          }
        } catch (e) {
          line = `⚠️ ${uid.slice(0, 6)}… 解析失败，Cookie可能失效`;
        }
        resolve(line);
      }, err => {
        console.log(`【洪泽论坛】账号${uid} 请求失败：${err.error}`);
        resolve(`⚠️ ${uid.slice(0, 6)}… 请求失败 ${err.error || ""}`);
      });
    });
  }

  (async () => {
    const results = [];
    for (const uid of uids) {
      results.push(await signIn(uid, accounts[uid]));
    }
    surgeNotify("洪泽论坛签到完成", `共 ${uids.length} 个账号`, results.join("\n"));
    console.log(`【洪泽论坛】全部完成：\n${results.join("\n")}`);
    $done();
  })();
}
})();
