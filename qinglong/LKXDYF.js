/*
老百姓大药房 签到 · 青龙版
cron: 1 0 * * *
new Env('老百姓大药房 签到');

青龙环境变量  QL_LKXDYF
取值位置  老百姓大药房小程序手动签到一次，查看 /crm-api/bonus/sign-in 请求。
必填内容  headers 是本人该请求的业务请求头对象，保留实际认证字段和 Content-Type。body 是原请求正文字符串。
补充说明  示例只展示嵌套格式。若实际正文是 JSON，请把它转成带转义的字符串。无正文填空字符串。无需填写 URL 和 method。

变量值示例（只粘贴下一行 JSON，替换示例值，不加外层引号）
{"headers":{"Cookie":"示例","Content-Type":"application/json"},"body":"{\"字段\":\"示例\"}"}

已有 Surge 数据可用 lbx_signin_data。直接填该键保存的 JSON 对象，不要再套一层键名。
仅使用本人凭据。青龙不会自动同步手机数据，请在面板填写，勿将真实值写入脚本。
运行需要 Node.js 22+ 和同目录的 ql_runtime.js。

原作 怎么肥事（Surge 适配：leoqyellow）
https://github.com/ZenmoFeiShi/Qx
*/
const config = {"title": "老百姓大药房 签到", "env": "QL_LKXDYF", "keys": ["lbx_signin_data"], "timeout": 60};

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
    __surgeNotify("老百姓大药房", "凭据保存失败", "请检查 青龙数据目录");
    return;
  }
  if (shouldNotify) __surgeNotify("老百姓大药房", "签到参数已保存", "之后将每天自动签到");
  else console.log("[老百姓大药房] 参数已更新（通知节流）");
}

function lbxTask() {
  const saved = $persistentStore.read(key);
  if (!saved) {
    __surgeNotify("老百姓大药房", "尚未保存签到参数", "请在老百姓大药房小程序手动签到一次");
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
  lbxTask();
}

}

module.exports = { config, task };
if (require.main === module) {
    require('./ql_runtime.js').run(config, task).catch(() => {
        console.error(config.title + ' · 执行异常，请检查 Node.js 版本、数据目录和任务超时');
        process.exitCode = 1;
    });
}
