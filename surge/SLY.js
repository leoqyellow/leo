/*
随乐游公众号签到（Surge 版）

原作者：TG@ZenMoFiShi
原版：Quantumult X（https://github.com/ZenmoFeiShi/Qx）
Surge 适配：leoqyellow

说明：先手动打开随乐游（公众号/App）触发个人资料请求完成请求头（CK）捕获，之后每天按设定时间自动签到。需开启 MitM 并信任证书。

安装同目录的 .sgmodule 即可；手动配置如下：

[Script]
随乐游 CK 捕获 = type=http-request, pattern=^https:\/\/m\.suileyoo\.com\/api\/user\/profile, timeout=10, script-path=https://raw.githubusercontent.com/leoqyellow/leo/main/surge/SLY.js, argument=mode=capture&notify={{{notify}}}&capture={{{capture}}}
随乐游签到 = type=cron, cronexp="{{{minute}}} {{{hour}}} * * *", wake-system=true, timeout=60, script-path=https://raw.githubusercontent.com/leoqyellow/leo/main/surge/SLY.js, argument=mode=task&notify={{{notify}}}

[MITM]
hostname = %APPEND% m.suileyoo.com
*/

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

const ckKey = "suileyoo_signin_headers";

function slyHeader(headers, name) {
  const keys = Object.keys(headers || {});
  for (let i = 0; i < keys.length; i++) {
    if (keys[i].toLowerCase() === name.toLowerCase()) return String(headers[keys[i]] || "");
  }
  return "";
}

function slyCapture() {
  const headers = (typeof $request !== "undefined" && $request && $request.headers) || {};
  // 每次获取到 CK 都通知，60 秒内只弹一次，避免刷屏
  let lastNotifyAt = 0;
  try { lastNotifyAt = Number(JSON.parse($persistentStore.read(ckKey) || "{}").ckNotifyAt) || 0; } catch (e) {}
  const now = Date.now();
  const shouldNotify = now - lastNotifyAt >= 60000;
  const ckObj = {
    "User-Agent": slyHeader(headers, "User-Agent"),
    "Cookie": slyHeader(headers, "Cookie"),
    "Yoo-Uuid": slyHeader(headers, "Yoo-Uuid"),
    "x-csrf-token": slyHeader(headers, "x-csrf-token"),
    "ckNotifyAt": shouldNotify ? now : lastNotifyAt
  };
  if (!ckObj.Cookie.trim()) return;
  if ($persistentStore.write(JSON.stringify(ckObj), ckKey) === false) {
    __surgeNotify("随乐游", "凭据保存失败", "请检查 Surge 持久化存储");
    return;
  }
  console.log("【随乐游】请求头获取成功，已保存");
  if (shouldNotify) __surgeNotify("随乐游 签到", "请求头获取成功", "凭据已保存");
}

function slyTask() {
  const headersRaw = $persistentStore.read(ckKey);
  if (!headersRaw) {
    __surgeNotify("随乐游 签到", "⚠️ 未获取到请求头", "请先手动打开App触发获取");
    console.log("【随乐游】未获取到请求头，无法执行签到");
    $done();
    return;
  }
  let ckObj;
  try { ckObj = JSON.parse(headersRaw); } catch (_) { ckObj = null; }
  if (!ckObj || !ckObj.Cookie) {
    __surgeNotify("随乐游", "凭据不可用", "请重新打开应用获取凭据");
    $done();
    return;
  }
  const url = "https://m.suileyoo.com/api/v3/activity/signin/latest";
  const request = {
    url: url,
    method: "POST",
    headers: {
      "User-Agent": ckObj["User-Agent"],
      "Cookie": ckObj["Cookie"],
      "Yoo-Uuid": ckObj["Yoo-Uuid"],
      "x-csrf-token": ckObj["x-csrf-token"]
    }
  };
  __surgeFetch(request).then(res => {

    try {
      const data = JSON.parse(res.body);
      if (res.statusCode >= 200 && res.statusCode < 300 && data.code === 0) {
        const rewardTime = data.data?.reward_play_time || "未知";
        __surgeNotify("随乐游 签到成功", "", `赠送游戏时间：${rewardTime}分钟`);
      } else if (data.code === 10001) {
        __surgeNotify("随乐游 签到提示", "", data.message || "无返回信息");
      } else {
        __surgeNotify("随乐游", "签到失败", data.message || "HTTP " + res.statusCode);
      }
    } catch (e) {
      __surgeNotify("随乐游", "响应异常", "请检查登录状态或网络");
    }
    $done();
  }, err => {
    __surgeNotify("随乐游", "请求失败", err.message);
    $done();
  });
}

const __slyHasRequest = typeof $request !== "undefined" && !!$request;
if (__surgeMode(__slyHasRequest) === "capture" && __slyHasRequest) {
  if (__surgeCaptureEnabled()) slyCapture();
  $done({});
} else {
  if (__surgeMode(false) === "capture") console.log("[随乐游] 手动运行无请求可捕获，改为执行签到任务");
  slyTask();
}
