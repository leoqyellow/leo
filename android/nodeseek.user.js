// ==UserScript==
// @name         NodeSeek 每日签到（安卓浏览器）
// @namespace    https://github.com/leoqyellow/leo
// @version      1.0.0
// @description  每天北京时间 09:15 后首次访问签到，脚本菜单可立即签到或切换奖励。可配合安卓自动化每天打开首页。
// @match        https://www.nodeseek.com/*
// @exclude      https://www.nodeseek.com/api/*
// @run-at       document-idle
// @noframes
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// ==/UserScript==

(() => {
  'use strict';
  const random = GM_getValue('random', false);
  function show(message) {
    const tip = document.createElement('div');
    tip.setAttribute('role', 'status');
    tip.style.cssText = 'position:fixed;bottom:12%;left:5%;right:5%;margin:auto;max-width:340px;background:#152635;color:white;padding:14px;border-radius:12px;font:15px/1.6 sans-serif;text-align:center;z-index:2147483647';
    tip.textContent = 'NodeSeek · ' + message;
    document.body.appendChild(tip);
    setTimeout(() => tip.remove(), 6500);
  }

  async function check(manual) {
    const now = new Date(Date.now() + 8 * 3600000).toISOString();
    const day = now.slice(0, 10);
    if (!manual && (now.slice(11, 16) < '09:15' ||
        GM_getValue('done') === day || Date.now() - GM_getValue('attempt', 0) < 60000)) return;
    GM_setValue('attempt', Date.now());
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetch('/api/attendance?random=' + GM_getValue('random', false), {
        method: 'POST', credentials: 'same-origin', redirect: 'error',
        headers: {Accept: 'application/json'}, signal: controller.signal
      });
      const result = await response.json().catch(() => null);
      if (!result) return show('请确认已登录并完成网页验证，再手动签到（HTTP ' + response.status + '）');
      const msg = String(result.message || '').slice(0, 100);
      if (response.ok && result.success === true) {
        GM_setValue('done', day);
        show(msg || (result.gain != null ? '签到成功，获得 ' + result.gain + ' 鸡腿' : '签到成功'));
      } else if (/今[天日]已(?:经)?(?:完成)?签到/.test(msg)) {
        GM_setValue('done', day);
        show('今天已签到');
      } else {
        show(msg || '签到失败，请检查登录状态（HTTP ' + response.status + '）');
      }
    } catch {
      show('请求未完成，请检查网络和登录状态后重试');
    } finally {
      clearTimeout(timer);
    }
  }

  function run(manual = false) {
    return navigator.locks
      ? navigator.locks.request('leo-nodeseek-checkin', () => check(manual))
      : check(manual);
  }
  GM_registerMenuCommand('立即签到（忽略时间和本地记录）', () => run(true));
  GM_registerMenuCommand('切换为' + (random ? '固定' : '随机') + '奖励', () => {
    GM_setValue('random', !random);
    location.reload();
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) run();
  });
  setInterval(() => { if (!document.hidden) run(); }, 60000);
  run();
})();
