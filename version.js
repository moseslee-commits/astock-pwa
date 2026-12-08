/* 双通道兼容清单：APK 显示安装包，浏览器只显示网页入口（旧客户端也适用） */
(function () {
  var ua = (typeof navigator !== 'undefined' && navigator.userAgent) || '';
  var isApp = /AStockApp\//i.test(ua) || (typeof window !== 'undefined' && window.ASTOCK_APP === true);
  var base = 'https://moseslee-commits.github.io/astock-pwa/';
  window.ASTOCK_RELEASE = {
    "version": "4.8.2",
    "code": 482,
    "apk": isApp ? base + "astock_v4.8.2.apk" : "",
    "page": isApp ? base + "astock_v4.8.2.apk" : base + "mobile.html",
    "notes": "4.8.2：行情与资金全面改接腾讯（东财接口已不可用）；资金面改用外盘/内盘主动买盘占比，板块资金改为池内成分股聚合。",
    "date": "2026-12-08",
    "channel": "apk"
  };
})();