# Surge 签到脚本索引

由 ZenmoFeiShi 的 Quantumult X 签到脚本适配（原作者署名保留在各脚本内）。共 29 个模块，点链接复制到 Surge「模块 → 安装新模块」即可。

## 一次安装 29 项

复制 [每日签到合集](https://raw.githubusercontent.com/leoqyellow/leo/main/surge/checkin-all.sgmodule) 的链接，在 Surge 的「模块 → 安装新模块」中粘贴。合集使用行条件，需要 Surge iOS 5.11 或 Mac 5.7 及以上版本。请先停用重复的独立模块，原有凭据可继续使用。

**默认开启定时签到，关闭所有 Cookie 获取。** 每个应用都有「签到」和「获取凭据」两个开关，1 表示开启，0 表示关闭。旧版英文参数改名后可能回到默认值，请在更新后检查自定义开关。已保存的登录凭据不受影响。

| 特来电示例 | `特来电签到` | `特来电获取凭据` |
| --- | --- | --- |
| 日常签到，使用已保存的凭据 | 1 | 0 |
| 只获取凭据，暂停签到 | 0 | 1 |
| 签到并更新凭据 | 1 | 1 |
| 两项都关闭 | 0 | 0 |

首次使用或登录过期时，将对应应用的「获取凭据」 设为 1，确认已开启 MitM 并信任证书，再进入下表所列页面。保存成功后手动设回 0。关闭获取不会清除凭据，也不影响签到任务自身的续期。

- 所有应用的「获取凭据」均为 0 时，合集不加载 HTTP 脚本，也不追加 MitM 域名。开启任意一项时会追加整组 42 个域名，仅启用所选应用的获取规则。老娘舅和茉莉奶白共用入口，只有开启获取的品牌会保存凭据。其他模块的 MitM 设置不受影响。
- 「通知开关」控制通知，「晨光兑换目标」可填写目标商品关键词。不使用的应用可将两项都设为 0。
- 合集沿用下表时间。想调整某项时间，可在合集中关闭该项的两个开关，改用独立模块。

## 独立模块

通用说明：每个模块可编辑参数（签到时间 hour/minute、通知 notify、获取 CK 开关 capture，QQ音乐/老娘舅为固定周期无时间参数）；获取凭据后按各模块的规则提醒；手动运行不会报错；不主动频繁更新。装好后先按各模块说明进对应 App/小程序抓一次 CK（需开启 MitM 并信任证书），再手动运行一次验证。

| 默认时间 | 脚本 | 模块链接 | 抓 CK 方法 |
|---|---|---|---|
| 每天 00:01 | 老百姓大药房 签到 | [LKXDYF.sgmodule](https://raw.githubusercontent.com/leoqyellow/leo/main/surge/LKXDYF.sgmodule) | 先手动签到一次触发请求完成参数捕获 |
| 每天 00:01 | NS论坛签到 | [Nodeseek_NsCheckin.sgmodule](https://raw.githubusercontent.com/leoqyellow/leo/main/surge/Nodeseek_NsCheckin.sgmodule) | 先点击个人头像进入信息页面完成捕获 |
| 每天 00:01 | 随乐游 签到 | [SLY.sgmodule](https://raw.githubusercontent.com/leoqyellow/leo/main/surge/SLY.sgmodule) | 先手动打开随乐游触发请求完成请求头捕获 |
| 每天 00:01 | 一点万象签到 | [mixc_signin.sgmodule](https://raw.githubusercontent.com/leoqyellow/leo/main/surge/mixc_signin.sgmodule) | 先打开 App 进入签到页完成捕获 |
| 每天 01:08 | 洪泽论坛签到（多账号） | [hongze.sgmodule](https://raw.githubusercontent.com/leoqyellow/leo/main/surge/hongze.sgmodule) | 先打开 App 进入「我的」页面完成捕获（多账号逐个登录各一次） |
| 每天 07:35 | 奶茶先生签到 | [ncxs.sgmodule](https://raw.githubusercontent.com/leoqyellow/leo/main/surge/ncxs.sgmodule) | 进入奶茶先生小程序首页或签到页，之后每天签到并核对累计奖励。 |
| 每天 08:01 | CalShot 每日打卡 | [CalShot.sgmodule](https://raw.githubusercontent.com/leoqyellow/leo/main/surge/CalShot.sgmodule) | 先打开 CalShot App 触发统计/资料请求完成捕获 |
| 每天 08:05 | 中国移动签到 | [cmcc_sign.sgmodule](https://raw.githubusercontent.com/leoqyellow/leo/main/surge/cmcc_sign.sgmodule) | 打开中国移动 App「我的 → 签到有礼」进入签到页一次（冷启动 App 一次可捕获自动登录模板） |
| 每天 08:12 | 卫岗牛奶签到 | [weigang.sgmodule](https://raw.githubusercontent.com/leoqyellow/leo/main/surge/weigang.sgmodule) | 进入卫岗牛奶小程序的「我的」或签到页，之后每天签到并核对连签奖励。 |
| 每天 08:12 | 白帝订奶签到 | [baidi.sgmodule](https://raw.githubusercontent.com/leoqyellow/leo/main/surge/baidi.sgmodule) | 进入白帝订奶官方商城小程序首页或签到页，自动签到并核对 30 天奖励。 |
| 每天 08:16 | 晨光牛奶新鲜订签到 | [chenguang.sgmodule](https://raw.githubusercontent.com/leoqyellow/leo/main/surge/chenguang.sgmodule) | 进入晨光牛奶新鲜订小程序签到页，核对积分和连签奖励，估算商品兑换还需天数。不会补签或扣积分。 |
| 每天 08:18 | 拼多多打卡 | [pdddk.sgmodule](https://raw.githubusercontent.com/leoqyellow/leo/main/surge/pdddk.sgmodule) | 打开拼多多 → 百亿补贴会员页（打卡页）一次自动获取 CK（消费券点亮还需打开消费券页一次） |
| 每天 08:20 | 锅圈食汇签到与积分任务 | [GQSH.sgmodule](https://raw.githubusercontent.com/leoqyellow/leo/main/surge/GQSH.sgmodule) | 打开锅圈小程序的会员或任务中心，进入签到/任务页面一次完成凭证捕获 |
| 每天 08:23 | 活力伊利签到 | [hlyl.sgmodule](https://raw.githubusercontent.com/leoqyellow/leo/main/surge/hlyl.sgmodule) | 开启获取凭据后进入伊利之家小程序首页 |
| 每天 08:25 | PingMe 签到+视频奖励 | [pingme.sgmodule](https://raw.githubusercontent.com/leoqyellow/leo/main/surge/pingme.sgmodule) | 先打开「我的」页等待余额加载完成捕获 |
| 每天 08:25 | 特来电签到 | [teld.sgmodule](https://raw.githubusercontent.com/leoqyellow/leo/main/surge/teld.sgmodule) | 小程序「我的 → 签到」选好奖品并开始打卡，再进入签到页一次 |
| 每天 08:25、12:25、20:25 | 茉莉奶白签到 | [mlnb.sgmodule](https://raw.githubusercontent.com/leoqyellow/leo/main/surge/mlnb.sgmodule) | 打开茉莉奶白小程序获取登录凭据，每天分三次检查签到和阶梯奖励，按月更新活动。 |
| 每天 08:30 | 悦马星空签到 | [ymxk.sgmodule](https://raw.githubusercontent.com/leoqyellow/leo/main/surge/ymxk.sgmodule) | 打开悦马星空小程序（我的页）一次自动获取 CK |
| 每天 08:35 | 皖小能与芜湖充换电签到 | [wxnwhchd.sgmodule](https://raw.githubusercontent.com/leoqyellow/leo/main/surge/wxnwhchd.sgmodule) | 分别打开两个小程序并登录进入一次完成捕获 |
| 每天 08:38 | 一点点奶茶签到 | [alittle_sign.sgmodule](https://raw.githubusercontent.com/leoqyellow/leo/main/surge/alittle_sign.sgmodule) | 打开小程序进入我的/签到页一次完成捕获 |
| 每天 08:40 | 蔚来签到与惊喜商城 | [NIO.sgmodule](https://raw.githubusercontent.com/leoqyellow/leo/main/surge/NIO.sgmodule) | 打开蔚来 App 福利中心/签到页一次完成凭证捕获 |
| 每天 08:45 | 莱充 签到与视频任务 | [LaiChong.sgmodule](https://raw.githubusercontent.com/leoqyellow/leo/main/surge/LaiChong.sgmodule) | 打开小程序进入积分任务页面完成 CK 捕获 |
| 每天 08:50 | 星星充电签到与任务 | [XXCD.sgmodule](https://raw.githubusercontent.com/leoqyellow/leo/main/surge/XXCD.sgmodule) | 打开星星充电小程序并进入「星积分」页面一次完成凭证捕获 |
| 每天 08:55 | WeTalk 签到与视频奖励 | [wetalk.sgmodule](https://raw.githubusercontent.com/leoqyellow/leo/main/surge/wetalk.sgmodule) | 打开「我的」页等待余额加载完成完成 CK 捕获（邀请码在邀请页一并保存） |
| 每天 09:05 | 芜优停车签到与积分任务 | [wytc.sgmodule](https://raw.githubusercontent.com/leoqyellow/leo/main/surge/wytc.sgmodule) | 打开芜优停车小程序并进入一次完成凭证捕获（请求头与登录响应均可） |
| 每天 09:10 | 美的服务签到 | [midea.sgmodule](https://raw.githubusercontent.com/leoqyellow/leo/main/surge/midea.sgmodule) | 打开美的服务小程序并登录一次自动获取 CK |
| 每天 09:18 | T3打车签到与福气任务 | [t3.sgmodule](https://raw.githubusercontent.com/leoqyellow/leo/main/surge/t3.sgmodule) | 打开 T3 小程序「省钱中心」页一次自动获取 CK |
| 每 2 小时（固定） | 老娘舅中式快餐签到 | [laoniangjiu.sgmodule](https://raw.githubusercontent.com/leoqyellow/leo/main/surge/laoniangjiu.sgmodule) | 打开老娘舅中式快餐小程序首页一次自动获取 CK |
| 每 5 分钟（固定） | QQ音乐 签到与金币领奖 | [qqmusic.sgmodule](https://raw.githubusercontent.com/leoqyellow/leo/main/surge/qqmusic.sgmodule) | 进入金币签到页完成 CK 捕获 |

特来电免费补签默认关闭，视频和评论需手动完成。一点点默认关闭资料补全，分享积分上限可设为 0。奶茶先生可指定活动编号和网络策略。

本次更新仅做本地模拟测试。
