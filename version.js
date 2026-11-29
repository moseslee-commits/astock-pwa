/* 双通道兼容清单：APK 显示安装包，浏览器只显示网页入口（旧客户端也适用） */
(function () {
  var ua = (typeof navigator !== 'undefined' && navigator.userAgent) || '';
  var isApp = /AStockApp\//i.test(ua) || (typeof window !== 'undefined' && window.ASTOCK_APP === true);
  var base = 'https://moseslee-commits.github.io/astock-pwa/';
  window.ASTOCK_RELEASE = {
    "version": "4.7.9",
    "code": 479,
    "apk": isApp ? base + "astock_v4.7.9.apk" : "",
    "page": isApp ? base + "astock_v4.7.9.apk" : base + "mobile.html",
    "notes": "安卓版 4.7.9：Web/APK 更新通道分离；同版本不再弹出更新；版本判断改用 APP_VERSION，避免误弹。",
    "date": "2026-11-29",
    "channel": "apk"
  };
})();
