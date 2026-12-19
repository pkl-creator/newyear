# 第一秒 · THE FIRST SECOND

> 把 2026 没说完的话，交给今晚的星空。

一个为 2027 跨年准备的互动页面：星空倒计时、写一盏愿望灯、和所有同时在线的人一起等零点、一起看烟花。

## 打开

**https://pkl-creator.github.io/newyear/**

手机、电脑都能打开；声音默认关闭，需要的话点右上角「开启声音」。

## 有什么

- **倒计时**：对到北京时间 2027-01-01 00:00:00（打开时会按服务器时间校准本机时钟）。
- **愿望灯**：写下 42 字以内的愿望，署个名（可不填），它会带着你的名字先飘在夜空里。
- **一起等零点**：同一时刻所有在线的人看到的愿望会同步出现；零点一到，灯一盏盏飞升，天空放起烟花。
- **零点后**：页面变成「新年快乐」的庆祝画面，愿望灯仍然留在夜空里。
- **不丢愿望**：愿望存在云端（Netlify Blobs），换一台设备、清掉缓存再打开，灯还在。
- **手机适配**：竖屏、横屏、小屏都有对应排版；触屏可写愿望；低端机自动降低渲染负担。

## 技术

- 前端整个页面就是一个 `index.html`（约 86KB），没有构建、没有依赖、没有框架。
- 画面：原生 Canvas 2D 手绘星空、流星、烟花与灯笼。
- 实时同步：公共 MQTT（主用 EMQX 公共 broker 的 WebSocket，备用 broker 自动切换）。
- 愿望存档：Netlify Function `https://newyear-ies8.netlify.app/api/wishes`（GET 列表 / POST 写入），数据存 Netlify Blobs；函数同时提供 CORS，页面在 GitHub Pages 也能直接调用。
- 房间：`?room=你的房间名` 切换实时频道，默认 `main`；愿望存档全站共用一份。

## 本地预览

```powershell
cd newyear
python -m http.server 8766 --bind 127.0.0.1
# 打开 http://127.0.0.1:8766/index.html
```

## 部署 / 文件

- GitHub 仓库：`pkl-creator/newyear`，main 分支根目录即 GitHub Pages 站点。
- `index.html` —— 全部前端内容。
- `netlify.toml` —— Netlify 构建配置：函数目录指向 `netlify/functions/netlify/functions`；并用 404 规则屏蔽 `/netlify/*`、`/wishes.mjs`、`/package.json`、`/README.md` 等源码与清单文件，避免静态发布泄漏。
- `netlify/functions/netlify/functions/wishes.mjs` —— 愿望 API 函数源码（仓库内路径因 GitHub 网页重命名多嵌了一层；函数只做 GET/POST/OPTIONS）。
- `package.json` —— 函数依赖 `@netlify/blobs`。
- 管理删除接口（可选）：`DELETE /api/wishes?id=…` 或 `?all=1`，需请求头 `x-admin-key` 与 Netlify 环境变量 `ADMIN_KEY` 一致；未配置环境变量时该接口关闭。口令不写进代码。
- 注意：仓库是公开的，请勿把任何密钥写进文件。

## 管理删除愿望

默认关闭。启用方式：Netlify 项目 → Manage → Keys and secrets → Add a key，Name 填 `ADMIN_KEY`，Value 填你保管的口令，作用域勾选 Functions（默认已含），保存后 **重新部署一次** 生效。

```powershell
# 删除单条愿望（id 可打开 /api/wishes 查看）
curl.exe -X DELETE "https://newyear-ies8.netlify.app/api/wishes?id=愿望id" -H "x-admin-key: 你的口令"

# 清空全部愿望
curl.exe -X DELETE "https://newyear-ies8.netlify.app/api/wishes?all=1" -H "x-admin-key: 你的口令"
```

口令错误或未配置时返回 403；`GET /api/wishes` 返回当前全部愿望。
