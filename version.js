/* 双通道兼容清单：APK 显示安装包，浏览器只显示网页入口（旧客户端也适用）
   注：4.9.3 为网页/桌面版更新，安卓包仍是 4.9.1，故 App 通道版本号保持 4.9.1，避免反复提示下载同一个包。 */
(function () {
  var ua = (typeof navigator !== 'undefined' && navigator.userAgent) || '';
  var isApp = /AStockApp\//i.test(ua) || (typeof window !== 'undefined' && window.ASTOCK_APP === true);
  var base = 'https://moseslee-commits.github.io/astock-pwa/';
  window.ASTOCK_RELEASE = {
    "version": "4.9.1",
    "code": 491,
    "apk": isApp ? base + "astock_v4.9.1.apk" : "",
    "page": isApp ? base + "astock_v4.9.1.apk" : base + "mobile.html",
    "notes": "4.9.1：把衡极论 v5 全市场检验的适用域落进产品——结果与组合新增市值分层（大盘/中盘/小盘/微盘），筛选默认剔除微盘(<80亿)，组合生成强制非 ST 且总市值≥80亿并显示剔除数量；新增研究页《衡极论 v5 全市场检验》。",
    "date": "2026-12-14",
    "channel": "apk"
  };
})();