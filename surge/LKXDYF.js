/*
老百姓大药房小程序签到（Surge 版）

原作者：怎么肥事
原版：Quantumult X（https://github.com/ZenmoFeiShi/Qx）
Surge 适配：leoqyellow

说明：先手动打开老百姓大药房小程序/App 签到一次，触发签到请求完成参数（CK）捕获，之后每天按设定时间自动签到。需开启 MitM 并信任证书。

安装同目录的 .sgmodule 即可；手动配置如下：

[Script]
老百姓大药房 CK 捕获 = type=http-request, pattern=^https:\/\/mall\.lbxcn\.com\/mall\/scc-point-member\/crm-api\/bonus\/sign-in, requires-body={{{capture}}}, max-size=1048576, timeout=10, script-path=https://raw.githubusercontent.com/leoqyellow/leo/main/surge/LKXDYF.js, argument=mode=capture&notify={{{notify}}}&capture={{{capture}}}
老百姓大药房签到 = type=cron, cronexp="{{{minute}}} {{{hour}}} * * *", wake-system=true, timeout=60, script-path=https://raw.githubusercontent.com/leoqyellow/leo/main/surge/LKXDYF.js, argument=mode=task&notify={{{notify}}}

[MITM]
hostname = %APPEND% mall.lbxcn.com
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

const key = "lbx_signin_data";
const signUrl = "https://mall.lbxcn.com/mall/scc-point-member/crm-api/bonus/sign-in";

function lbxCapture() {
  if (!$request.headers || !Object.keys($request.headers).length) return;
  // 每次获取到 CK 都通知，60 秒内只弹一次，避免刷屏
  let lastNotifyAt = 0;
  try { lastNotifyAt = Number(JSON.parse($persistentStore.read(key) || "{}").ckNotifyAt) || 0; } catch (e) {}
  const now = Date.now();
  const shouldNotify = now - lastNotifyAt >= 60000;
  const saved = {
    url: $request.url,
    method: $request.method,
    headers: $request.headers,
    body: $request.body || "",
    ckNotifyAt: shouldNotify ? now : lastNotifyAt
  };
  if ($persistentStore.write(JSON.stringify(saved), key) === false) {
    __surgeNotify("老百姓大药房", "凭据保存失败", "请检查 Surge 持久化存储");
    return;
  }
  if (shouldNotify) __surgeNotify("老百姓大药房", "参数获取成功", "");
  else console.log("[老百姓大药房] 参数已更新（通知节流）");
}

function lbxTask() {
  const saved = $persistentStore.read(key);
  if (!saved) {
    __surgeNotify("老百姓大药房", "❌ 参数未获取", "请先手动打开App签到触发请求");
    $done();
    return;
  }
  let info;
  try { info = JSON.parse(saved); } catch (_) { info = null; }
  if (!info || !info.headers) {
    __surgeNotify("老百姓大药房", "凭据不可用", "请重新打开应用获取凭据");
    $done();
    return;
  }
  const request = {
    url: signUrl,
    method: "POST",
    headers: info.headers,
    body: info.body
  };
  __surgeFetch(request).then(response => {
    try {
      const obj = JSON.parse(response.body);
      if (response.statusCode >= 200 && response.statusCode < 300 && obj.code === 0) {
        const days = obj.data?.consecutiveDay ?? "未知";
        const bonus = obj.data?.bonus ?? "未知";
        __surgeNotify("老百姓大药房签到成功", "", `已签到${days}天，获得积分：${bonus}`);
      } else if (obj.message) {
        __surgeNotify("老百姓大药房签到失败", "", obj.message);
      } else {
        __surgeNotify("老百姓大药房签到返回异常", "", "HTTP " + response.statusCode);
      }
    } catch (e) {
      console.log("解析失败: " + e);
      __surgeNotify("老百姓大药房签到异常", "", "HTTP " + response.statusCode);
    }
    $done();
  }, err => {
    console.log("请求异常: " + err.message);
    __surgeNotify("老百姓大药房签到失败", "网络异常", err.message);
    $done();
  });
}

const __lbxHasRequest = typeof $request !== "undefined" && !!$request;
if (__surgeMode(__lbxHasRequest) === "capture" && __lbxHasRequest) {
  if (__surgeCaptureEnabled()) lbxCapture();
  $done({});
} else {
  if (__surgeMode(false) === "capture") console.log("[老百姓大药房] 手动运行无请求可捕获，改为执行签到任务");
  lbxTask();
}
