# RednoteCollector

一个 Chrome 扩展（Manifest V3），用于批量采集并下载小红书作者主页的视频与图文作品。

> 仅供下载**本人作品**用于个人归档，请遵守平台规则与相关法律法规。

## 功能特性

- **自动滚动采集**：在作者主页自动滚动，采集视频/图文作品的标题、链接、类型与发布日期。
- **日期过滤**：支持按发布日期范围筛选作品。
- **类型筛选**：支持筛选全部/视频/图文。
- **批量下载**：勾选作品后一键下载，支持全选。
- **作者目录结构**：下载结果按 `下载目录/作者名/Video/{标题}/` 与 `下载目录/作者名/Page/{标题}/` 组织。
- **独立文件夹选项**：可选择将每个作品的所有内容保存到以作品标题命名的独立文件夹中。
- **悬浮操作面板**：页面内嵌悬浮窗，支持拖拽、九宫格缩放、窗口/全屏切换、双击标题栏切换、浏览器尺寸变化自适应。

## 环境要求

- Google Chrome 100+（需支持 File System Access API 与 Manifest V3）
- Node.js 18+（开发构建时使用）

## 安装（开发者模式）

```bash
npm install
npm run build
```

1. 打开 Chrome，进入 `chrome://extensions/`
2. 开启右上角「开发者模式」
3. 点击「加载已解压的扩展程序」
4. 选择本项目生成的 `dist` 目录

## 使用流程

1. 登录小红书，打开**你的作者主页**（URL 形如 `https://www.xiaohongshu.com/user/profile/{userId}`，并确保在「笔记」Tab）。
2. 页面右侧会出现 RednoteCollector 悬浮面板。
3. 点击「选择文件夹」，授予扩展对下载目录的读写权限。
4. 点击「开始收集」，扩展会自动滚动页面并加载全部作品。
5. 收集完成后，可在列表中查看作品类型、标题、日期，并通过过滤规则筛选。
6. 勾选需要下载的作品（或点击「全选」），然后点击「下载所有选中项」。

## 开发

```bash
npm run dev      # 监听文件变化并自动构建
npm run build    # 单次构建
npm test         # 运行单元测试
npm run test:watch   # 监听模式运行测试
```

## 目录结构

```
public/
  manifest.json      Chrome 扩展清单
scripts/
  build.mjs          esbuild 构建脚本
src/
  background/
    service-worker.ts   Service Worker 消息路由、后台 Tab 任务
  content/
    content.ts          内容脚本：注入悬浮面板、页面通信
    collector.ts        作品列表滚动采集逻辑
    detail-fetcher.ts   作品详情页数据提取
    floating-panel.ts   可拖拽/缩放/全屏的悬浮面板外壳
  panel/
    panel.html          扩展内部 UI 页面
    panel.ts            扩展 UI 逻辑
    panel.css           扩展 UI 样式
    downloader.ts       文件系统写入与下载逻辑
  picker/
    picker.html         目录选择器页面
    picker.ts           目录选择器逻辑
  shared/
    types.ts            TypeScript 类型定义
    messaging.ts        消息类型与校验
    state-parser.ts     页面状态解析工具
    selectors.ts        DOM 选择器
    filename.ts         文件名处理工具
    m3u8-downloader.ts  m3u8 视频流下载
    markdown-builder.ts Markdown 生成工具
    debug-log.ts        调试日志工具
dist/                  构建产物（加载到 Chrome 的目录）
```

## 保存目录说明

假设选择的保存目录为 `A`，作者名为 `UserName`，作品标题为 `Title`：

```
A/UserName/Video/Title/     # 视频作品
A/UserName/Page/Title/      # 图文作品
```

- `Video` 与 `Page` 是强制分类文件夹，不可取消。
- 勾选「作品保存在独立文件夹」后，作品的所有文件内容会保存到 `Title` 文件夹中；未勾选时，文件直接保存在 `Video` 或 `Page` 分类文件夹下。

## 权限说明

- `storage`：保存下载配置与面板状态。
- `activeTab` / `scripting`：在当前页面执行内容脚本。
- `xiaohongshu.com` / `edith.xiaohongshu.com` / `xhscdn.com` 等：读取作品列表、详情页与媒体资源。
- 本地文件夹：通过浏览器原生目录选择器，由用户显式授权读写。

## 注意事项

- 请确保已登录小红书账号，否则可能无法加载详情页数据。
- 作品发布日期通过详情页 DOM 解析获取；若页面结构变化，日期可能显示为「未知」。
- 大量下载时建议分批进行，避免触发平台限流或账号风控。
- 下载过程中请勿关闭或刷新作者主页标签页。
