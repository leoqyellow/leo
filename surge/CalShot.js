/*
CalShot 每日打卡（Surge 版）

原作者：怎么肥事
原版：Quantumult X（https://github.com/ZenmoFeiShi/Qx）
Surge 适配：leoqyellow
说明：打开 CalShot App，触发 check-ins/statistics 或 co-builder/profile 请求即可捕获 Authorization 请求头，之后每天按设定时间自动打卡。需开启 MitM 并信任证书。

安装同目录的 CalShot.sgmodule 即可；手动配置如下：

[Script]
CalShot CK 捕获 = type=http-request, pattern=^https:\/\/calshotapi\.sdtsdt\.net\/api\/v1\/(check-ins\/statistics|co-builder\/profile), timeout=10, script-path=https://raw.githubusercontent.com/leoqyellow/leo/main/surge/CalShot.js, argument=mode=capture&notify={{{notify}}}&capture={{{capture}}}
CalShot 每日打卡 = type=cron, cronexp="{{{minute}}} {{{hour}}} * * *", wake-system=true, timeout=60, script-path=https://raw.githubusercontent.com/leoqyellow/leo/main/surge/CalShot.js, argument=mode=task&notify={{{notify}}}

[MITM]
hostname = %APPEND% calshotapi.sdtsdt.net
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

const ckKey = "calshot_checkin_headers";

(function () {
if (surgeMode === "capture" && surgeHasRequest && !surgeCaptureEnabled) {
  $done({});
} else if (surgeMode === "capture" && surgeHasRequest) {
  const headers = {};
  for (const key of Object.keys($request.headers || {})) headers[key.toLowerCase()] = $request.headers[key];

  const auth = String(headers.authorization || "").trim();

  if (!auth) {
    $done({});
  } else {
    const ckObj = {
      "User-Agent": headers["user-agent"] || "Dart/3.11 (dart:io)",
      "Authorization": auth
    };

    let prevCk = {};
    try { prevCk = JSON.parse($persistentStore.read(ckKey) || "{}") || {}; } catch (e) {}
    const ckDue = surgeCkDue(prevCk.ckNotifyAt);
    ckObj.ckNotifyAt = ckDue ? Date.now() : (prevCk.ckNotifyAt || 0);
    if ($persistentStore.write(JSON.stringify(ckObj), ckKey) === false) {
      surgeNotify("CalShot", "凭据保存失败", "请检查 Surge 持久化存储");
      $done({});
      return;
    }

    if (ckDue) surgeNotify("CalShot 打卡", "请求头获取成功", "凭据已保存");
    $done({});
  }
} else {
  if (surgeMode === "capture") console.log("【CalShot】手动运行无请求可捕获，改为执行打卡");
  const headersRaw = $persistentStore.read(ckKey);

  if (!headersRaw) {
    surgeNotify("CalShot 打卡", "⚠️ 未获取到请求头", "请先手动打开App触发获取");
    console.log("【CalShot】未获取到请求头，无法执行打卡");
    $done();
    return;
  }

  let ckObj;
  try { ckObj = JSON.parse(headersRaw); } catch (_) { ckObj = null; }
  if (!ckObj || !ckObj.Authorization) {
    surgeNotify("CalShot", "凭据不可用", "请重新打开应用获取凭据");
    $done();
    return;
  }

  const request = {
    url: "https://calshotapi.sdtsdt.net/api/v1/check-ins",
    method: "POST",
    headers: {
      "User-Agent": ckObj["User-Agent"],
      "Authorization": ckObj["Authorization"],
      "Content-Type": "application/json",
      "Accept-Encoding": "gzip"
    },
    body: JSON.stringify({ "checkInType": "daily" })
  };

  surgeFetch(request).then(res => {

    try {
      const data = JSON.parse(res.body);

      if (res.statusCode >= 200 && res.statusCode < 300 && data.code === 0) {
        const date = data.data?.checkInDate || "";
        surgeNotify("CalShot 打卡成功", "", `已完成 ${date} 每日打卡 +5 共建积分`);
      } else {
        surgeNotify("CalShot 打卡提示", "", data.message || "HTTP " + res.statusCode);
      }
    } catch (e) {

      surgeNotify("CalShot 打卡", "⚠️ 解析失败", "请检查登录状态或网络");
    }
    $done();
  }, err => {
    console.log(`【CalShot】请求失败，错误信息：${err.error}`);
    surgeNotify("CalShot 打卡", "⚠️ 请求失败", err.error || "");
    $done();
  });
}
})();
