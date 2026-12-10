/* 双通道兼容清单：APK 显示安装包，浏览器只显示网页入口（旧客户端也适用） */
(function () {
  var ua = (typeof navigator !== 'undefined' && navigator.userAgent) || '';
  var isApp = /AStockApp\//i.test(ua) || (typeof window !== 'undefined' && window.ASTOCK_APP === true);
  var base = 'https://moseslee-commits.github.io/astock-pwa/';
  window.ASTOCK_RELEASE = {
    "version": "4.9.0",
    "code": 490,
    "apk": isApp ? base + "astock_v4.9.0.apk" : "",
    "page": isApp ? base + "astock_v4.9.0.apk" : base + "mobile.html",
    "notes": "4.9.0：新增大盘档位与目标仓位（0/30/50/70/100 五档）、按交易成本折算的净评分、受约束的组合生成；修复托管页面 /api 探测 404；新增梁文锋与幻方量化策略研究页。",
    "date": "2026-12-10",
    "channel": "apk"
  };
})();
