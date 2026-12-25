---
name: ascend-html-ppt
description: 生成华为/昇腾官方规范风格 HTML PPT（16:9，离线自包含，支持一键导出 PPT 尺寸 PNG 胶片与 PDF）。内置双模板体系：Style A（Executive VI V2.0 35 页高管/发布会母版）与 Style B（Classic Tech 高密度技术/架构评审汇报），配套 data-layout 速查表、双色卡、单文件打包脚本与零依赖导出质检 CLI。
---

# Huawei & Ascend HTML PPT 统一 Agent 制作与导出 Skill

按 PPT 母版逻辑组织纯离线 HTML/CSS/SVG（每页一个 `<section class="slide" data-slide="NN" data-layout="...">`，严格锁定 `1280×720 px` / `13.333in × 7.5in` 16:9 尺寸），让 Agent 可直接**挑选版式 → 填充内容 → 单文件打包 → 一键导出 PPT 尺寸 16:9 PNG 胶片与 PDF**。

---

## 1. 先选风格：Style A vs Style B

在动笔前，根据受众与信息密度选定唯一模板体系（**不要在同一套 deck 里混用两套色卡与版式**）：

| 维度 | Style A · Executive VI V2.0 (`templates/executive-v2/`) | Style B · Classic Tech (`templates/classic-tech/`) |
|---|---|---|
| **典型场景** | 高管汇报、战略复盘、客户提案、行业峰会/发布会、正式白皮书与对外交付 | 研发架构评审、模型/方案深度评测、项目里程碑周报、高密度工程技术分析 |
| **视觉体系** | 5.6 纯净白底 / 5.8 深灰 (`#2D2A29`) / 5.7·5.9 深黑 (`#161312`) / 2.47 全红高潮页 | 白底内容页 + 浅灰目录页 (`#EBEBEB`) + 顶部风光图封面 |
| **色卡规范** | `palettes/executive-v2.css`：`#C7000B` + 暖黑 `#231815` + 五阶中性灰，严格 1:9 红灰比 | `palettes/classic-tech.css`：严格 6 色图表色卡（`#C5C5C5`/`#929292`/`#666666`/`#E9002F`/`#C00000`/`#FBA000`） |
| **标志资产** | `assets/logos/`（21 枚官方透明 PNG：华为渐变、CBG 扁平、单色反白、昇腾纯英/双语/纯中、1Z 联标） | `assets/classic/huawei-logo.png` + `assets/classic/cover-bg.jpg` |
| **完整规范** | 必读 [references/style-guide-v2.md](references/style-guide-v2.md) | 必读 [references/style-guide-classic.md](references/style-guide-classic.md) |

色卡明细对照见 [references/color-palettes.md](references/color-palettes.md) 或交互式色典 `palettes/index.html`。

---

## 2. Agent 端到端四步工作流（选版 → 填稿 → 打包 → 导胶片/PDF）

1. **按 `data-layout` 挑选母版页**：
   从下方第 4 节速查表确定每页对应的 `data-layout` ID，直接从 `templates/executive-v2/index.html` 或 `templates/classic-tech/example.html` 复制对应 `<section class="slide" data-slide="..." data-layout="...">` 骨架，搭配 `palettes/executive-v2.css` 或 `palettes/classic-tech.css`。
2. **填充 HTML 槽位（无需改 CSS）**：
   保持 `.slide` 容器与组件 class 不变，仅替换标题、副标题、要点、KPI、表格数据、内联 SVG 图表及对应浅/深底 Logo；每页标题遵循结论先行，页码连续重排。
3. **单文件离线打包（`scripts/bundle-single-file.py`）**：
   零依赖 Python 脚本递归内联 CSS（含 `@import`）并将全部本地图片转为 Base64，确保拷贝到任意机器不丢图丢样式：
   ```bash
   python3 scripts/bundle-single-file.py my-deck.html -o my-deck.standalone.html
   ```
4. **一键质检 + 导出 PPT 尺寸 PNG 胶片 / PDF（`scripts/export-deck.mjs`）**：
   零依赖 Node 22+ CLI（通过本机 Chrome/Chromium 无头 CDP），一次命令自动校验所有页面（**零溢出 / 零裁切 / 零裂图 / 零控制台报错**，发现缺陷自动返回非零退出码），并直接输出精确 16:9 PPT 尺寸 PDF（`13.333in × 7.5in`、零边距、自动隐藏 HUD）和逐页 16:9 PNG 胶片（`slide-01.png`, `slide-02.png`, ...）：
   ```bash
   # 同时导出 16:9 PDF + 2x 高清 PNG 胶片 (2560x1440) + 全页质检
   node scripts/export-deck.mjs my-deck.standalone.html \
     --pdf out/my-deck.pdf \
     --png-dir out/slides/ \
     --scale 2

   # 仅导出 1x 原始 1280x720 胶片
   node scripts/export-deck.mjs my-deck.html --png-dir out/slides-1x/ --scale 1

   # 仅执行自动化排版与图片巡检（CI / Agent 自检）
   node scripts/export-deck.mjs my-deck.html --check --json
   ```

---

## 3. 核心设计铁律（两套风格通用）

1. **结论先行（Action Title + 金字塔叙事）**
   - 页标题即结论，尽量含量化数字（如"集群综合效能提升 XX%，单位 TCO 降低 XX%"），杜绝"XX 介绍""XX 概览"类空标题。
   - 页面自上而下固定为：**判断/导读（页首结论条/标签块）→ 证据/明细（图表、架构图、对比表）→ 口径/来源脚注（页底）**。判断性结论绝不放页底。
2. **严格色卡纪律**
   - **Style A**：单页华为红 `#C7000B` 面积严控 ≤ 10%（1:9 红灰比）；1–4 序列图表只用红+灰阶，5–6 序列用同色系酒红/红灰阶，6+ 序列再按序取 Priority 2 暖色 → Priority 3 冷色；2.47 全红反白高潮页整套限用 1 页；红线元素严格遵守 2.48 灰度禁区（禁用 40%–80% 中灰背景）。
   - **Style B**：除照片/结构图外，一切元素只允许使用 6 色图表色卡 + 黑白灰中性色，禁用蓝/绿/青等卡外色；琥珀 `#FBA000` 仅作色块/圆点/图表系列，不作小字文字色。
3. **反 AI 味与零多余装饰**
   - 严禁渐变炫光、大圆角彩卡、默认立体投影、emoji 图标、进度环等互联网装饰。
   - Style B 摘要页严禁蓝色标签块与大号 KPI 数字卡；关键数字进入表格或精简对比栏。
4. **1280×720 零溢出与零外部 CDN**
   - 每页锁定 `1280px × 720px`（`overflow: hidden`），交稿前必须通过 `scripts/export-deck.mjs --check` 零告警验收。
   - 系统字体栈锁定 `"Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", Arial, sans-serif`，图表用内联 `<svg>`，零外部 CDN 依赖。

---

## 4. Layout Catalog（Agent 选版速查表）

### Style A · Executive VI V2.0（`templates/executive-v2/index.html`，35 套版式）

| `data-slide` | `data-layout` | 画布风格 | 典型用途 |
|---|---|---|---|
| `01` | `cover-white-5.6` | 5.6 白底 | 日常汇报、客户交流、白皮书、打印分发常规封面（带主图占位+华为线 A） |
| `02` | `cover-hero-6.1b` | 6.1B 满出血 | 上部 70% 全景大图 + 底部白条标题，适合发布会与定制方案封面 |
| `03` | `cover-dark-grey-5.8` | 5.8 深灰 | 护眼沉稳高管研讨与大屏展示封面 |
| `04` | `cover-dark-black-5.7` | 5.7 深黑 | 集团级高管汇报、重大投标提案（华为独立渐变标） |
| `05` | `cover-keynote-ascend-5.9` | 5.9 深黑 | 发布会 Keynote 居中大标题（昇腾独立标底部居中） |
| `06` | `agenda-white-5.6` | 5.6 白底 | 6 章节 2×3 议程目录（白底，当前章红边高亮） |
| `07` | `agenda-dark-grey-5.8` | 5.8 深灰 | 6 章节 2×3 议程目录（深灰沉稳版，当前章红底序号徽章） |
| `08` | `divider-dark-black-guide` | 5.7 深黑 | 章节过渡页（左大序号 + 右侧 4 项章节导读栏） |
| `09` | `divider-dark-grey-split` | 5.8 深灰 | 章节过渡页（左深灰序号栏 + 右标题与华为线 B） |
| `10` | `exec-summary-white` | 5.6 白底 | 高管一页纸摘要（顶部战略结论横幅 + 3 支柱指标要点卡） |
| `11` | `exec-summary-dark-grey` | 5.8 深灰 | 高管一页纸摘要（深灰版） |
| `12` | `comparison-two-col` | 5.6 白底 | 左右等宽对比（现状挑战深灰表头 vs 目标架构暖黑+红锚表头） |
| `13` | `four-pillars` | 5.6 白底 | 四大核心能力支柱并排卡片（01 红焦点 + 02–04 暖黑灰） |
| `14` | `split-narrative` | 5.6 白底 | 图文黄金分割（左深黑图框+华为线 A，右核心主张+3 要点） |
| `15` | `keynote-statement-dark` | 5.9 深黑 | 重磅观点 / 金句宣言居中展示页 |
| `16` | `climax-full-red-2.47` | 2.47 全红 | 全红反白高潮发布页（整套限用 1 页） |
| `17` | `kpi-dashboard-white` | 5.6 白底 | 4 格大数字 KPI 仪表盘 + 底部三列数据归因洞察 |
| `18` | `kpi-dashboard-dark-grey` | 5.8 深灰 | 4 格大数字 KPI 仪表盘（深灰大屏版） |
| `19` | `chart-bar-insights` | 5.6 白底 | 左侧内联 SVG 分组柱状图 + 右侧 3 张数据解读卡 |
| `20` | `chart-dual-analytics` | 5.6 白底 | 左右双图联动（双折线趋势图 + 横向占比条形图） |
| `21` | `table-3line` | 5.6 白底 | 咨询级三线商务表（`#231815` 表头 + 重点行左红锚线与红字） |
| `22` | `process-flow-4step` | 5.6 白底 | 四阶段递进推进流程（灰阶递进至红锚 + 底部交付物卡片） |
| `23` | `roadmap-quarterly` | 5.6 白底 | Q1–Q4 横向里程碑路线图（已完成/进行中/规划中三态进度轨） |
| `24` | `architecture-layered` | 5.6 白底 | L4–L1 全栈水平分层架构（L2 红框重点突破）+ 右侧安全/运维双支柱 |
| `25` | `matrix-2x2-strategy` | 5.6 白底 | 2×2 战略优先级四象限矩阵 + 右侧 XX/XX/XX 资源决策面板 |
| `26` | `pyramid-4tier` | 5.6 白底 | L1–L4 四层居中战略金字塔 + 水平连接线 + 右侧转化说明 |
| `27` | `case-study-split` | 5.6 白底 | 标杆案例展示（左深黑产品画框+双 KPI，右背景/方案/成效三段式） |
| `28` | `team-4col` | 5.6 白底 | 四列核心专家团队介绍（圆形灰阶头像位 + 底部领域徽章） |
| `29` | `back-cover-dark-black` | 5.7 深黑 | 深黑极简封底（竖版组合标 + 联系方式 + 版权） |
| `30` | `back-cover-white` | 5.6 白底 | 白底极简封底（1Z 双语联标 + 华为线 A + 联系方式） |
| `31` | `back-cover-legal` | 5.6 白底 | 对外正式交付法务与免责声明页（公司地址、QR 码位、密级勾选项） |
| `32` | `appendix-color-typography` | 5.6 白底 | 附录：VI V2.0 三阶色典与 2.58 系统字阶参考 |
| `33` | `appendix-illustration-imagery` | 5.6 白底 | 附录：2.48 背景灰度禁区矩阵、单线插画与配图红线 |
| `34` | `appendix-logo-kit` | 5.6 白底 | 附录：浅底/深底双面板全部 20 枚透明 PNG 标志全集 |
| `35` | `appendix-line-ab-ui-kit` | 5.6 白底 | 附录：华为线 A/B、状态徽章、双风格指标卡与流程箭头箱 |

### Style B · Classic Tech（`templates/classic-tech/example.html`，6 套核心版式）

| `data-slide` | `data-layout` | 画布风格 | 典型用途 |
|---|---|---|---|
| `01` | `classic-cover` | 封面 | 上部风光图 + 红色 L 角标 + 部门/作者/日期三行元信息 |
| `02` | `classic-toc` | 浅灰 `#EBEBEB` | 目录页（首章红色加大高亮） |
| `03` | `classic-summary` | 白底内容页 | 摘要页（单个通栏"分析结论"红标签块 + 宽松指标表/对比卡，禁蓝标签与 KPI 卡） |
| `04` | `classic-content-two-col` | 白底内容页 | 高密度技术内容页（挑战/目标双标签块 + 骑线围栏双栏卡片 + 数据表 + 面包屑） |
| `05` | `classic-toc-transition` | 浅灰 `#EBEBEB` | 章节过渡目录页（切换高亮当前章节） |
| `06` | `classic-closing` | 白底封底 | 左侧大号 `Thank you.` + 右侧愿景文案、版权与 Logo |
