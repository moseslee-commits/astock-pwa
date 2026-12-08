/* ============================================================
   A股智能选股系统 · 共享运行时 (ast-ui.js) v4.8.0
   提供：版本号单点同步、安装引导、数据源状态条、统一空态
   依赖：version.js（window.ASTOCK_RELEASE）可选；无依赖时降级
   ============================================================ */
(function (global) {
  'use strict';

  var ASTUI = {};

  /* ---------------- 版本号 ---------------- */
  function release() {
    return (global.ASTOCK_RELEASE && typeof global.ASTOCK_RELEASE === 'object') ? global.ASTOCK_RELEASE : {};
  }
  function versionText() {
    var v = release().version || global.APP_VERSION || '';
    return v ? ('v' + String(v).replace(/^v/i, '')) : '';
  }
  function syncVersionLabels(root) {
    var v = versionText();
    if (!v) return;
    var nodes = (root || document).querySelectorAll('[data-app-version]');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (el.tagName === 'A') {
        var t = el.textContent || '';
        el.textContent = t.replace(/v?\d+\.\d+\.\d+/g, v.replace(/^v/, ''));
      } else {
        el.textContent = v;
      }
    }
    var apkEls = (root || document).querySelectorAll('[data-apk-link]');
    var apk = release().apk || '';
    for (var k = 0; k < apkEls.length; k++) {
      if (apk) { apkEls[k].setAttribute('href', apk); }
    }
  }
  ASTUI.versionText = versionText;
  ASTUI.syncVersionLabels = syncVersionLabels;

  /* ---------------- 安装引导 ---------------- */
  var INSTALL_KEY = 'ast_install_dismissed_v1';
  var deferredPrompt = null;

  function isStandalone() {
    return (global.matchMedia && global.matchMedia('(display-mode: standalone)').matches) ||
      global.navigator.standalone === true;
  }
  function isIOS() {
    var ua = global.navigator.userAgent || '';
    return /iPad|iPhone|iPod/.test(ua) && !global.MSStream;
  }
  function dismissed() {
    try { return localStorage.getItem(INSTALL_KEY) === '1'; } catch (e) { return false; }
  }
  function setDismissed() {
    try { localStorage.setItem(INSTALL_KEY, '1'); } catch (e) {}
  }

  function mountInstallCard(slot, mode) {
    if (!slot || slot.getAttribute('data-mounted') === '1') return;
    slot.setAttribute('data-mounted', '1');
    var card = document.createElement('div');
    card.className = 'ast-install';
    var desc = mode === 'ios'
      ? '点底部「分享」→「添加到主屏幕」，像 App 一样全屏使用'
      : '免下载，离线也能打开，启动更快';
    card.innerHTML =
      '<div class="ico">↓</div>' +
      '<div class="txt"><div class="t">安装到桌面</div><div class="d">' + desc + '</div></div>' +
      (mode === 'ios' ? '' : '<button type="button" data-act="install">安装</button>') +
      '<button class="x" type="button" data-act="close" aria-label="关闭">✕</button>';
    slot.appendChild(card);

    card.addEventListener('click', function (ev) {
      var act = ev.target && ev.target.getAttribute && ev.target.getAttribute('data-act');
      if (act === 'close') {
        setDismissed();
        card.parentNode && card.parentNode.removeChild(card);
        return;
      }
      if (act === 'install' && deferredPrompt) {
        deferredPrompt.prompt();
        var p = deferredPrompt.userChoice;
        if (p && p.then) {
          p.then(function () { deferredPrompt = null; card.parentNode && card.parentNode.removeChild(card); });
        } else {
          deferredPrompt = null;
        }
      }
    });
  }

  function initInstall() {
    if (isStandalone() || dismissed()) return;
    var slot = document.querySelector('[data-install-slot]');
    if (!slot) return;
    if (isIOS()) { mountInstallCard(slot, 'ios'); return; }
    global.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      deferredPrompt = e;
      mountInstallCard(slot, 'prompt');
    });
  }

  /* ---------------- 数据源状态条 ---------------- */
  function srcbar(target, opts) {
    var el = typeof target === 'string' ? document.querySelector(target) : target;
    if (!el) return null;
    opts = opts || {};
    el.className = 'ast-srcbar' + (opts.level === 'err' ? ' err' : '');
    el.innerHTML = '<span class="dot"></span><span class="txt"></span>' +
      (opts.retryText ? '<button type="button">' + opts.retryText + '</button>' : '');
    el.querySelector('.txt').textContent = opts.text || '';
    if (opts.retryText) {
      el.querySelector('button').addEventListener('click', function () {
        if (typeof opts.onRetry === 'function') opts.onRetry();
      });
    }
    el.hidden = false;
    return el;
  }
  ASTUI.srcbar = srcbar;

  /* ---------------- 统一空态 ---------------- */
  var EMPTY_ICONS = {
    bell: '<path d="M18 8a6 6 0 1 0-12 0c0 6-2 7-2 7h16s-2-1-2-7"/><path d="M10.5 20a2 2 0 0 0 3 0"/>',
    chart: '<path d="M4 19V9M10 19V5M16 19v-6M22 19H2"/>',
    box: '<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 11h18"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/>'
  };
  function empty(target, opts) {
    var el = typeof target === 'string' ? document.querySelector(target) : target;
    if (!el) return null;
    opts = opts || {};
    var icon = EMPTY_ICONS[opts.icon || 'box'] || EMPTY_ICONS.box;
    el.innerHTML =
      '<div class="ast-empty">' +
      '<div class="ico"><svg viewBox="0 0 24 24">' + icon + '</svg></div>' +
      (opts.title ? '<div class="t"></div>' : '') +
      (opts.desc ? '<div class="d"></div>' : '') +
      (opts.actionText ? '<div class="act"><button type="button">' + opts.actionText + '</button></div>' : '') +
      '</div>';
    if (opts.title) el.querySelector('.t').textContent = opts.title;
    if (opts.desc) el.querySelector('.d').textContent = opts.desc;
    if (opts.actionText && typeof opts.onAction === 'function') {
      el.querySelector('.act button').addEventListener('click', opts.onAction);
    }
    return el;
  }
  ASTUI.empty = empty;

  /* ---------------- 启动 ---------------- */
  function boot() {
    syncVersionLabels();
    initInstall();
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  global.ASTUI = ASTUI;
})(window);