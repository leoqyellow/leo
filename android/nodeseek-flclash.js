// NodeSeek for FlClash / Concord. Only for your own signed-in account.
// The two script entries share one explicit key. Never print headers or bodies.
(function () {
  'use strict';
  const key = 'leo.flclash.nodeseek.v1';
  const capture = typeof $request !== 'undefined' && $request != null;
  function finish(text) {
    if (text) {
      console.log('NodeSeek · ' + text);
      $notification.post('NodeSeek', capture ? '登录验证' : '每日签到', text);
    }
    $done({});
  }
  try {
    let session;
    if (capture) {
      if (!/^https:\/\/www\.nodeseek\.com\/api\/account\/getInfo\/[^/?#]+(?:\?|$)/i.test($request.url)
          || $request.method !== 'GET' || typeof $response === 'undefined' || $response.status !== 200) return finish();
      const headers = $request.headers;
      const cookie = String(headers.Cookie || headers.cookie || '').replace(/,\s*(?=[^=;,\s]+=)/g, '; ');
      if (!cookie) return finish('未检测到登录信息，请登录后重新打开个人名片');
      session = {cookie, ua: headers['User-Agent'] || headers['user-agent'] || ''};
    } else {
      session = JSON.parse($persistentStore.read(key) || 'null');
      if (!session || !session.cookie) return finish('请先将 TokenHost 设为 www 并打开自己的个人名片');
    }
    const headers = {Cookie: session.cookie, Accept: 'application/json', Origin: 'https://www.nodeseek.com',
      Referer: 'https://www.nodeseek.com/board', 'Content-Type': 'application/json'};
    if (session.ua) headers['User-Agent'] = session.ua;
    const random = typeof $argument !== 'undefined' && String($argument) === 'true';
    $httpClient.post({
      url: 'https://www.nodeseek.com/api/attendance?random=' + random,
      headers, body: JSON.stringify({random}), timeout: 12, 'auto-redirect': false
    }, function (error, response, body) {
      if (error || !response) return finish('网络请求失败，请检查连接');
      const status = Number(response.status || response.statusCode);
      let data;
      try { data = JSON.parse(body); } catch (_) {}
      const already = data && /今[天日]已(?:经)?(?:完成)?签到/.test(String(data.message));
      if (!(status >= 200 && status < 300 && data && data.success === true) && !(already && (status === 200 || status === 400 || status === 409))) {
        return finish('签到未确认（HTTP ' + status + '），请检查网页登录和验证状态。未更新本地登录信息');
      }
      let result = already ? '今天已签到' : '签到成功';
      if (!already && typeof data.gain === 'number') result += '，获得 ' + data.gain + ' 鸡腿';
      if (capture) {
        const saved = $persistentStore.write(JSON.stringify(session), key);
        result += saved ? '。登录信息已保存，请将 TokenHost 改回 off' : '。登录信息保存失败';
      }
      finish(result);
    });
  } catch (_) {
    finish('脚本执行失败，请检查模块版本和本地存储');
  }
})();
