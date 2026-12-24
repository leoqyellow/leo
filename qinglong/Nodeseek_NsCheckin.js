/*
NS论坛签到 · 青龙版
cron: 1 0 * * *
new Env('NS论坛签到');

青龙环境变量  QL_NODESEEK
取值位置  登录 NodeSeek 后点击头像，查看 /api/account/getInfo/ 下的个人信息请求。
必填内容  Cookie 填请求头 Cookie 的完整值，多项以分号分隔。不要加 Cookie 字样和冒号。
补充说明  User-Agent、Referer、refract-key、refract-sign 可按同名请求头补充。不要使用响应头 Set-Cookie。

变量值示例（只粘贴下一行 JSON，替换示例值，不加外层引号）
{"Cookie":"session=示例","User-Agent":"示例"}

已有 Surge 数据可用 NS_NodeseekHeaders。直接填该键保存的 JSON 对象，不要再套一层键名。
仅使用本人凭据。青龙不会自动同步手机数据，请在面板填写，勿将真实值写入脚本。
运行需要 Node.js 22+ 和同目录的 ql_runtime.js。

原作 怎么肥事（Surge 适配：leoqyellow）
https://github.com/ZenmoFeiShi/Qx
*/
const config = {"title": "NS论坛签到", "env": "QL_NODESEEK", "keys": ["NS_NodeseekHeaders"], "timeout": 60};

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

const NS_HEADER_KEY = "NS_NodeseekHeaders";
const isGetHeader = surgeMode === "capture" && surgeHasRequest;

const NEED_KEYS = [
  "Connection",
  "Accept-Encoding",
  "Priority",
  "Content-Type",
  "Origin",
  "refract-sign",
  "User-Agent",
  "refract-key",
  "Sec-Fetch-Mode",
  "Cookie",
  "Host",
  "Referer",
  "Accept-Language",
  "Accept",
];

function pickNeedHeaders(src = {}) {
  const dst = {};
  for (const key of Object.keys(src)) {
    const name = NEED_KEYS.find(item => item.toLowerCase() === key.toLowerCase());
    if (name) dst[name] = src[key];
  }
  return dst;
}

(function () {
if (isGetHeader && !surgeCaptureEnabled) {
  $done({});
} else if (isGetHeader) {
  const allHeaders = $request.headers || {};
  const picked = pickNeedHeaders(allHeaders);

  if (!String(picked.Cookie || "").trim()) {
    // 未登录的请求不能覆盖已保存的会话。
    $done({});
  } else {
    let prevPicked = {};
    try { prevPicked = JSON.parse($persistentStore.read(NS_HEADER_KEY) || "{}") || {}; } catch (e) {}
    const ckDue = surgeCkDue(prevPicked.ckNotifyAt);
    picked.ckNotifyAt = ckDue ? Date.now() : (prevPicked.ckNotifyAt || 0);
    const ok = $persistentStore.write(JSON.stringify(picked), NS_HEADER_KEY);
    if (ok) {
      if (ckDue) surgeNotify("NodeSeek", "登录凭据已保存", "之后将每天自动签到");
    } else {
      surgeNotify("NodeSeek", "凭据保存失败", "请检查 青龙数据目录");
    }
    $done({});
  }
} else {
  // 🔹 读取已保存指定 headers，重放签到请求：https://www.nodeseek.com/api/attendance?random=true
  const raw = $persistentStore.read(NS_HEADER_KEY);
  if (!raw) {
    surgeNotify("NodeSeek 签到", "尚未获取登录凭据", "请登录 NodeSeek，点击头像进入个人信息页");
    $done();
    return;
  }

  let savedHeaders = {};
  try {
    savedHeaders = JSON.parse(raw) || {};
    if (!savedHeaders.Cookie) throw new Error("缺少 Cookie");
  } catch (e) {
    console.log("[NS] 本地凭据不可用");
    surgeNotify("NodeSeek 签到", "无法签到", "登录凭据不可用，请重新打开个人信息页");
    $done();
    return;
  }

  const url = `https://www.nodeseek.com/api/attendance?random=true`;
  const method = `POST`;

  const headers = {
    Connection: savedHeaders["Connection"] || `keep-alive`,
    "Accept-Encoding":
      savedHeaders["Accept-Encoding"] || `gzip, deflate, br`,
    Priority: savedHeaders["Priority"] || `u=3, i`,
    "Content-Type":
      savedHeaders["Content-Type"] || `text/plain;charset=UTF-8`,
    Origin: savedHeaders["Origin"] || `https://www.nodeseek.com`,
    "refract-sign": savedHeaders["refract-sign"] || ``,
    "User-Agent":
      savedHeaders["User-Agent"] ||
      `Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.7.2 Mobile/15E148 Safari/604.1`,
    "refract-key": savedHeaders["refract-key"] || ``,
    "Sec-Fetch-Mode": savedHeaders["Sec-Fetch-Mode"] || `cors`,
    Cookie: savedHeaders["Cookie"] || ``,
    Host: savedHeaders["Host"] || `www.nodeseek.com`,
    Referer:
      savedHeaders["Referer"] ||
      `https://www.nodeseek.com/sw.js?v=0.3.33`,
    "Accept-Language":
      savedHeaders["Accept-Language"] || `zh-CN,zh-Hans;q=0.9`,
    Accept: savedHeaders["Accept"] || `*/*`,
  };

  const body = ``;

  const myRequest = {
    url: url,
    method: method,
    headers: headers,
    body: body,
  };

  surgeFetch(myRequest).then(
    (resp) => {
      const status = resp.statusCode;
      const body = resp.body || "";

      let result;
      try { result = JSON.parse(body); } catch (_) { result = null; }
      const message = String(result && result.message || "").slice(0, 160);
      if (status === 401 || status === 403) {
        surgeNotify("NodeSeek 签到", "访问受限 " + status, message || "请检查登录状态或稍后重试");
      } else if (status < 200 || status >= 300) {
        surgeNotify("NodeSeek 签到", "请求异常 " + status, message || "请稍后重试");
      } else if (result && result.success === true) {
        surgeNotify("NodeSeek 签到", "签到成功", message);
      } else {
        surgeNotify("NodeSeek 签到", "签到结果待确认", message || "请检查登录状态或返回格式");
      }
      $done();
    },
    (reason) => {
      const err = reason?.error ? String(reason.error) : String(reason || "");
      console.log(`[NS签到] request error: ${err}`);
      surgeNotify("NodeSeek 签到", "请求错误", err);
      $done();
    }
  );
}
})();

}

module.exports = { config, task };
if (require.main === module) {
    require('./ql_runtime.js').run(config, task).catch(() => {
        console.error(config.title + ' · 执行异常，请检查 Node.js 版本、数据目录和任务超时');
        process.exitCode = 1;
    });
}
