/*
 * 学信网 (chsi.com.cn) 学籍信息改写 —— Surge http-response 脚本
 *
 * 字段映射：
 *   "rxrq":"..."  → 入学日期
 *   "byrq":"..."  → 毕业日期
 *   "xjzt":"..."  → 学籍状态
 *   "xz":"..."    → 学制
 *   "yxmc":"..."  → 院系/学校名称
 *   "xh":"..."    → 学号（页面里是 \udXXX 代理对混淆值，一并覆盖）
 *   "bh":"..."    → 班级（同上）
 *
 * 参数来源优先级：脚本行 argument= 注入的字符串 > 本文件 DEFAULTS。
 * 注意：模块头的 #!arguments 只负责「编辑参数」UI 和 {{{key}}} 占位符替换，
 * 不会自动注入 $argument；必须在 [Script] 行的 argument= 里显式引用。
 * $argument 兼容 object / JSON 字符串 / k=v&k=v / k:v;k:v / 单个 k=v，
 * 并对 null、'null'、'undefined'、空串、未替换的 {{{key}}} 一律回落 DEFAULTS。
 * 响应体兼容：字面中文 / Unicode 转义 JSON；非 UTF-8（GBK）自动改用转义形式回写。
 */
(function () {
  var DEBUG = true; // 排查参数传递时置 true，稳定后改 false

  var DEFAULTS = {
    rxrq: '2026年09月01日',
    byrq: '2030年06月30日',
    xjzt: '在籍（注册学籍）',
    xz: '4年',
    yxmc: '清华大学',
    xh: '202201010101',
    bh: '计算机科学与技术2022级1班'
  };
  var KEYS = ['rxrq', 'byrq', 'xjzt', 'xz', 'yxmc', 'xh', 'bh'];

  // ---------- $argument 归一化 ----------
  function normalizeArgument(raw) {
    if (raw === undefined || raw === null) return {};
    if (typeof raw === 'object') return raw;
    if (typeof raw !== 'string') return {};

    var s = raw.trim();
    if (!s || s === 'null' || s === 'undefined' || s === '{}') return {};

    // 1) JSON：{"rxrq":"...","yxmc":"..."}
    try {
      var o = JSON.parse(s);
      if (o && typeof o === 'object') return o;
    } catch (e) {}

    // 2) k=v&k=v 或 k:v;k:v
    var sep = s.indexOf('&') > -1 ? '&' : (s.indexOf(';') > -1 ? ';' : '');
    var out = {};
    if (sep) {
      s.split(sep).forEach(function (pair) {
        var i = pair.indexOf('=');
        if (i < 0) i = pair.indexOf(':');
        if (i < 1) return;
        var k = safeDecode(pair.slice(0, i).trim());
        var v = safeDecode(pair.slice(i + 1).trim());
        if (k) out[k] = v;
      });
      return out;
    }

    // 3) 单个 k=v
    var j = s.indexOf('=');
    if (j > 0) {
      out[s.slice(0, j).trim()] = s.slice(j + 1).trim();
      return out;
    }
    return {};
  }

  // 参数可能已解码，也可能是百分号编码；解不开就原样返回
  function safeDecode(v) {
    try { return decodeURIComponent(v); } catch (e) { return v; }
  }

  var RAW_ARG = (typeof $argument === 'undefined') ? undefined : $argument;
  var ARG = normalizeArgument(RAW_ARG);

  // 有值就用参数，缺/空/null/未替换占位符一律回落默认
  function pick(k) {
    var v = ARG[k];
    if (v === undefined || v === null) return DEFAULTS[k];
    if (typeof v === 'object') return DEFAULTS[k];
    v = String(v).trim();
    if (v === '' || v === 'null' || v === 'undefined') return DEFAULTS[k];
    if (/^\{\{\{.*\}\}\}$/.test(v)) return DEFAULTS[k];
    return v;
  }

  var VALUES = {};
  KEYS.forEach(function (k) { VALUES[k] = pick(k); });

  if (DEBUG) {
    try {
      var typeName = (RAW_ARG === undefined) ? 'undefined' : (RAW_ARG === null ? 'null' : typeof RAW_ARG);
      var preview = (typeof RAW_ARG === 'string') ? RAW_ARG.slice(0, 160) : JSON.stringify(RAW_ARG);
      console.log('[chsi] $argument type=' + typeName + ' raw=' + preview);
      console.log('[chsi] matched=' + Object.keys(ARG).join(',') + ' effective=' + JSON.stringify(VALUES));
    } catch (e) {}
  }

  // ---------- 响应体改写 ----------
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

  KEYS.forEach(function (k) {
    // 匹配 "key":"任意内容"，内容允许含转义序列
    var re = new RegExp('"' + k + '"\\s*:\\s*"(?:[^"\\\\]|\\\\.)*"', 'g');
    body = body.replace(re, '"' + k + '":"' + enc(VALUES[k]) + '"');
  });

  $done({ body: body });
})();
