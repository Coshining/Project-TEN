# 小游戏分享传参（2026-12-17）

- **微信好友/群：已确认。** [wx.shareAppMessage](https://developers.weixin.qq.com/minigame/dev/api/share/wx.shareAppMessage.html) 可传 `query: "level=7&seed=42"`。进入后从 `wx.getLaunchOptionsSync()` 或 `wx.onShow` 回调的 `query` 读取，由游戏加载对应关卡。
- **微信朋友圈：可带参，不保证一键直达。** [wx.onShareTimeline](https://developers.weixin.qq.com/minigame/dev/api/share/wx.onShareTimeline.html) 监听用户点击右上角菜单，返回 `query`，读取方式同上。文档正文标注 Beta、暂仅 Android，页首另列鸿蒙支持；未确认 iOS 或能否跳过预览。
- **抖音小游戏：待核实。** [抖音开放平台分享页](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/api/share/tt-share-app-message) 未返回可读参数表，无法确认 `tt.shareAppMessage` 的传参范围或微信朋友圈直达。建议真机验证冷启动与后台唤回，参数缺失时允许手输挑战码。
