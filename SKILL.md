---
name: huawei-ascend-html-ppt
description: 生成华为/昇腾官方规范风格 HTML PPT（16:9，离线自包含，支持一键打印导出 PDF）。内置双模板体系：Style A（Executive VI V2.0 35 页高管/发布会母版）与 Style B（Classic Tech 高密度技术/架构评审汇报），并配备双色卡与单文件打包工具。
---

# Huawei & Ascend HTML PPT 统一设计 Skill

用纯离线 HTML/CSS/SVG 生成严格符合华为/昇腾视觉规范的 16:9（1280×720）演示文稿，支持浏览器直接演示与 Chrome 一键无边距打印导出 PDF。

## 1. 先选风格：Style A vs Style B

在动笔前，根据受众与信息密度选定唯一模板体系（**不要在同一套 deck 里混用两套色卡与版式**）：

| 维度 | Style A · Executive VI V2.0 (`templates/executive-v2/`) | Style B · Classic Tech (`templates/classic-tech/`) |
|---|---|---|
| **典型场景** | 高管汇报、战略复盘、客户提案、行业峰会/发布会、正式白皮书与对外交付 | 研发架构评审、模型/方案深度评测、项目里程碑周报、高密度工程技术分析 |
| **视觉体系** | 5.6 纯净白底 / 5.8 深灰沉稳 (`#2D2A29`) / 5.7·5.9 深黑 (`#161312`) / 2.47 全红高潮页 | 白底内容页 + 浅灰目录页 (`#EBEBEB`) + 顶部风光图封面 |
| **色卡规范** | `palettes/executive-v2.css`：`#C7000B` + 暖黑 `#231815` + 五阶中性灰，严格 1:9 红灰比 | `palettes/classic-tech.css`：严格 6 色图表色卡（`#C5C5C5`/`#929292`/`#666666`/`#E9002F`/`#C00000`/`#FBA000`） |
| **标志资产** | `assets/logos/`（21 枚官方透明 PNG：华为渐变、CBG 扁平、单色反白、昇腾纯英/双语/纯中、1Z 联标） | `assets/classic/huawei-logo.png` + `assets/classic/cover-bg.jpg` |
| **完整规范** | 必读 [references/style-guide-v2.md](references/style-guide-v2.md) | 必读 [references/style-guide-classic.md](references/style-guide-classic.md) |

色卡明细对照见 [references/color-palettes.md](references/color-palettes.md) 或直接打开交互式色典 `palettes/index.html`。

---

## 2. 核心设计铁律（两套风格通用）

1. **结论先行（Action Title + 金字塔叙事）**
   - 页标题即结论，尽量包含量化数字（如"集群综合效能提升 42%，单位 TCO 降低 28%"），杜绝"XX 介绍""XX 概览"类空标题。
   - 页面自上而下固定为：**判断/导读（页首结论条/标签块）→ 证据/明细（图表、架构图、对比表）→ 口径/来源脚注（页底）**。判断性结论绝不放页底。
2. **严格色卡纪律**
   - **Style A**：单页华为红 `#C7000B` 面积严控 ≤ 10%（1:9 红灰比）；1–4 序列图表只用红+灰阶，5–6 序列启用同色系酒红/红灰阶，6+ 序列再按序取 Priority 2 暖色 → Priority 3 冷色；2.47 全红反白高潮页整套限用 1 页；红线元素严格遵守 2.48 灰度禁区（禁用 40%–80% 中灰背景）。
   - **Style B**：除照片/结构图外，一切元素只允许使用 6 色图表色卡 + 黑白灰中性色，禁用蓝/绿/青等卡外色；琥珀 `#FBA000` 仅作色块/圆点/图表系列，不作小字文字色。
3. **反 AI 味与零多余装饰**
   - 严禁渐变炫光、大圆角彩卡、默认立体投影、emoji 图标、进度环等互联网模板装饰。
   - 摘要页（Style B）严禁蓝色标签块与大号 KPI 数字卡；关键数字进入表格或精简对比栏。
   - 一切视觉强调（红线、红字、红顶边、华为线 A/B）必须服务于信息焦点，而非纯装饰。
4. **1280×720 零溢出与页面饱满**
   - 每页固定 `<section class="slide">` 为 `1280px × 720px`（`overflow: hidden`）。
   - Style B 拒绝大片底部空白（单表页用 `table.hw.roomy` 撑满）；Style A 保持留白克制与对齐网格（左右 62px 边距，页头 111px，页脚 38px）。
5. **零外部 CDN · 纯离线运行**
   - 系统字体栈锁定 `"Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", Arial, sans-serif`（2.58 零缺字规范），图表优先使用内联 `<svg>`，禁止引用任何远程字体、图标库或 JS CDN。

---

## 3. 标准交付工作流

1. **选定风格并阅读对应规范**：
   - Style A → `references/style-guide-v2.md` + `templates/executive-v2/executive-v2.css`
   - Style B → `references/style-guide-classic.md` + `templates/classic-tech/huawei.css`
2. **编写 HTML 幻灯片**：开发期使用 `<link rel="stylesheet">` 引用对应模板 CSS，方便迭代。
3. **单文件自包含打包（交付必做）**：
   使用零依赖打包脚本将 CSS（含嵌套 `@import`）与所有本地图片（`<img>` 及 CSS `url()`）内联为单个 `.standalone.html`，确保拷贝到任意机器永不丢图丢样式：
   ```bash
   python3 scripts/bundle-single-file.py templates/executive-v2/index.html \
     -o templates/executive-v2/Huawei_Ascend_Executive_Template_16x9.standalone.html
   ```
4. **无头浏览器全页巡检（交付必做）**：
   用 Headless Chrome 检查每一页：
   - 无内容溢出（各容器 `scrollHeight <= clientHeight`、`scrollWidth <= clientWidth`）
   - 无裂图（所有 `<img>` 满足 `complete && naturalWidth > 0`）
   - 无控制台报错（Zero console/page errors）
   - 逐页截图目视核对排版、图表字号、Logo 与对比度，发现问题优先修正模板 CSS 令牌后再重打包。
5. **导出 PDF**：
   - Chrome 打开目标 HTML（或点击右上角 `Print / PDF`）→ 目标选择 **另存为 PDF** → 布局横向 / 勾选背景图形 / 边距无（CSS 已声明 `@page { size: 1280px 720px; margin: 0; }`，打印自动隐藏浏览工具条并输出一页一屏）。
   - 或命令行直出 PDF：
     ```bash
     "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
       --headless --disable-gpu --print-to-pdf=deck.pdf --no-pdf-header-footer \
       "file:///ABS/PATH/TO/deck.standalone.html"
     ```
