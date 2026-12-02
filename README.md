# 抢15 · Sum to Fifteen

赫伯特·西蒙在讨论「问题表征」时用过的数字游戏：两人轮流从 **1–9** 中取一个还没被取走的数，谁先让手里的三个数相加等于 **15**，谁就赢。

它和井字棋是同一个游戏。把数字排进洛书幻方：

```
8  1  6
3  5  7
4  9  2
```

每一行、每一列、两条对角线的和都是 15。「凑 15」就是「连成一线」——换一种表示，问题的难度就变了。

| 手机 | 手表 | 洛书视角 |
|---|---|---|
| ![手机](docs/screenshots/phone-start.png) | ![手表](docs/screenshots/watch.png) | ![洛书](docs/screenshots/phone-magic-win.png) |

## 玩法

- 两人轮流从 1–9 中取数；已经取走的数字不能再取。
- 谁先拥有三个和为 15 的数字，立即获胜。
- 九个数全部取完仍无人凑出 15，判和。
- 人机模式的「完美」难度使用完整 negamax 搜索：对方不失误时只能和棋。

## 功能

| 功能 | 说明 |
|---|---|
| 人机对战 | 三档：入门（会失手）、进阶（会抓机会，偶尔失误）、完美（minimax，不败） |
| 双人同屏 | 红方 / 蓝方轮流落子，比分分开记录 |
| 先手轮换 | 每局自动交换先手，抵消先手优势 |
| 洛书视角 | 点「洛书」，九个数会滑进幻方排列；获胜三数在幻方里连成一线 |
| 比分持久化 | 人机与双人各自记录胜负和；设置也保存在本机 |
| 手机 / 手表 | 窄屏折叠式布局：280×300 的手表视口可完整游玩，无横向溢出 |
| 输入 | 触屏、数字键 1–9、方向键选格 + 回车确认；R 重开，M 切换洛书 |
| 反馈 | 落子音效（可静音）、触感、获胜三数描边、结果卡展示洛书对应位置 |

## 目标平台

| 平台 | 方式 | 状态 |
|---|---|---|
| Android 手机 | Capacitor 6 + WebView，debug APK | ✅ 已构建并通过 `aapt` / `apksigner` 检查 |
| 手表 | 同一份 Web 产物 + ≤340px / ≤380px 响应式布局 | ✅ 280×300 浏览器实测 |
| iOS | 同一份 Web 产物；`npx cap add ios` 后可打包 | ⚪ 未构建签名 IPA |
| 智能戒指 / 手杖 | — | 不纳入：回合制选数用触屏/键盘更直接，体感输入没有可靠增益 |

APK：`android/app/build/outputs/apk/debug/app-debug.apk`（debug 签名，3.6 MB）。
当前没有连接 Android 设备，因此**未做真机安装验证**；产物本身已通过 `aapt dump badging` 与 `apksigner verify`。

### 下载 / 安装

- GitHub Release：<https://github.com/prob-Avahh-real/sum-to-fifteen/releases/tag/v1.0.0>
- 本地构建后：`adb install -r dist/sum-to-fifteen-debug.apk`

debug 签名只适合自己安装体验，不适合直接上架。

## 运行

纯静态、零外部资源，双击 `index.html` 也能玩：

```bash
open index.html
# 或
python3 -m http.server 4317
```

### 测试

```bash
npm test
```

覆盖：规则、八条 15 三元组与洛书八条线的等价、非法落子、和棋、AI 合法落子、完美 AI 对完美 AI 全和、完美 AI 对入门 AI 120 局不败、构建产物与源文件逐字节一致、页面无外部 URL。

### 构建 Android

```bash
npm install
npm run build
npx cap sync android
echo "sdk.dir=/opt/homebrew/share/android-commandlinetools" > android/local.properties
cd android
JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home ./gradlew assembleDebug
```

本机工具链注记：

- Android SDK：`/opt/homebrew/share/android-commandlinetools`，已安装平台 34 / 35、Build Tools 34。
- AGP 固定为 **8.6.1**、Gradle 固定为 **8.11.1**：AGP 8.9 强制要求 Build Tools 35，而本机 35 的安装不完整。升级 AGP 前先安装完整的 Build Tools 35，否则会出现 `Failed to find Build Tools revision 35.0.0`。
- `scripts/make-assets.py` 用 Pillow 生成启动图标与 splash；只在需要改视觉资产时运行。

## 架构

```
index.html             单页外壳：棋盘、比分、控制、说明/结果卡
css/main.css           纸张 + 墨色的响应式样式（无外部字体/图片）
js/data.js             数字、洛书坐标、难度、时序、存储键
js/engine.js           纯规则 + negamax AI（无 DOM / 无存储 / 无时钟）
js/ui.js               渲染与交互（无规则）
js/main.js             存储、音效、回合循环、尺寸适配
test/engine.test.js    规则与 AI 不变量
test/smoke.test.js     分层、离线资源、构建产物一致性
scripts/build-web.js   同步到 www/ 与 Android assets/public
scripts/make-assets.py Android 图标与 splash
android/               Capacitor Android 工程
```

- **单一数据源**：洛书坐标、难度标签、AI 时序都在 `data.js`；新增难度 = 加一条配置 + 一个策略分支。
- **纯函数规则**：`pick(game, n)` 返回新状态，不改旧状态；AI 的搜索缓存与随机源分离，测试用种子 RNG 复现。
- **可替换的表示**：棋盘位置只由 `--r/--c` 两个 CSS 变量决定，数字序与幻方序共用同一套渲染和点击逻辑。
- **构建有守卫**：`npm test` 会先构建，再逐字节比较 `www/` 和 Android web assets 与源文件，防止忘记同步。

## 验收记录

- `npm test`：**19/19 通过**。
- 完美 AI 对完美 AI：**60 局全部和棋**（先后手各 30 局）。
- 完美 AI 对入门 AI：**120 局无一败**（先后手各 60 局）。
- 浏览器实测：
  - 双人定式 `2, 1, 5, 3, 8` → 红方以 `2 + 5 + 8 = 15` 获胜；比分立即更新。
  - 和棋定式 `8, 1, 6, 5, 3, 7, 9, 4, 2` → 结果卡显示「和棋」。
  - 洛书切换后 `8 / 5 / 2` 分别位于左上、中心、右下，获胜三格构成对角线。
  - 人机「完美」：玩家取 5 后电脑在 430–790ms 内合法回应。
  - 键盘：数字键直接落子，方向键在棋盘上移动焦点。
  - 视口 390×844、375×667、320×480、280×300、667×375、1280×800 均满足 `scrollWidth == innerWidth`、无纵向溢出；控制台无错误。
- APK：`BUILD SUCCESSFUL`（2m27s），包名 `com.skat.sum15`，label `抢15`，minSdk 22 / targetSdk 34，debug 签名。

## 已知限制

- 无联网对战、无棋谱复盘；刷新页面会开始新一局（比分和设置保留）。
- APK 为 debug 签名，未上架；真机安装需要在有设备时执行 `adb install`。
- 手表是同一 Web 产物的窄屏布局，不是 Wear OS 原生应用；未做戒指/手杖体感输入。
- 难度「入门」的失误概率是体验参数，不是可证明的强度标定；「完美」的强度由搜索保证。

## 来源与致谢

游戏规则属于公有领域；本实现是独立编写。赫伯特·西蒙在讨论人类问题求解与问题表征时使用过这个游戏，洛书与井字棋的同构关系是它最漂亮的部分。
