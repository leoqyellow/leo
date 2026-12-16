var ykcPath = $request.url.split("?")[0];
try {
  var ykcObj = JSON.parse($response.body);
  var ykcData = ykcObj.data;
  if (ykcPath.indexOf("/index/listAds") !== -1) {
    ykcObj.data = [];
  } else if (ykcPath.indexOf("/index/listQuickEntries") !== -1) {
    if (Array.isArray(ykcData)) {
      ykcObj.data = ykcData.filter(function (item) {
        return ["云换车", "券包商城"].indexOf(item.name) === -1;
      });
    }
  } else if (ykcPath.indexOf("/common/view/fetchPageComponent") !== -1) {
    if (Array.isArray(ykcData)) {
      ykcObj.data = ykcData.filter(function (item) {
        return !(item.type === 5 && String(item.ext || "").indexOf("activityType") !== -1);
      });
    }
  } else if (ykcPath.indexOf("/premium-service/tab-bar") !== -1) {
    if (ykcData && typeof ykcData === "object") {
      Object.keys(ykcData).forEach(function (key) {
        if (/Show$/.test(key)) ykcData[key] = false;
        if (/JumpUrl$/i.test(key)) ykcData[key] = "";
      });
    }
  } else if (ykcPath.indexOf("/user/center") !== -1) {
    if (ykcData && typeof ykcData === "object") {
      ykcData.benefitInfo = null;
      ykcData.activities = [];
      if (Array.isArray(ykcData.layouts)) {
        ykcData.layouts = ykcData.layouts.filter(function (layout) {
          return layout.name !== "互动活动";
        });
        ykcData.layouts.forEach(function (layout) {
          if (Array.isArray(layout.items)) {
            layout.items = layout.items.filter(function (item) {
              return ["车队合作", "星特互联"].indexOf(item.name) === -1;
            });
          }
        });
      }
    }
  } else {
    ykcObj.data = null;
  }
  $done({ body: JSON.stringify(ykcObj) });
} catch (e) {
  $done({});
}
