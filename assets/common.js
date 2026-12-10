/* AST 公共层 - 单一实现，构建时内联进各页面（保持单文件打开即用） */
(function (global) {
  'use strict';

  var PAGES = ['dashboard.html', 'stock-picker.html', 'portfolio.html',
    'price-alert.html', 'history.html', 'mobile.html', 'quote.html', 'ai-picker.html',
    'strategy-comparison.html', 'parameter-sensitivity.html', 'app.html'];

  function NetworkError(message) {
    this.name = 'NetworkError';
    this.message = message;
  }
  NetworkError.prototype = Object.create(Error.prototype);

  function toastContainer() {
    var el = document.getElementById('toastContainer');
    if (el) return el;
    el = document.createElement('div');
    el.id = 'toastContainer';
    el.style.cssText = 'position:fixed;right:16px;bottom:calc(96px + env(safe-area-inset-bottom,0px));z-index:99999;display:flex;flex-direction:column;gap:8px;pointer-events:none';
    document.body.appendChild(el);
    return el;
  }

  function showToast(msg, type) {
    var container = toastContainer();
    var toast = document.createElement('div');
    toast.className = 'toast ' + (type || 'success');
    toast.textContent = String(msg);
    toast.style.cssText = 'background:#182231;color:#e6edf6;border:1px solid #2b3a4d;border-radius:6px;padding:9px 14px;font-size:13px;max-width:82vw;box-shadow:none';
    container.appendChild(toast);
    setTimeout(function () { if (toast.parentNode) toast.parentNode.removeChild(toast); }, 3000);
  }

  var wrapBusy = false;
  function wrapTables() {
    if (wrapBusy || window.innerWidth > 768) return;
    wrapBusy = true;
    try {
      var tables = document.querySelectorAll('table');
      for (var i = 0; i < tables.length; i++) {
        var t = tables[i];
        if (!t.parentNode || t.parentNode.classList.contains('m-table-scroll')) continue;
        var w = document.createElement('div');
        w.className = 'm-table-scroll';
        w.style.cssText = 'overflow-x:auto;-webkit-overflow-scrolling:touch';
        t.parentNode.insertBefore(w, t);
        w.appendChild(t);
      }
    } finally {
      wrapBusy = false;
    }
  }

  function get(key, fallback) {
    try {
      var raw = global.localStorage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  }

  function set(key, value) {
    try {
      global.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      return false;
    }
  }

  function fetchJSON(url, options) {
    options = options || {};
    var timeout = options.timeout || 8000;
    var retries = options.retries === undefined ? 1 : options.retries;
    var attempt = 0;
    function once() {
      var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, timeout) : null;
      var init = Object.assign({}, options.init || {});
      if (ctrl) init.signal = ctrl.signal;
      return global.fetch(url, init).then(function (resp) {
        if (timer) clearTimeout(timer);
        if (!resp.ok) throw new NetworkError(url + ' HTTP ' + resp.status);
        return resp.json();
      }).catch(function (err) {
        if (timer) clearTimeout(timer);
        if (attempt++ < retries) return once();
        throw new NetworkError(url + ' ' + (err && err.message ? err.message : '请求失败'));
      });
    }
    return once();
  }

  function reportFailure(area, err, fallbackText) {
    var msg = (area || '数据') + '不可用：' + (err && err.message ? err.message : String(err));
    showToast(msg, 'error');
    if (fallbackText) showToast(fallbackText, 'info');
    return null;
  }

  function calcTechScore(count) {
    return Math.min(100, 30 + Math.max(0, Number(count) || 0) * 10);
  }

  function formatPct(value) {
    var n = Number(value);
    if (!isFinite(n)) return '--';
    return (n > 0 ? '+' : '') + n.toFixed(2) + '%';
  }

  function compareVersions(a, b) {
    function parts(v) {
      return String(v == null ? '' : v).replace(/^v/i, '').split(/[.\-]/)
        .map(function (x) { var n = parseInt(x, 10); return isFinite(n) ? n : 0; });
    }
    var pa = parts(a), pb = parts(b);
    var len = Math.max(pa.length, pb.length);
    for (var i = 0; i < len; i++) {
      var x = pa[i] || 0, y = pb[i] || 0;
      if (x > y) return 1;
      if (x < y) return -1;
    }
    return 0;
  }

  // Web 与 APK 是两个独立发布通道：Web 只读 version-web.js（不含 APK 下载地址），
  // APK 读 version.js（含安装包）。UA 里的 AStockApp/ 保证从任意 APK 页面打开都能识别。
  function isAndroidApp() {
    if (global.ASTOCK_APP === true) return true;
    var ua = (typeof navigator !== 'undefined' && navigator.userAgent) || '';
    return /AStockApp\//i.test(ua);
  }

  function updateURL(channel) {
    var mode = channel || (isAndroidApp() ? 'apk' : 'web');
    var base = 'https://moseslee-commits.github.io/astock-pwa/';
    return base + (mode === 'apk' ? 'version.js' : 'version-web.js');
  }

  function channelRelease(release, channel) {
    if (!release) return release;
    var mode = channel || (isAndroidApp() ? 'apk' : 'web');
    var out = {
      version: release.version, code: release.code,
      page: release.page, notes: release.notes, date: release.date,
      channel: mode === 'apk' ? 'apk' : 'web'
    };
    if (mode === 'apk') out.apk = release.apk;
    return out;
  }

  function versionText(value) {
    var m = /^\s*v?(\d+(?:\.\d+){1,3})\s*$/i.exec(String(value == null ? '' : value));
    return m ? m[1] : '';
  }

  // 本地版本只允许合法版本串：APP_VERSION > data-app-version > 版本角标。
  // 角标若是数量（如 81）不会被误当作版本，避免“同版本误弹更新”。
  function resolveLocalVersion(options) {
    options = options || {};
    var candidates = [options.localVersion, global.APP_VERSION];
    var nodes = document.querySelectorAll ? document.querySelectorAll('[data-app-version]') : [];
    for (var i = 0; i < nodes.length; i++) {
      candidates.push(nodes[i] && nodes[i].textContent);
    }
    var badge = document.querySelector ? document.querySelector('.header-badge') : null;
    if (badge) candidates.push(badge.textContent);
    for (var j = 0; j < candidates.length; j++) {
      var value = versionText(candidates[j]);
      if (value) return value;
    }
    return '';
  }

  function checkUpdate(options) {
    options = options || {};
    var local = resolveLocalVersion(options);
    var channel = options.channel || (isAndroidApp() ? 'apk' : 'web');
    var url = options.url || updateURL(channel);
    var script = document.createElement('script');
    var settled = false;
    var timer = setTimeout(function () { finish(new Error('版本检查超时')); }, options.timeout || 6000);

    function finish(err) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (script.parentNode) script.parentNode.removeChild(script);
      var release = channel === 'apk' ? global.ASTOCK_RELEASE : global.ASTOCK_WEB_RELEASE;
      if (err) {
        if (options.onError) options.onError(err);
        return;
      }
      release = channelRelease(release, channel);
      if (!release || !release.version) {
        if (options.onError) options.onError(new Error('版本清单无效'));
        return;
      }
      if (options.onRelease) options.onRelease(release);
      // 本地版本未知时不弹窗，避免把任意文案误判为旧版本。
      if (!local) {
        if (options.onCurrent) options.onCurrent(release, '');
        return;
      }
      if (compareVersions(release.version, local) > 0) {
        if (options.onUpdate) options.onUpdate(release, local);
      } else if (options.onCurrent) {
        options.onCurrent(release, local);
      }
    }

    global.ASTOCK_RELEASE = undefined;
    global.ASTOCK_WEB_RELEASE = undefined;
    script.src = url + (url.indexOf('?') >= 0 ? '&' : '?') + 't=' + Date.now();
    script.onload = function () { finish(); };
    script.onerror = function () { finish(new Error('版本清单加载失败')); };
    (document.head || document.body).appendChild(script);
  }

  function showUpdateBanner(release, options) {
    options = options || {};
    var channel = options.channel || release.channel || (isAndroidApp() ? 'apk' : 'web');
    var apk = channel === 'apk' ? release.apk : '';
    var id = 'ast-update-banner';
    var old = document.getElementById(id);
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var box = document.createElement('div');
    box.id = id;
    box.setAttribute('role', 'status');
    box.style.cssText = 'position:fixed;left:12px;right:12px;top:calc(8px + env(safe-area-inset-top,0px));z-index:100000;background:#1b2740;color:#e6edf6;border:1px solid #3b82f6;border-radius:10px;padding:10px 12px;display:flex;align-items:center;gap:10px;box-shadow:0 6px 20px rgba(0,0,0,.35);font-size:13px';
    var text = document.createElement('div');
    text.style.cssText = 'flex:1;line-height:1.5';
    text.textContent = '发现新版本 v' + release.version + (release.notes ? '：' + release.notes : '');
    var btn = document.createElement('a');
    btn.textContent = apk ? '下载更新' : '打开新版网页';
    btn.href = apk || release.page || updateURL(channel);
    btn.setAttribute('data-update-channel', channel);
    btn.style.cssText = 'flex:none;background:#3b82f6;color:#fff;border-radius:6px;padding:6px 12px;text-decoration:none;white-space:nowrap';
    var close = document.createElement('button');
    close.type = 'button';
    close.textContent = '×';
    close.setAttribute('aria-label', '关闭更新提示');
    close.style.cssText = 'flex:none;background:transparent;color:#94a3b8;border:0;font-size:18px;line-height:1;cursor:pointer';
    close.onclick = function () { if (box.parentNode) box.parentNode.removeChild(box); };
    box.appendChild(text);
    box.appendChild(btn);
    box.appendChild(close);
    (document.body || document.documentElement).appendChild(box);
    if (options.onShow) options.onShow(box);
    return box;
  }

  // 防骚扰记忆：Web 与 APK 分开记录，避免一个通道的“稍后”影响另一个通道。
  function skipKey(channel) {
    return 'astock_update_skipped_' + (channel === 'apk' ? 'apk' : 'web');
  }
  function skippedVersion(channel) {
    try { return global.localStorage && global.localStorage.getItem(skipKey(channel)) || ''; }
    catch (e) { return ''; }
  }
  function rememberSkip(version, channel) {
    try { if (global.localStorage) global.localStorage.setItem(skipKey(channel), version); }
    catch (e) { /* 隐私模式/沙箱下忽略 */ }
  }
  function clearSkip(channel) {
    try { if (global.localStorage) global.localStorage.removeItem(skipKey(channel)); }
    catch (e) { /* 忽略 */ }
  }

  // 启动时模态更新弹窗：显示版本号、更新说明、下载按钮。
  function showUpdateDialog(release, options) {
    options = options || {};
    var channel = options.channel || release.channel || (isAndroidApp() ? 'apk' : 'web');
    var apk = channel === 'apk' ? release.apk : '';
    var target = apk || release.page || updateURL(channel);
    var id = 'ast-update-dialog';
    var old = document.getElementById(id);
    if (old && old.parentNode) old.parentNode.removeChild(old);

    var mask = document.createElement('div');
    mask.id = id;
    mask.setAttribute('role', 'dialog');
    mask.setAttribute('aria-modal', 'true');
    mask.setAttribute('data-update-channel', channel);
    mask.style.cssText = 'position:fixed;inset:0;z-index:200000;background:rgba(0,0,0,.62);display:flex;align-items:center;justify-content:center;padding:24px';

    var card = document.createElement('div');
    card.style.cssText = 'width:100%;max-width:360px;background:#1a1f2e;color:#e0e6ed;border:1px solid #2a3142;border-radius:16px;padding:22px 20px 18px;box-shadow:0 12px 40px rgba(0,0,0,.5)';

    var title = document.createElement('div');
    title.style.cssText = 'font-size:17px;font-weight:700;margin-bottom:6px';
    title.textContent = '发现新版本 v' + release.version;

    var sub = document.createElement('div');
    sub.style.cssText = 'font-size:12px;color:#8b95a7;margin-bottom:12px';
    sub.textContent = '当前版本 v' + (options.localVersion || currentVersion()) +
      (channel === 'web' ? ' · 本次仅更新网页版' : ' · 安卓安装包更新');

    var notes = document.createElement('div');
    notes.style.cssText = 'font-size:13px;line-height:1.65;color:#c3cbd8;background:rgba(99,102,241,.1);border-radius:10px;padding:10px 12px;margin-bottom:18px;white-space:pre-wrap';
    notes.textContent = release.notes || '优化了稳定性与体验，建议更新。';

    var actions = document.createElement('div');
    actions.style.cssText = 'display:flex;gap:10px';

    var later = document.createElement('button');
    later.type = 'button';
    later.textContent = '稍后再说';
    later.style.cssText = 'flex:1;background:transparent;color:#8b95a7;border:1px solid #2a3142;border-radius:9px;padding:11px;font-size:14px;cursor:pointer';
    later.onclick = function () {
      rememberSkip(release.version, channel);
      if (mask.parentNode) mask.parentNode.removeChild(mask);
      if (options.onLater) options.onLater();
    };

    var download = document.createElement('a');
    download.textContent = apk ? '立即下载 APK' : '打开最新版网页';
    download.href = target;
    download.setAttribute('data-update-channel', channel);
    if (apk) download.setAttribute('download', '');
    download.style.cssText = 'flex:1;text-align:center;background:#6366f1;color:#fff;border-radius:9px;padding:11px;font-size:14px;text-decoration:none;font-weight:600';
    download.onclick = function () {
      clearSkip(channel);
      if (options.onDownload) options.onDownload();
    };

    actions.appendChild(later);
    actions.appendChild(download);
    card.appendChild(title);
    card.appendChild(sub);
    card.appendChild(notes);
    card.appendChild(actions);
    mask.appendChild(card);
    mask.onclick = function (e) { if (e.target === mask) later.onclick(); };
    (document.body || document.documentElement).appendChild(mask);
    if (options.onShow) options.onShow(mask);
    return mask;
  }

  // 两个通道各自检查：Web 打开新版网页，APK 下载安装包；尊重各自通道的“稍后”记忆。
  function maybeCheckUpdate(options) {
    options = options || {};
    var channel = options.channel || (isAndroidApp() ? 'apk' : 'web');
    checkUpdate({
      channel: channel,
      localVersion: options.localVersion || global.APP_VERSION,
      timeout: options.timeout || 8000,
      onRelease: options.onRelease,
      onUpdate: function (release, local) {
        if (skippedVersion(channel) === release.version) return;
        showUpdateDialog(release, {
          channel: channel,
          localVersion: local,
          onDownload: options.onDownload,
          onLater: options.onLater
        });
      },
      onError: options.onError || function () {}
    });
  }

  // 手动检查：忽略“稍后”记忆，无新版本时给出明确反馈。
  function checkUpdateNow(options) {
    options = options || {};
    var channel = options.channel || (isAndroidApp() ? 'apk' : 'web');
    clearSkip(channel);
    maybeCheckUpdate({
      channel: channel,
      localVersion: global.APP_VERSION,
      onError: function () {
        if (global.showToast) showToast('检查失败，请确认网络后重试', 'error');
      },
      onRelease: function (release) {
        if (compareVersions(release.version, currentVersion()) <= 0 &&
            global.showToast) showToast('已是最新版本 v' + release.version, 'success');
      }
    });
  }

  function registerServiceWorker(options) {
    options = options || {};
    if (typeof navigator === 'undefined' || !navigator.serviceWorker ||
        /^file:/i.test(location.protocol)) return Promise.resolve(null);
    var notified = false;
    var hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (notified || !hadController) return;
      notified = true;
      if (options.onUpdate) options.onUpdate();
    });
    return navigator.serviceWorker.register(options.script || './service-worker.js',
      options.scope ? { scope: options.scope } : undefined).catch(function () { return null; });
  }

  function currentVersion() {
    // 本地版本优先：APK 由 gen_assets 注入，PWA 由构建脚本注入。
    // 线上清单只作兜底，避免把“当前版本”错显示成可升级的最新版。
    return resolveLocalVersion() ||
      (global.ASTOCK_RELEASE && global.ASTOCK_RELEASE.version) ||
      (global.ASTOCK_WEB_RELEASE && global.ASTOCK_WEB_RELEASE.version) || '';
  }

  // 单一真相源：把所有 [data-app-version] 元素填充为当前版本，
  // 避免页面内硬编码版本与 VERSION 不一致（旧版本残留在“关于”弹层）。
  function syncVersionLabels() {
    var v = currentVersion();
    if (!v) return;
    var nodes = document.querySelectorAll('[data-app-version]');
    for (var i = 0; i < nodes.length; i++) nodes[i].textContent = 'v' + v;
  }

  // 页面内按运行通道显示对应入口：Web 隐藏 APK 下载，APK 隐藏网页更新说明。
  function syncChannelUI() {
    var mode = isAndroidApp() ? 'apk' : 'web';
    var nodes = document.querySelectorAll('[data-channel]');
    for (var i = 0; i < nodes.length; i++) {
      var node = nodes[i];
      var channel = node.getAttribute && node.getAttribute('data-channel');
      if (!channel) continue;
      node.style.display = channel === mode ? '' : 'none';
    }
  }

  function initUpdateChecks() {
    syncVersionLabels();
    syncChannelUI();
    // Web / APK 各自读取独立版本清单，只提示对应平台的更新。
    maybeCheckUpdate({
      localVersion: global.APP_VERSION,
      onError: function () { /* 离线时静默降级，不影响离线使用 */ }
    });
    registerServiceWorker({
      onUpdate: function () {
        // 版本弹窗已负责提示下载；这里只提示网页版缓存已更新，避免重复 confirm。
        showToast('网页版本已更新，刷新后生效', 'info');
      }
    });
  }

  var memoStore = {};
  function memo(key, ttl, loader) {
    var hit = memoStore[key];
    var now = Date.now();
    if (hit && now - hit.time < ttl) return Promise.resolve(hit.value);
    return Promise.resolve().then(loader).then(function (value) {
      memoStore[key] = { time: Date.now(), value: value };
      return value;
    });
  }

  function clearMemo() { memoStore = {}; }

  function batchRun(items, worker, options) {
    options = options || {};
    var size = options.size || 5;
    var delay = options.delay || 0;
    var results = [];
    var index = 0;
    function next() {
      if (index >= items.length) return Promise.resolve(results);
      var batch = items.slice(index, index + size);
      index += size;
      return Promise.all(batch.map(function (item, i) {
        return Promise.resolve().then(function () { return worker(item, i); })
          .catch(function (e) { return { error: e && e.message ? e.message : String(e) }; });
      })).then(function (values) {
        results = results.concat(values);
        if (options.onProgress) options.onProgress(results.length, items.length);
        if (delay && index < items.length) {
          return new Promise(function (resolve) { setTimeout(resolve, delay); });
        }
      }).then(next);
    }
    return next();
  }

  /* ---------- 全市场行情：本地 API 优先，GitHub Pages 用跨域脚本兜底 ---------- */
  var jsonpSeq = 0;
  function loadScript(url, charset, key, timeout) {
    return new Promise(function (resolve, reject) {
      var script = document.createElement('script');
      var settled = false;
      var timer = setTimeout(function () { finish(new Error('script timeout')); }, timeout || 8000);
      function finish(err) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (script.parentNode) script.parentNode.removeChild(script);
        if (err) { reject(err); return; }
        // 不在这里清理变量：同一个脚本可能定义多个 v_xxx，由调用方读取后统一删除。
        var value = key ? global[key] : undefined;
        resolve(value);
      }
      script.src = url;
      if (charset) script.charset = charset;
      script.onload = function () { finish(); };
      script.onerror = function () { finish(new Error('script load failed')); };
      (document.head || document.body).appendChild(script);
    });
  }

  function normalizeSymbol(raw) {
    var value = String(raw == null ? '' : raw).trim().toUpperCase();
    if (!value) return null;
    if (value.indexOf('HS_') === 0) {
      var c = value.slice(3);
      value = (/^[695]/.test(c) ? '1.' : '0.') + c;
    }
    var m;
    if ((m = /^(\d{1,3})\.([A-Z0-9]{1,10})$/.exec(value))) {
      var no = m[1], code = m[2];
      if (no === '1' || no === '0') {
        return { symbol: (no === '1' ? 'sh' : 'sz') + code, code: code,
                 secid: no + '.' + code, market: 'CN', tencent: (no === '1' ? 'sh' : 'sz') + code };
      }
      if (no === '116') {
        return { symbol: 'hk' + code, code: code, secid: no + '.' + code,
                 market: 'HK', tencent: 'hk' + code };
      }
      if (no === '105' || no === '106' || no === '107' || no === '100') {
        // 腾讯美股代码：SPX→INX、DJIA→DJI（usDJIA 是一支 ETF，不是道指）
        var usTencent = { SPX: 'INX', INX: 'INX', DJIA: 'DJI', DJI: 'DJI',
                          NDX: 'NDX', IXIC: 'IXIC', VIX: 'VIX' }[code] || code;
        return { symbol: 'us' + code, code: code, secid: no + '.' + code,
                 market: 'US', tencent: 'us' + usTencent };
      }
      return null;
    }
    if ((m = /^(SH|SZ|BJ|HK|US)([A-Z0-9]{1,10})$/.exec(value))) {
      var p = m[1], v = m[2];
      if (p === 'SH' || p === 'SZ' || p === 'BJ') {
        var mk = /^[695]/.test(v) ? '1' : '0';
        return { symbol: p.toLowerCase() + v, code: v, secid: mk + '.' + v,
                 market: 'CN', tencent: p.toLowerCase() + v };
      }
      if (p === 'HK') {
        return { symbol: 'hk' + v, code: v, secid: '116.' + v, market: 'HK', tencent: 'hk' + v };
      }
      return { symbol: 'us' + v, code: v, secid: '105.' + v, market: 'US', tencent: 'us' + v };
    }
    if (/^\d{6}$/.test(value)) {
      var m6 = /^[695]/.test(value) ? '1' : '0';
      return { symbol: (m6 === '1' ? 'sh' : 'sz') + value, code: value,
               secid: m6 + '.' + value, market: 'CN', tencent: (m6 === '1' ? 'sh' : 'sz') + value };
    }
    if (/^\d{5}$/.test(value)) {
      return { symbol: 'hk' + value, code: value, secid: '116.' + value,
               market: 'HK', tencent: 'hk' + value };
    }
    if (/^[A-Z][A-Z0-9.\-]{0,9}$/.test(value)) {
      var idx = { NDX: '100.NDX', IXIC: '100.IXIC', DJI: '100.DJIA', DJIA: '100.DJIA',
                  SPX: '100.SPX', INX: '100.SPX', VIX: '100.VIX' }[value] || ('105.' + value);
      return { symbol: 'us' + value, code: value, secid: idx, market: 'US', tencent: 'us' + value };
    }
    return null;
  }

  function apiBase() {
    return location.protocol === 'file:' ? '' : '';
  }

  function localApiAvailable() {
    return memo('ast_api_probe', 60000, function () {
      // 仅本地/局域网页可能挂 Python 服务；file: 与托管站点一律直连数据源，避免 /api 404
      var host = String(location.hostname || '');
      var served = /^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])$/.test(host) ||
                   /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host);
      if (!served) return Promise.resolve(false);
      return fetchJSON(apiBase() + '/api/health', { timeout: 1500, retries: 0 })
        .then(function (d) { return !!(d && d.status === 'ok'); })
        .catch(function () { return false; });
    });
  }

  function num(value) {
    var n = parseFloat(value);
    return isFinite(n) ? n : 0;
  }

  function parseTencentQuote(raw, target) {
    var f = String(raw || '').split('~');
    if (f.length < 35) return null;
    var amount = num(f[37]);
    if (target.market === 'CN') amount *= 10000;
    var price = num(f[3]);
    if (!price) return null;
    // 外盘/内盘（主动买/主动卖成交量）——东财主力资金口径停用后的资金方向替代指标
    var outer = num(f[7]), inner = num(f[8]);
    return {
      symbol: target.symbol, code: target.code, name: f[1] || '', secid: target.secid,
      market: target.market, price: price, prev_close: num(f[4]), open: num(f[5]),
      volume: num(f[36]), amount: amount, change: num(f[31]), change_pct: num(f[32]),
      high: num(f[33]), low: num(f[34]), turnover: num(f[38]), pe: num(f[39]), pb: num(f[46]),
      amplitude: num(f[43]), vol_ratio: num(f[49]), float_mv: num(f[44]) * 1e8,
      total_mv: num(f[45]) * 1e8, time: f[30] || '', timestamp: 0,
      outer: outer, inner: inner,
      active_buy: (outer + inner) > 0 ? outer / (outer + inner) : null,
      source: 'tencent', stale: false
    };
  }

  // 腾讯快照的 GBK 解码与文本解析（qt.gtimg.cn 返回 ACAO:*，可直接 fetch，不必再注入 script）
  function decodeGbk(buffer) {
    try { return new TextDecoder('gbk').decode(buffer); }
    catch (e) { return new TextDecoder('utf-8').decode(buffer); }
  }

  function parseTencentText(txt) {
    var out = {};
    String(txt || '').split(';').forEach(function (chunk) {
      var m = /v_([A-Za-z0-9_]+)="([^"]*)"/.exec(chunk);
      if (m) out[m[1]] = m[2];
    });
    return out;
  }

  function fetchQuotesFetch(targets) {
    var batches = [];
    for (var i = 0; i < targets.length; i += 60) batches.push(targets.slice(i, i + 60));
    return Promise.all(batches.map(function (batch) {
      var url = 'https://qt.gtimg.cn/q=' + batch.map(function (t) { return t.tencent; }).join(',');
      return global.fetch(url, { cache: 'no-store', credentials: 'omit' })
        .then(function (resp) {
          if (!resp.ok) throw new NetworkError('quote http ' + resp.status);
          return resp.arrayBuffer();
        })
        .then(function (buf) {
          var map = parseTencentText(decodeGbk(buf));
          var rows = [];
          batch.forEach(function (t) {
            var q = map[t.tencent] ? parseTencentQuote(map[t.tencent], t) : null;
            if (q) rows.push(q);
          });
          return rows;
        })
        .catch(function () { return []; });
    })).then(function (lists) {
      var out = [];
      lists.forEach(function (rows) { out = out.concat(rows); });
      return out;
    });
  }

  function fetchQuotes(symbols, options) {
    options = options || {};
    var list = (Array.isArray(symbols) ? symbols : [symbols]).map(normalizeSymbol).filter(Boolean);
    if (!list.length) return Promise.resolve([]);
    return localApiAvailable().then(function (available) {
      if (available && !options.skipApi) {
        return fetchJSON(apiBase() + '/api/quote?symbols=' +
          encodeURIComponent(list.map(function (t) { return t.symbol; }).join(',')),
          { timeout: 5000, retries: 0 }).then(function (d) {
            if (d && Array.isArray(d.quotes) && d.quotes.length) return d.quotes;
            throw new Error('empty quotes');
          }).catch(function () { return fetchQuotesFetch(list); });
      }
      return fetchQuotesFetch(list);
    }).then(function (rows) {
      // 直连失败（旧 WebView 不支持 gbk 解码等）再退回 script 注入
      if (rows && rows.length) return rows;
      return fetchQuotesScript(list);
    });
  }

  function fetchQuotesScript(targets) {
    var out = [];
    var batches = [];
    for (var i = 0; i < targets.length; i += 60) batches.push(targets.slice(i, i + 60));
    return batches.reduce(function (chain, batch) {
      return chain.then(function (acc) {
        var keys = batch.map(function (t) { return 'v_' + t.tencent; });
        var url = 'https://qt.gtimg.cn/q=' + batch.map(function (t) { return t.tencent; }).join(',');
        return loadScript(url, 'GBK', keys[0], 8000).then(function () {
          batch.forEach(function (t, i) {
            var raw = global[keys[i]];
            var q = raw ? parseTencentQuote(raw, t) : null;
            if (q) acc.push(q);
            try { delete global[keys[i]]; } catch (e) { global[keys[i]] = undefined; }
          });
          return acc;
        }).catch(function () { return acc; });
      });
    }, Promise.resolve(out));
  }

  function searchSymbols(keyword, limit) {
    var q = String(keyword || '').trim();
    if (!q) return Promise.resolve([]);
    limit = limit || 8;
    return localApiAvailable().then(function (available) {
      if (available) {
        return fetchJSON(apiBase() + '/api/search?q=' + encodeURIComponent(q) +
          '&limit=' + limit, { timeout: 4000, retries: 0 })
          .then(function (d) { return (d && d.results) || []; })
          .catch(function () { return searchSymbolsScript(q, limit); });
      }
      return searchSymbolsScript(q, limit);
    });
  }

  function searchSymbolsScript(keyword, limit) {
    return loadScript('https://smartbox.gtimg.cn/s3/?q=' + encodeURIComponent(keyword) +
      '&t=all', 'GBK', 'v_hint', 6000).then(function (hint) {
        var results = [];
        String(hint || '').split('^').forEach(function (part) {
          var f = part.split('~');
          if (f.length < 3) return;
          var p = f[0], code = f[1], name = f[2];
          var symbol = '';
          if (p === 'sh' || p === 'sz') symbol = p + code;
          else if (p === 'hk') symbol = 'hk' + code;
          else if (p === 'us') symbol = 'us' + code.split('.')[0];
          if (!symbol) return;
          var t = normalizeSymbol(symbol);
          results.push({ symbol: symbol, code: code, name: name,
                         market: t ? t.market : 'US', secid: t ? t.secid : '' });
        });
        return results.slice(0, limit);
      }).catch(function () { return []; });
  }

  function getKline(symbol, days, options) {
    options = options || {};
    var t = normalizeSymbol(symbol);
    if (!t) return Promise.resolve([]);
    days = days || 80;
    return localApiAvailable().then(function (available) {
      if (available && !options.skipApi) {
        return fetchJSON(apiBase() + '/api/kline?secid=' + encodeURIComponent(t.secid) +
          '&days=' + days, { timeout: 6000, retries: 0 })
          .then(function (d) { return (d && d.klines) || []; })
          .catch(function () { return getKlineJsonp(t, days); });
      }
      return getKlineJsonp(t, days);
    });
  }

  function getKlineJsonp(target, days) {
    days = days || 80;
    // 东财 push2his 已停用，改腾讯 fqkline（ACAO:*，跨域可读）；两家的日K字段顺序一致：日期,开,收,高,低,量
    // 2026-12 起 web.ifzq.gtimg.cn 的 fqkline/get 返回 501，host 换成 ifzq.gtimg.cn（同路径同参数）
    var api = target.market === 'US' ? 'usfqkline' : (target.market === 'HK' ? 'hkfqkline' : 'fqkline');
    var HOSTS = ['https://ifzq.gtimg.cn', 'https://web.ifzq.gtimg.cn'];
    function attempt(i) {
      if (i >= HOSTS.length) return Promise.resolve([]);
      var url = HOSTS[i] + '/appstock/app/' + api + '/get?param=' +
        target.tencent + ',day,,,' + days + ',qfq';
      return global.fetch(url, { cache: 'no-store' }).then(function (resp) {
        if (!resp.ok) throw new NetworkError('kline http ' + resp.status);
        return resp.json();
      }).then(function (d) {
        var node = d && d.data ? d.data[target.tencent] : null;
        var rows = (node && (node.qfqday || node.day)) || [];
        if (!rows.length && i + 1 < HOSTS.length) return attempt(i + 1);
        return rows.map(function (k) {
          var p = Array.isArray(k) ? k.slice() : String(k).split(',');
          while (p.length < 7) p.push(0);
          return p.slice(0, 7).join(',');
        });
      }).catch(function () { return attempt(i + 1); });
    }
    return attempt(0);
  }

  global.AST = {
    pages: PAGES,
    normalizeSymbol: normalizeSymbol,
    fetchQuotes: fetchQuotes,
    searchSymbols: searchSymbols,
    getKline: getKline,
    NetworkError: NetworkError,
    showToast: showToast,
    wrapTables: wrapTables,
    storage: { get: get, set: set },
    fetchJSON: fetchJSON,
    reportFailure: reportFailure,
    calcTechScore: calcTechScore,
    formatPct: formatPct,
    memo: memo,
    clearMemo: clearMemo,
    batchRun: batchRun,
    localApiAvailable: localApiAvailable,
    compareVersions: compareVersions,
    resolveLocalVersion: resolveLocalVersion,
    isAndroidApp: isAndroidApp,
    updateURL: updateURL,
    channelRelease: channelRelease,
    syncChannelUI: syncChannelUI,
    checkUpdate: checkUpdate,
    showUpdateBanner: showUpdateBanner,
    showUpdateDialog: showUpdateDialog,
    maybeCheckUpdate: maybeCheckUpdate,
    checkUpdateNow: checkUpdateNow,
    registerServiceWorker: registerServiceWorker,
    initUpdateChecks: initUpdateChecks,
    syncVersionLabels: syncVersionLabels,
    currentVersion: currentVersion
  };

  global.showToast = showToast;
  global.wrapTables = wrapTables;
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initUpdateChecks);
  } else {
    initUpdateChecks();
  }
})(window);
