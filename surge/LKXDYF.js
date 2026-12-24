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
function __surgeFetch(options) {
    return new Promise(function (resolve, reject) {
        const method = String((options && options.method) || "GET").toUpperCase();
        const req = { url: options.url, headers: options.headers || {} };
        if (options.body !== undefined && options.body !== null) req.body = options.body;
        const opts = options.opts || {};
        // 原版 opts.policy 直通 Surge policy（direct 映射为 DIRECT）；hints/redirection 为原版专有，丢弃
        if (opts.policy) req.policy = String(opts.policy).toLowerCase() === "direct" ? "DIRECT" : opts.policy;
        const cb = function (error, response, data) {
            if (error) { const e = new Error(String(error)); e.error = String(error); reject(e); return; }
            resolve({ statusCode: response ? (response.status || response.statusCode || 0) : 0, headers: response ? response.headers : {}, body: data || "" });
        };
        if (method === "POST") $httpClient.post(req, cb); else $httpClient.get(req, cb);
    });
}

const key = "lbx_signin_data";
const signUrl = "https://mall.lbxcn.com/mall/scc-point-member/crm-api/bonus/sign-in";

function lbxCapture() {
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
  $persistentStore.write(JSON.stringify(saved), key);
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
  const info = JSON.parse(saved);
  const request = {
    url: signUrl,
    method: "POST",
    headers: info.headers,
    body: info.body
  };
  __surgeFetch(request).then(response => {
    try {
      const obj = JSON.parse(response.body);
      if (obj.code === 0) {
        const days = obj.data?.consecutiveDay ?? "未知";
        const bonus = obj.data?.bonus ?? "未知";
        __surgeNotify("老百姓大药房签到成功", "", `已签到${days}天，获得积分：${bonus}`);
      } else if (obj.message) {
        __surgeNotify("老百姓大药房签到失败", "", obj.message);
      } else {
        __surgeNotify("老百姓大药房签到返回异常", "", response.body);
      }
    } catch (e) {
      console.log("解析失败: " + e);
      __surgeNotify("老百姓大药房签到异常", "", response.body);
    }
    $done();
  }, err => {
    console.log("请求异常: " + JSON.stringify(err));
    __surgeNotify("老百姓大药房签到失败", "网络异常", JSON.stringify(err));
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
