# 青龙签到任务

这 29 个任务从 [ZenmoFeiShi/Qx](https://github.com/ZenmoFeiShi/Qx) 的 Surge 适配版移植而来。每个应用独立运行，使用 Node.js 22 或更高版本和内置模块。

## 安装与试跑

1. 只需上传要运行的应用脚本。例如特来电只需将 `teld.js` 上传到 `/ql/data/scripts/`，运行 `task teld.js`。遇到旧版缺少 `./ql_runtime.js` 的报错时，用最新版覆盖同名脚本即可，保留原来的环境变量。旧版脚本仍可使用仓库中的 `ql_runtime.js`。订阅时无需给它创建定时任务。
2. 在青龙环境变量中添加所需任务的变量。变量值是一个 JSON 对象，无需外层单引号。例子中的“示例”必须换成自己的数据。无需设置其他应用的变量。
3. 先手动运行一个应用。例如文件放在脚本目录的 `qinglong/` 下时，可使用 `task qinglong/CalShot.js`。也可在本目录运行 `node CalShot.js`。确认结果后再启用定时任务。
4. 以下时间按面板时区运行，建议使用 `Asia/Shanghai`。长任务请给面板留出至少 12 分钟的运行时间。

青龙无法读取手机请求，也不会自动同步 Surge。若已有对应的 Surge 本地存储数据，优先使用完整对象。只有一个存储键时，直接填写该键中的 JSON 对象。蔚来和皖小能组合任务按示例保留外层键名。凭据失效时重新获取自己的数据，更新青龙变量。请勿将真实凭据放入仓库、日志、命令行或工单。

## 任务清单

| 任务 | 文件 | 青龙变量 | 计划 | 对应的 Surge 存储键 |
| --- | --- | --- | --- | --- |
| CalShot 每日打卡 | [CalShot.js](./CalShot.js) | `QL_CALSHOT` | `1 8 * * *` | `calshot_checkin_headers` |
| 锅圈食汇签到与积分任务 | [GQSH.js](./GQSH.js) | `QL_GQSH` | `20 8 * * *` | `gqsh_ck_v1` |
| 老百姓大药房 签到 | [LKXDYF.js](./LKXDYF.js) | `QL_LKXDYF` | `1 0 * * *` | `lbx_signin_data` |
| 莱充 签到与视频任务 | [LaiChong.js](./LaiChong.js) | `QL_LAICHONG` | `45 8 * * *` | `laichon_qx_auth_v1` |
| 蔚来签到与惊喜商城 | [NIO.js](./NIO.js) | `QL_NIO` | `40 8 * * *` | `nio_authorization`、`nio_user_agent` |
| NS论坛签到 | [Nodeseek_NsCheckin.js](./Nodeseek_NsCheckin.js) | `QL_NODESEEK` | `1 0 * * *` | `NS_NodeseekHeaders` |
| 随乐游 签到 | [SLY.js](./SLY.js) | `QL_SLY` | `1 0 * * *` | `suileyoo_signin_headers` |
| 星星充电签到与任务 | [XXCD.js](./XXCD.js) | `QL_XXCD` | `50 8 * * *` | `xxcd_qx_auth_v1` |
| 一点点奶茶签到 | [alittle_sign.js](./alittle_sign.js) | `QL_ALITTLE` | `38 8 * * *` | `alittle_qx_auth_v1` |
| 中国移动签到 | [cmcc_sign.js](./cmcc_sign.js) | `QL_CMCC` | `5 8 * * *` | `cmcc_sign_qx_v1` |
| 洪泽论坛签到（多账号） | [hongze.js](./hongze.js) | `QL_HONGZE` | `8 1 * * *` | `hongze_accounts` |
| 老娘舅中式快餐签到 | [laoniangjiu.js](./laoniangjiu.js) | `QL_LAONIANGJIU` | `10 0,2,4,6,8,10,12,14,16,18,20,22 * * *` | `laoniangjiu_surge_auth_v1` |
| 美的服务签到 | [midea.js](./midea.js) | `QL_MIDEA` | `10 9 * * *` | `midea_service_surge_v1` |
| 一点万象签到 | [mixc_signin.js](./mixc_signin.js) | `QL_MIXC` | `1 0 * * *` | `mixc_signin_params` |
| 拼多多打卡 | [pdddk.js](./pdddk.js) | `QL_PDD` | `18 8 * * *` | `pdd_surge_state_v1` |
| PingMe 签到+视频奖励 | [pingme.js](./pingme.js) | `QL_PINGME` | `25 8 * * *` | `pingme_qx_accounts_v3` |
| QQ音乐 签到与金币领奖 | [qqmusic.js](./qqmusic.js) | `QL_QQMUSIC` | `0,5,10,15,20,25,30,35,40,45,50,55 * * * *` | `qqmusic_qx_data` |
| T3打车签到与福气任务 | [t3.js](./t3.js) | `QL_T3` | `18 9 * * *` | `t3_surge_state_v1` |
| 特来电签到 | [teld.js](./teld.js) | `QL_TELD` | `25 8 * * *` | `teld_surge_auth_v1` |
| WeTalk 签到与视频奖励 | [wetalk.js](./wetalk.js) | `QL_WETALK` | `55 8 * * *` | `wetalk_qx_accounts_v3` |
| 皖小能与芜湖充换电签到 | [wxnwhchd.js](./wxnwhchd.js) | `QL_WXN` | `35 8 * * *` | `wxnm_qx_state_v1`、`wxn_qx_state_v1` |
| 芜优停车签到与积分任务 | [wytc.js](./wytc.js) | `QL_WYTC` | `5 9 * * *` | `wytc_qx_state_v1` |
| 悦马星空签到 | [ymxk.js](./ymxk.js) | `QL_YMXK` | `30 8 * * *` | `ymxk_surge_state_v1` |
| 奶茶先生签到 | [ncxs.js](./ncxs.js) | `QL_NCXS` | `35 7 * * *` | `ncxs_qx_state_v1` |
| 卫岗牛奶签到 | [weigang.js](./weigang.js) | `QL_WEIGANG` | `12 8 * * *` | `weigang_qx_auth_v1` |
| 茉莉奶白签到 | [mlnb.js](./mlnb.js) | `QL_MLNB` | `25 8,12,20 * * *` | `mlnb_qx_state_v1` |
| 白帝订奶签到 | [baidi.js](./baidi.js) | `QL_BAIDI` | `12 8 * * *` | `baidi_milk_qx_v1` |
| 晨光牛奶新鲜订签到 | [chenguang.js](./chenguang.js) | `QL_CHENGUANG` | `16 8 * * *` | `chenguang_milk_qx_v1` |
| 活力伊利签到 | [hlyl.js](./hlyl.js) | `QL_HLYL` | `23 8 * * *` | `hlyl_qx_state_v1` |

可选参数单独填在以下环境变量中，凭据变量仍按下方示例填写。

- 可选变量 QL_TELD_OPTIONS 填 freeMakeup=1 才会使用免费补签卡。视频和评论需手动完成。
- 可选变量 QL_ALITTLE_OPTIONS 示例 autoProfile=false&autoResign=true&shareTask=true&shareCap=100
- 可选变量 QL_NCXS_OPTIONS 示例 force=1&campaignId=活动编号，按需填写。青龙不使用 Surge 策略。

## 凭据示例

以下只展示数据结构，部分服务还需要设备、活动页、会话或刷新信息。请保留完整的原始字段和类型。老百姓大药房需要本人签到请求的实际请求头与正文。中国移动的示例只含活动会话，自动续期还需原有登录信息。特来电需要先在小程序选择奖品并开始打卡。星星充电可保留真实的 expireTime 毫秒时间戳。

洪泽论坛、PingMe、WeTalk 支持用不同的账号键添加多个账号。皖小能组合任务可以只填其中一项，`wxnm_qx_state_v1` 对应皖小能，`wxn_qx_state_v1` 对应芜湖充换电。一点点默认关闭自动填写个人资料，保留原有补签和积分任务。请按需启用各项任务。

### 奶茶先生签到 · `QL_NCXS`

```json
{"xuser":"示例","cardId":"示例"}
```

### 卫岗牛奶签到 · `QL_WEIGANG`

```json
{"sid":"示例","accessToken":"示例","cookie":"示例"}
```

### 茉莉奶白签到 · `QL_MLNB`

```json
{"token":"示例","storeId":"217777"}
```

### 白帝订奶签到 · `QL_BAIDI`

```json
{"sid":"示例"}
```

### 晨光牛奶新鲜订签到 · `QL_CHENGUANG`

```json
{"vipId":"示例","openid":"示例","target":""}
```

### 活力伊利签到 · `QL_HLYL`

```json
{"token":"示例","tenantId":"1559474730809618433"}
```

### CalShot 每日打卡 · `QL_CALSHOT`

```json
{"Authorization":"Bearer 示例"}
```

### 锅圈食汇签到与积分任务 · `QL_GQSH`

```json
{"token":"示例"}
```

### 老百姓大药房 签到 · `QL_LKXDYF`

```json
{"headers":{"Cookie":"示例","Content-Type":"application/json"},"body":"{\"字段\":\"示例\"}"}
```

### 莱充 签到与视频任务 · `QL_LAICHONG`

```json
{"authorization":"Bearer 示例","openid":"示例"}
```

### 蔚来签到与惊喜商城 · `QL_NIO`

```json
{"nio_authorization":"Bearer 示例","nio_user_agent":"示例"}
```

### NS论坛签到 · `QL_NODESEEK`

```json
{"Cookie":"session=示例","User-Agent":"示例"}
```

### 随乐游 签到 · `QL_SLY`

```json
{"Cookie":"示例","Yoo-Uuid":"示例","x-csrf-token":"示例"}
```

### 星星充电签到与任务 · `QL_XXCD`

```json
{"token":"示例"}
```

### 一点点奶茶签到 · `QL_ALITTLE`

```json
{"token":"示例","openid":"示例","unionid":"示例"}
```

### 中国移动签到 · `QL_CMCC`

```json
{"h5Cookie":"QWHD_SESSION_TOKEN=示例","referer":"https://wx.10086.cn/qwhdhub/qwhdmark/"}
```

### 洪泽论坛签到（多账号） · `QL_HONGZE`

```json
{"账号1":{"Cookie":"示例","User-Agent":"MAGAPPX"}}
```

### 老娘舅中式快餐签到 · `QL_LAONIANGJIU`

```json
{"token":"示例"}
```

### 美的服务签到 · `QL_MIDEA`

```json
{"token":"示例","refreshToken":"示例"}
```

### 一点万象签到 · `QL_MIXC`

```json
{"token":"示例","deviceParams":"示例","mallNo":"示例","platform":"h5"}
```

### 拼多多打卡 · `QL_PDD`

```json
{"token":"示例令牌","uid":"示例编号","cookies":{"PDDAccessToken":"示例令牌","pdd_user_id":"示例编号"}}
```

### PingMe 签到+视频奖励 · `QL_PINGME`

```json
{"账号1":{"raw":{"callpin":"示例","uniquedeviceid":"示例","email":"示例"},"headers":{},"label":"账号1"}}
```

### QQ音乐 签到与金币领奖 · `QL_QQMUSIC`

```json
{"uin":"示例","authst":"示例","refresh_key":"示例"}
```

### T3打车签到与福气任务 · `QL_T3`

```json
{"token":"示例","refreshToken":"示例"}
```

### 特来电签到 · `QL_TELD`

```json
{"telda":"示例","teldb":"示例","cityCode":"示例"}
```

### WeTalk 签到与视频奖励 · `QL_WETALK`

```json
{"账号1":{"raw":{"callpin":"示例","uniquedeviceid":"示例","email":"示例"},"headers":{},"label":"账号1"}}
```

### 皖小能与芜湖充换电签到 · `QL_WXN`

```json
{"wxnm_qx_state_v1":{"ck":"示例","rt":"示例"},"wxn_qx_state_v1":{"ck":"示例","rt":"示例"}}
```

### 芜优停车签到与积分任务 · `QL_WYTC`

```json
{"token":"示例"}
```

### 悦马星空签到 · `QL_YMXK`

```json
{"token":"示例","userId":"示例","phone":"示例"}
```

## 状态、通知和排错

- 未设置任务变量时跳过，不会使用旧凭据继续签到。环境变量内容变动时重新初始化该应用的本地状态，包括签到进度。内容不变时优先读取本地已续期的凭据。请避免频繁改动变量格式。
- 默认数据目录是 `/ql/data/.ql-checkin`，没有 `/ql/data` 时使用 `~/.ql-checkin`。可用 `QL_CHECKIN_DIR` 指定可写的持久化目录。状态文件含明文登录信息，按 0600 权限写入，请勿放进同步仓库。移除账号后也请清理该应用的本地状态。
- 同一应用并发运行时后启动的任务跳过。异常退出遗留的锁在 30 分钟后可回收。定时运行时请查阅具体通知内容，进程正常结束并不代表业务签到成功。
- 默认将结果输出到日志。如果脚本同目录、上级或青龙脚本根目录存在可信的 `sendNotify.js`，会调用其 `sendNotify` 推送汇总。设置 `QL_CHECKIN_NOTIFY=0` 可关闭推送。日志与通知仍可能包含积分、昵称等信息，请注意访问权限。
- 使用 Node.js 的 HTTPS 网络连接，不加载 Surge 策略。跨站重定向会被拦截，避免把登录信息带到其他站点。网络环境、设备验证和应用接口变化均可能影响签到。
- 在本目录运行 `node test.cjs` 可用模拟响应做离线检查，不需要真实凭据。

## 维护单文件版本

修改公共源码 `ql_runtime.js` 后，在本目录运行 `node build.cjs` 同步到各任务，再运行 `node test.cjs`。请勿直接修改脚本中自动生成的部分。
