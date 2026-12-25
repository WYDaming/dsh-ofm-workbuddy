# dsh-ofm-workbuddy

把 **Our Free Model (OFM)** 和 **WorkBuddy Connect** 融合成一个 DSH 插件：保留 OFM 的模型网关、渠道账号、模型探测、模型选择器与完整设置页，同时在 OFM 顶部加入 **WorkBuddy** 入口，直接管理 WorkBuddy 国际版 / 国内版的账号、额度、模型开关和每日签到。

> 非官方整合项目，与两个上游作者没有隶属关系。上游包均以 MIT 协议发布，本项目只提供整合层，并在安装时依赖它们的公开 npm 包，不拷贝其源码。

## 功能

- OFM 原有功能：免费模型 / 账号渠道 / 自带 API / 聚合渠道 / 模型探测 / 模型选择器 / 用量统计 / OpenAI 兼容网关
- WorkBuddy 页面：国际版与国内版切换、账号登录与切换、模型目录与开关、额度与积分包、自动签到与手动签到、签到日志
- OFM 顶部导航直接进入 WorkBuddy；原 WorkBuddy 设置卡片不再重复出现
- OFM 自更新切换为 `managed` 模式，避免覆盖融合包

## 安装

### 方式一：从 GitHub 安装（推荐）

在 DSH 中把下面这个仓库作为插件安装到 `desktop` profile：

```text
github:WYDaming/dsh-ofm-workbuddy
```

例如命令行：

```bash
dsh plugin --profile desktop add github:WYDaming/dsh-ofm-workbuddy
```

安装后重启 DSH。插件依赖会自动安装，仓库内的 `client.js` 已经由 GitHub Actions 预构建。

### 方式二：克隆后本地安装

```bash
git clone https://github.com/WYDaming/dsh-ofm-workbuddy.git
cd dsh-ofm-workbuddy
npm install
node scripts/install-profile.mjs desktop
```

然后重启 DSH。`install-profile.mjs` 会备份 profile 的 `package.json`，把本目录链接进 `node_modules`，并用一个 `dsh-ofm-workbuddy` bundle 替换原来的 OFM / WorkBuddy 两个 bundle。

## 工作原理

| 层 | 实现 |
| --- | --- |
| Host | `index.js` 调用 `@ebony-vinyl/dsh-our-free-model` 与 `@sixzjd/dsh-workbuddy-connect` 的 `apply`，并为 WorkBuddy 指定 profile 数据目录 |
| Client | `scripts/build-client.mjs` 读取 OFM 3.1.5 的 `client.js`，注入 `patch/workbuddy-page.js.gz.b64` 中的 WorkBuddy 页面与顶部入口，改写模块 ID 为本包名 |
| 数据 | OFM：`~/.dsh/our-free-model/`；WorkBuddy：`<profile>/.dsh-workbuddy-connect/` |

## 更新上游版本

本项目锁定 `@ebony-vinyl/dsh-our-free-model@3.1.5` 和 `@sixzjd/dsh-workbuddy-connect@0.3.21`。升级依赖后需要重新构建 `client.js`：

```bash
npm install
npm run build:client
```

如果上游 OFM 客户端结构变化导致补丁锚点找不到，构建脚本会报出具体锚点并退出，不会写出坏文件。

## 许可

本整合层采用 MIT 协议。上游：

- [@ebony-vinyl/dsh-our-free-model](https://github.com/Ebony-Vinyl/dsh-our-free-model) — MIT
- [@sixzjd/dsh-workbuddy-connect](https://github.com/sixzjd/dsh-workbuddy-connect) — MIT

请同时遵守上游项目的许可与使用条款。
