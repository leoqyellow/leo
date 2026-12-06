/*
 * 学信网 (chsi.com.cn) 学籍信息改写 —— Surge http-response 脚本
 *
 * 由 5 条 response-override regex 规则转换而来：
 *   "rxrq":"..."  → 入学日期
 *   "byrq":"..."  → 毕业日期
 *   "xjzt":"..."  → 学籍状态
 *   "xz":"..."    → 学制
 *   "yxmc":"..."  → 院系名称
 *
 * 值可在 Surge 模块「编辑参数」里改，不必动脚本。
 * 兼容两种响应体：字面中文 / \uXXXX 转义 JSON；非 UTF-8 响应（GBK）自动改用 \uXXXX 回写。
 */
(function () {
  var DEF = {
    rxrq: '2026年09月01日',
    byrq: '2030年06月30日',
    xjzt: '在籍（注册学籍）',
    xz: '4年',
    yxmc: '清华大学'
  };
  var ARG = (typeof $argument !== 'undefined' && $argument) ? $argument : {};

  var body = $response.body;
  if (!body) { $done({}); return; }

  var ct = '';
  try {
    var h = $response.headers || {};
    ct = String(h['Content-Type'] || h['content-type'] || '').toLowerCase();
  } catch (e) {}
  var isUtf8 = ct.indexOf('utf-8') > -1 || ct.indexOf('utf8') > -1 ||
    ct === '' || ct.indexOf('charset') === -1;

  function enc(s) {
    if (isUtf8) return s;
    return s.replace(/[\u0080-\uffff]/g, function (c) {
      return '\\u' + ('0000' + c.charCodeAt(0).toString(16)).slice(-4);
    });
  }

  Object.keys(DEF).forEach(function (k) {
    var v = (ARG[k] !== undefined && ARG[k] !== null && String(ARG[k]) !== '')
      ? String(ARG[k]) : DEF[k];
    // 匹配 "key":"任意内容"，内容允许含 \" 之类的转义序列
    var re = new RegExp('"' + k + '"\\s*:\\s*"(?:[^"\\\\]|\\\\.)*"', 'g');
    body = body.replace(re, '"' + k + '":"' + enc(v) + '"');
  });

  $done({ body: body });
})();
