/*
洪泽论坛签到（多账号） · 青龙版
cron: 8 1 * * *
new Env('洪泽论坛签到（多账号）');
环境变量 QL_HONGZE，格式见 README.md。仅执行定时任务。
原作 怎么肥事（Surge 适配：leoqyellow）
https://github.com/ZenmoFeiShi/Qx
*/
const config = {"title": "洪泽论坛签到（多账号）", "env": "QL_HONGZE", "keys": ["hongze_accounts"], "timeout": 60};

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
  return $persistentStore.write(JSON.stringify(obj), ckKey);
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
    const uid = persist.split(";")[0].split("=")[1];

    const accounts = readAccounts();
    // 旧版在多 Cookie 场景下把分号及下一项名称拼入了账号键。
    const legacy = persist.split("=")[1];
    if (legacy !== uid && accounts[legacy]) {
      if (!accounts[uid]) accounts[uid] = accounts[legacy];
      delete accounts[legacy];
    }
    const isNew = !accounts[uid];

    accounts[uid] = {
      "User-Agent": ua || "MAGAPPX",
      "Cookie": persist
    };

    if (saveAccounts(accounts) === false) {
      surgeNotify("洪泽论坛签到", "凭据保存失败", "请检查 青龙数据目录");
      $done({});
      return;
    }
    // 账号对象以 uid 为键，不能塞时间戳字段，节流时间单独存一个键
    const ckDue = surgeCkDue($persistentStore.read(ckKey + "_ck_notify_at"));
    if (ckDue) $persistentStore.write(String(Date.now()), ckKey + "_ck_notify_at");

    const total = Object.keys(accounts).length;
    console.log(`【洪泽论坛】${isNew ? "新增" : "更新"}账号，当前共 ${total} 个`);

    if (ckDue) surgeNotify("洪泽论坛签到", `${isNew ? "新增" : "更新"}账号成功`, `当前共 ${total} 个账号，凭证已保存`);
    $done({});
  }
} else {
  const accounts = readAccounts();
  const uids = Object.keys(accounts);

  if (uids.length === 0) {
    surgeNotify("洪泽论坛签到", "尚未添加账号", "请打开洪泽论坛 App 的「我的」页面");
    console.log("【洪泽论坛】无账号，无法执行签到");
    $done();
    return;
  }

  function signIn(index, ckObj) {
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
        console.log(`【洪泽论坛】响应：${res.statusCode}`);
        let line;
        try {
          const data = JSON.parse(res.body);
          if (res.statusCode >= 200 && res.statusCode < 300 && (data.success === true || data.code === 100 || data.code === 0)) {
            const des = data.data?.des || "签到成功";
            const cont = data.data?.continue_des || "";
            line = `✅ 账号${index + 1} ${des}${cont ? ` | ${cont}` : ""}`;
          } else {
            line = `⚠️ 账号${index + 1} ${data.msg || "失败"}`;
          }
        } catch (e) {
          line = `⚠️ 账号${index + 1} 解析失败，Cookie可能失效`;
        }
        resolve(line);
      }, err => {
        console.log(`【洪泽论坛】请求失败：${err.error}`);
        resolve(`⚠️ 账号${index + 1} 请求失败 ${err.error || ""}`);
      });
    });
  }

  (async () => {
    const results = [];
    for (const [index, uid] of uids.entries()) {
      results.push(await signIn(index, accounts[uid]));
    }
    surgeNotify("洪泽论坛签到完成", `共 ${uids.length} 个账号`, results.join("\n"));
    console.log(`【洪泽论坛】全部完成：\n${results.join("\n")}`);
    $done();
  })();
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
