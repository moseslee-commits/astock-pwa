/* 双通道兼容清单：APK 显示安装包，浏览器只显示网页入口（旧客户端也适用） */
(function () {
  var ua = (typeof navigator !== 'undefined' && navigator.userAgent) || '';
  var isApp = /AStockApp\//i.test(ua) || (typeof window !== 'undefined' && window.ASTOCK_APP === true);
  var base = 'https://moseslee-commits.github.io/astock-pwa/';
  window.ASTOCK_RELEASE = {
    "version": "4.8.3",
    "code": 483,
    "apk": isApp ? base + "astock_v4.8.3.apk" : "",
    "page": isApp ? base + "astock_v4.8.3.apk" : base + "mobile.html",
    "notes": "4.8.3：修复手机端选股页整页取数失败（公共数据层加载时序）；四页底部导航统一为六项并补复盘入口；选股结果改为分批加载；更新日志改为站内可读页面。",
    "date": "2026-12-09",
    "channel": "apk"
  };
})();
