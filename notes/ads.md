# 微信小游戏广告（2026-12-17）

[小游戏《广告开通》](https://developers.weixin.qq.com/minigame/introduction/commercialization/ad/)（2026-12-16 更新，正文沿用“小程序”称谓）列出三种途径，满足任一即可。资格次日刷新，在[公众平台](https://mp.weixin.qq.com/)“功能 → 流量主”查看。

1. 累计独立访客 **UV > 100**，无刷粉行为且未曾有严重违规记录。
2. 开通内置游戏圈并产生有效活跃，同时发布 5 篇官方帖。
3. 同公司主体已有小程序开通流量主，截至昨日连续一个季度有变现，且无流量主违规记录。

[激励视频广告指南](https://developers.weixin.qq.com/minigame/dev/guide/open-ability/ad/rewarded-video-ad.html)未列额外日活门槛。每人每天观看次数有限，未公布具体次数。建议确认加载成功后再展示入口。基础库 ≥ 2.1.0 时，视频奖励仅在 `onClose` 回调中 `res.isEnded === true` 时发放，中途退出不发。基础库 ≥ 3.7.7 遇 1004 默认使用分享兜底页，可设置 `disableFallbackSharePage: true` 关闭。
