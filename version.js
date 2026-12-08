/* 双通道兼容清单：APK 显示安装包，浏览器只显示网页入口（旧客户端也适用） */
(function () {
  var ua = (typeof navigator !== 'undefined' && navigator.userAgent) || '';
  var isApp = /AStockApp\//i.test(ua) || (typeof window !== 'undefined' && window.ASTOCK_APP === true);
  var base = 'https://moseslee-commits.github.io/astock-pwa/';
  window.ASTOCK_RELEASE = {
    "version": "4.8.1",
    "code": 481,
    "apk": isApp ? base + "astock_v4.8.1.apk" : "",
    "page": isApp ? base + "astock_v4.8.1.apk" : base + "mobile.html",
    "notes": "4.8.1：修复腾讯兜底行情字段口径（换手/量比/PE/PB）导致评分普遍偏低；板块筛选标签不再压扁互压；手机端工具条收进「更多」。",
    "date": "2026-12-08",
    "channel": "apk"
  };
})();