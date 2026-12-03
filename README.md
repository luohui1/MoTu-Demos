# 墨图 HTML 演示动画库（MoTu-Demos）

专门存放可交互 HTML 演示动画与可视化页面的静态仓库。推送后约 20 秒自动部署到 GitHub Pages，**平板端在墨图里输入口令码就能一键导入**。

## 一、怎么新增一个演示动画（最快 10 秒）

把你的 `.html` 文件放进 `demos/` 目录（直接用 GitHub 网页端「Add file → Upload files」上传也可以）：

- **方式 1（最省事，靠文件名定口令）**
  - 文件命名为 `demos/105-spring.html`
  - 自动分配口令 **`105`**，同时支持输入别名 **`spring`**，标题自动读取 HTML 的 `<title>`。
- **方式 2（多文件演示）**
  - 新建子文件夹 `demos/106-optics/`，入口文件叫 `index.html`，其余 JS / CSS / 图片放同目录。
  - 自动识别为「在线静态页」模式，保证多文件资源与 CDN 都能正常加载。
- **方式 3（在 HTML 头部写 `<meta>` 精细配置，可选）**
  ```html
  <title>简谐振子与相空间</title>
  <meta name="motu-code" content="105">
  <meta name="motu-aliases" content="spring,shm">
  <meta name="motu-tags" content="物理,动画">
  <meta name="motu-desc" content="调节劲度系数与阻尼，实时观察位移-速度相轨迹">
  <!-- 可选：强制指定 offline（拉到本地离线存进文件空间）或 online（在线静态页嵌入） -->
  <meta name="motu-mode" content="offline">
  ```

## 二、自动适配规则（离线 vs 在线）

构建脚本 `scripts/build-catalog.mjs` 会自动检测每个演示：
- **单文件自包含 HTML**（无外链脚本/样式/多文件资源）→ 标记为 `offline`：平板导入时把源码直接保存到该笔记的「文件空间」，**完全离线可用**，且支持在文件空间里二次编辑源码。
- **依赖 CDN（如 Three.js / KaTeX）或多文件目录** → 标记为 `online`：平板导入时在「文件空间」建立 `.url` 网页链接，直接以沙箱 iframe 加载本静态站，支持完整 3D/多媒体且远端更新自动同步。

## 三、本地预览

```bash
node scripts/build-catalog.mjs
npx serve dist
```
