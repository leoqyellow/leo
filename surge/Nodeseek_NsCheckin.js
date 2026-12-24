/*
NS论坛签到（Surge 版）

原作者：怎么肥事
原版：Quantumult X（https://github.com/ZenmoFeiShi/Qx）
Surge 适配：leoqyellow
说明：点击个人头像进入信息页面（getInfo?readme=1 请求）捕获指定请求头，之后每天按设定时间自动签到。需开启 MitM 并信任证书。

安装同目录的 Nodeseek_NsCheckin.sgmodule 即可；手动配置如下：

[Script]
NS论坛 CK 捕获 = type=http-request, pattern=^https:\/\/www\.nodeseek\.com\/api\/account\/getInfo\/\d+\?readme=1$, timeout=10, script-path=https://raw.githubusercontent.com/leoqyellow/leo/main/surge/Nodeseek_NsCheckin.js, argument=mode=capture&notify={{{notify}}}&capture={{{capture}}}
NS论坛签到 = type=cron, cronexp="{{{minute}}} {{{hour}}} * * *", wake-system=true, timeout=60, script-path=https://raw.githubusercontent.com/leoqyellow/leo/main/surge/Nodeseek_NsCheckin.js, argument=mode=task&notify={{{notify}}}

[MITM]
hostname = %APPEND% www.nodeseek.com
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
      if (ckDue) surgeNotify("NS Headers 获取成功", "", "指定请求头已持久化保存。");
    } else {
      surgeNotify("NS Headers 保存失败", "", "写入持久化存储失败，请检查配置。");
    }
    $done({});
  }
} else {
  if (surgeMode === "capture") console.log("[NS] 手动运行无请求可捕获，改为执行签到");
  // 🔹 读取已保存指定 headers，重放签到请求：https://www.nodeseek.com/api/attendance?random=true
  const raw = $persistentStore.read(NS_HEADER_KEY);
  if (!raw) {
    surgeNotify("NS签到结果", "无法签到", "本地没有已保存的请求头，请先抓包访问一次 个人页面。");
    $done();
    return;
  }

  let savedHeaders = {};
  try {
    savedHeaders = JSON.parse(raw) || {};
    if (!savedHeaders.Cookie) throw new Error("缺少 Cookie");
  } catch (e) {
    console.log("[NS] 本地凭据不可用");
    surgeNotify("NS签到结果", "无法签到", "本地保存的请求头数据损坏，请重新访问一次个人页面。");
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
        surgeNotify("NS签到结果", "访问受限 " + status, message || "请检查登录状态或稍后重试");
      } else if (status < 200 || status >= 300) {
        surgeNotify("NS签到结果", "请求异常 " + status, message || "请稍后重试");
      } else if (result && result.success === true) {
        surgeNotify("NS签到结果", "签到成功", message);
      } else {
        surgeNotify("NS签到结果", "未确认签到成功", message || "请检查登录状态或返回格式");
      }
      $done();
    },
    (reason) => {
      const err = reason?.error ? String(reason.error) : String(reason || "");
      console.log(`[NS签到] request error: ${err}`);
      surgeNotify("NS签到结果", "请求错误", err);
      $done();
    }
  );
}
})();
