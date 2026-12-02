# BATCH-P2-004 V0.3 · S1a 独立编码审核

| 项目 | 记录 |
|---|---|
| 结论 | **PASS**。A1–A3 均通过，审核范围限于 §8.1 静态内容与数值预览。 |
| 审核人／日期 | `general-purpose-10`，2026-11-29 |
| 依据 | `docs/tasks/BATCH-P2-004_内容层拼装与承诺对账.md` V0.3 §2.1–2.3.1、§5.2、§6.1、§8.1、§9 A1–A3。规格 blob `24f9ac19bd7ecf7f9f2c5f70dfb83d4c32915fb9`。 |
| 实现快照 | 基线 HEAD `8147f3b64fbffc8fa49988cd7e83459861f62586`。编码者确认临时反证已在 13:40 后还原并冻结。审核对象为下列三份未跟踪工作区文件，编码者确认的指纹与两次独立测试时读取的指纹一致。 |

| 文件 | 内容指纹 |
|---|---|
| `src/content/p2-project-content.ts` | `3c09ae64682b8e6fbe6fd16a653a8d50ccb95a37` |
| `src/content/p2-project-content-data.ts` | `9997986d02936cd66247b8aa1a9c3fe4db3df2ef` |
| `src/content/__tests__/p2-project-content.test.ts` | `b87792ad3d4b80e787916b82c0dbb49ad5e37c8e` |

## 1. 逐项核查

| 验收 | 判定与实现证据 | 对应定向用例（均在 `src/content/__tests__/p2-project-content.test.ts`） |
|---|---|---|
| A1 · 全量作者源、稳定 ID、档位、默认 C | **PASS**。72 条品类命名、120 条题材修饰、20 组双语任务标题和证据、12 条 A、20 条 B、1 条双语默认 C 与作者表逐项相符。任务 ID 唯一，工时为 4–6 整数点（4–6 设计人日）。A 统一为 `loop=pressure`，B 使用对应保守档。查询按固定六维顺序生成独立结果。`c:theme` 使用 `p2.content.theme.promiseC`，绑定当前 `theme:{settingId}`。读取模板和同语言任务标题后，赛车 × 日常的两个完整句分别为 `完成题材任务「日常可信度」`、`Complete the setting task “Everyday consistency”`。S1a 交付模板和绑定，组合渲染归 §8.2。见 `src/content/p2-project-content-data.ts:23`、`:122`、`:428`，`src/content/p2-project-content.ts:53`、`:80`、`:89`、`:102`。 | `A1 校验目录覆盖与双语作者表`（36–97，测试解析已冻结规格的作者表）；四条 `A1 独立双语作者锚点`（99–147，独立字面期望）；`A1 首作和工具研发解锁后的赛车承诺均可达三条`（149–177，通过上游定稿条件演算纸面 3/3）。 |
| A2 · 纯数值预览、合法中性与缺失区分 | **PASS**。基值 9/3/4/16/23/17 点对应标准产能人日，合计 72 仅作量级校验。核对 `conceptWork` 的 5+4、3、4、9+7、18+5、5+12 六个量级锚。四通道映射、五学科分摊、仅 `scope` 的 25% 叙事浪费、负偏移与小数均符合 §5.2。已知 `costBias={}` 在关闭时全零，开启时 `scope +5.75`、`art +4.50`、`qa +1.25`。省略及未知 ID 即使传 `true` 仍逐键显式为零。见 `src/content/p2-project-content.ts:106`、`:111`、`:115`、`:129` 和 `src/content/studio-concepts.ts:39`。 | `A2 六维共享基值逐键匹配`（184–187）；五条 `A2 六维与五学科有符号偏移`（189–205），以 ≤ `1e-6` 点逐键断言；两条 `A2 合法中性目录记录`（207–220）；两条 `A2 缺省或未知`（222–224）。 |
| A3 · 目录复用、验收依赖与存档不变 | **PASS**。内容和工作量预览均复用上游 `findTheme`，有效 ID 输出内容，缺省或未知题材、未知品类输出 `undefined`。真实立项获得有效题材后，读取及修改返回副本前后，`JSON.stringify(world.serialize())` 字符序列完全相同。规格登记的上游独立 PASS 为 `docs/review/IMPLEMENT-REVIEW-BATCH-P2-003-S1.md` §1–§3，已独立比对其列出的全部 11 个工作区文件指纹，其中 `themes.json` 为 `0b9e012d602897ee40f40a43b79e71ee78d399d4`、`themes.ts` 为 `5ad9752e9ff7f7160df1df7aab706a8524adf109`。上游正式报告记录 REC-03 实际立项、冻结蓝图、项目冷读、`Product.settingIds` 发售投影及冷读、未知拒绝、旧档缺省、年代锚前后 40 个真实立项验证。 | `A3 逐项消费已验收的上游题材目录`（228–240，指纹、20 记录的向量/年代/原始偏向/亲和及内容正例）；`A3 缺省或未知题材和未知品类没有内容，查询前后存档逐位相同`（242–263）。真实发售及未知命令拒绝分别见 `src/application/__tests__/rec03-project-creation.test.ts:123`、`:156`，旧档见 `src/infrastructure/__tests__/save.test.ts:126`，年代边界与项目冷读另见上游报告 §2。 |

## 2. 独立运行与反证

- 在仓库根目录执行 `npm test -- src/content/__tests__/p2-project-content.test.ts --reporter=verbose`，**1 文件、18/18 通过，真实退出 0**。测试前后三文件指纹一致。反证运行结束后，在无变体模式下再次运行同文件，**18/18 通过，退出 0**。
- 复跑上游 `themes.test.ts`、`rec03-project-creation.test.ts`、`integration.test.ts`、`p1-execution-boundaries.test.ts`、`save.test.ts`，**5 文件、50/50 通过，退出 0**。年代锚点的专项 40 组运行沿用上游报告的独立验收记录。
- 以 Vite SSR 只读载入生产入口，枚举 240 个有效组合，逐格确认仅有六维、题材任务和 A/B/C，并验证 480 条同语言默认 C 拼句。以展开后的独立公式核算全目录 20 题材 × 2 种叙事开关的六维和五学科偏移，40 组均在容差内，退出 0。这是审核枚举，S1b 的交叉导出另行验收。

采用 Vitest `startVitest` 的 Vite `enforce: 'pre'` 内存转换，分别选中 `p2-project-content.test.ts` 下列用例。转换只作用于当次进程，冻结文件内容全程保持同指纹。

| 内存变体（原值 → 变体） | 退出 | 精确失败原因 |
|---|---|---|
| `horror.workUnits` 5 → 4，`slice_of_life.workUnits` 4 → 5 | 1 | 两条 `A1 独立双语作者锚点` 对工时的断言分别报实际 4/期望 5 和实际 5/期望 4（第 138 行），其余两个锚点通过。 |
| `horror.loop` 双语修饰从「超自然规则 ／ Supernatural rules」改用 `sci_fi.loop`「科技设定自洽 ／ Consistent technology」 | 1 | `A1 独立双语作者锚点 puzzle × horror` 报双语修饰数组与期望不同（第 140 行）。 |
| `racing` 的 A 从 `loop=pressure` 改为 `scope=bespoke` | 1 | 赛车独立锚点报绑定不符（第 143 行），首作 3/3 用例实际只匹配两条（第 171 行）。 |
| 将查无记录的 ID 从 `undefined` 改成 `{ costBias: {} }` 参与公式 | 1 | `A2 缺省或未知 unknown-setting 即使开启浪费也逐键为零` 报 `scope=5.75`、`art=4.50`、`qa=1.25`，期望全为零（第 223 行）。 |

## 3. 交付边界

源码引用扫描中，S1a 入口只有本批定向测试调用，三个新增文件中没有交叉规则、标签、逐格导出或交叉 C。生产模块仅导入目录和作者表，并导出只读预览和文案查询。既有 UI、立项、运行状态、WP、六维计费与评分、发售和存档 schema 均不接该模块。工作区的并行变更按各自批次处理。

本报告的 PASS 对应上述指纹的 S1a。S1b 按 §8.2 继续独立完成交叉覆盖、优先级和组合导出验收，派发状态由主 AI 裁定。S4a 与 S6a 继续分别执行 §8.3 的运行接线及结算门禁。
