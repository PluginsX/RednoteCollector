# RednoteCollector Chrome 扩展开发计划

## 一、需求理解摘要

| 维度 | 约定 |
|------|------|
| 使用场景 | 用户在小红书**本人作者主页**（`xiaohongshu.com/user/profile/{userId}`）批量采集并下载自己的视频/图文作品 |
| UI 形态 | **页面右侧悬浮面板**（可拖拽/折叠），内嵌于当前标签页 |
| 图文目录 | **每篇独立子文件夹**：`A/Page/{标题}/{标题}.md` + `Image/` |
| 视频目录 | `A/Video/{标题}.mp4`（或实际格式） |
| 下载根目录 | 用户通过 `showDirectoryPicker` 选择，扩展获得读写权限 |

---

## 二、离线页面 DOM 分析结论

分析样本：`Test/luckyofc - 小红书.html`（作者 luckyofc，90 条 DOM 卡片，state 首批 32 条）

### 2.1 列表页关键结构

- 容器：`#userPostedFeeds`、`section.note-item`
- 笔记 ID：隐藏链接 `a[href*="/explore/"]` → `/explore/{noteId}`
- 标题：`a.title span`
- 类型：存在 `.play-icon` → 视频；否则 → 图文
- 详情 URL：`a.cover[href]`（含 `xsec_token` 参数）
- 置顶：`.top-tag-area`
- 加载更多：`.feeds-loading` + `__INITIAL_STATE__.user.noteQueries[0].hasMore`

### 2.2 `window.__INITIAL_STATE__` 列表数据

路径：`state.user.notes[activeTabIndex]`

**局限**：仅含 SSR 首批（本样本 32 条），滚动加载的其余条目只出现在 DOM 中 → 采集必须 **state + DOM 双通道合并去重**。

### 2.3 详情页媒体提取（下载阶段）

列表态不含 `imageList`/视频 URL。需 `fetch` 笔记详情页 HTML，解析：

```
state.note.noteDetailMap[noteId].note
```

| 类型 | 字段 | 下载 URL 构造 |
|------|------|---------------|
| 视频 | `video.consumer.originVideoKey` | `https://sns-video-bd.xhscdn.com/{key}` |
| 图文 | `imageList[]` 按数组顺序 | `urlDefault` / `infoList` 中取最高清 |
| 正文 | `desc` + `title` | 写入 Markdown |

---

## 三、整体架构

### 3.1 模块划分

```
RednoteCollector/
├── manifest.json
├── src/
│   ├── background/service-worker.ts
│   ├── content/
│   │   ├── content.ts
│   │   ├── collector.ts
│   │   └── detail-fetcher.ts
│   ├── panel/
│   │   ├── panel.html
│   │   ├── panel.ts
│   │   ├── panel.css
│   │   └── downloader.ts
│   └── shared/
│       ├── types.ts
│       ├── selectors.ts
│       ├── state-parser.ts
│       ├── markdown-builder.ts
│       ├── filename.ts
│       └── messaging.ts
├── devplan.md
├── package.json
├── tsconfig.json
└── vite.config.ts
```

### 3.2 消息协议

| 方向 | 消息 | 载荷 |
|------|------|------|
| Panel → BG → Content | `COLLECT_START` | — |
| Panel → BG → Content | `COLLECT_STOP` | — |
| Content → Panel | `COLLECT_PROGRESS` | `{ scanned, videoCount, pageCount, items[] }` |
| Content → Panel | `COLLECT_DONE` | `{ items[] }` |
| Panel → Content | `FETCH_NOTE_DETAIL` | `{ noteId, detailUrl, listType }` |

---

## 四、功能实现设计

### 4.1 下载目录结构

**视频**：
```
A/Video/{safeTitle}.mp4
```

**图文**：
```
A/Page/{safeTitle}/{safeTitle}.md
A/Page/{safeTitle}/Image/001.jpg
```

### 4.2 采集停止条件

1. 用户点击「停止收集」
2. 连续 3 次滚动后 DOM 数量不变且无加载中且 `hasMore === false`
3. 达到安全上限 2000 条

---

## 五、开发阶段

| 阶段 | 内容 | 状态 |
|------|------|------|
| Phase 0 | 工程脚手架 | 已完成 |
| Phase 1 | 共享层 + 解析器 + 测试 | 已完成 |
| Phase 2 | Content 采集器 | 已完成 |
| Phase 3 | 悬浮面板 UI | 已完成 |
| Phase 4 | 详情抓取 + 下载 | 已完成 |
| Phase 5 | 联调打磨 + README | 已完成 |

---

## 六、验收标准

1. 在本人作者主页点击「开始收集」可滚动采集全部可见作品
2. 筛选视频/图文正确；全选/单选/单独下载均可用
3. 选择本地文件夹后，视频落入 `A/Video/`，图文落入 `A/Page/{标题}/` 结构
4. 图文 Markdown 可在本地阅读器正确显示相对路径图片
5. 停止收集、中断下载不导致面板卡死
6. 扩展仅在小红书作者 profile 页激活
