# 设计复审报告 — GDR-REVIEW-BRAND-NUMERIC-V3

| 项 | 值 |
|---|---|
| 复审对象 | `docs/design/口碑数值化补充规格_v1.0.md`（正文 v1.2，309 行） |
| 复审轮次 | 第三次（V3） |
| 复审依据 | GDR-REVIEW-BRAND-NUMERIC-V2 / REVISE_REQUIRED；主理人 P0-1 裁定与 P1-3/P1-4/P1-5 复审裁定；Owner 2026-11-28 D1/D2/D3（A/A/A） |
| 复审方式 | 亲读全文 + 逐条源码核实（不采信整改自述） |
| **结论** | **PASS_WITH_NOTES** |

**一句话结论**：P0-3、P1-3、P1-4、P1-5 四项阻塞全部关闭，且逐条经源码核实；仅余 9 条非阻塞备注（P2×6 / P3×3），其中 5 条必须写入编码任务书。是否置 READY 由主理人依 CODEBUDDY.md §13.8 决定。

---

## 一、上一轮四项阻塞的裁定

| 编号 | 等级 | 原问题（V2） | 裁定 | 核实要点 |
|---|---|---|---|---|
| P0-3 | P0 | 键位命名空间错配：`targetSegmentClaims` 是标签 id（`SEG-YOUTH`），`brandMemoryBySegment` 的键是消费者 id（`arcade_enthusiasts`），直传导致全 miss、读数恒 0 | **关闭 ✅** | §2.2 写死键位契约；§2.4 复用 `game-world.ts:1265` 同源映射；§5 #3 增「生产键位反证」用例 |
| P1-3 | P1 | 单客群口径自相矛盾：§2.2 的除零保护与 §5 #4 / §6 #2 的「照算」冲突 | **关闭 ✅** | §2.2、§5 #4、§6 #2 三处统一为「单客群 = 该客群 `carryover01`」，`hasHistory` 降级为仅提示层 |
| P1-4 | P1 | 必填字段的连带改写清单不全，typecheck 会大面积报错 | **关闭 ✅** | §4.4 列出领域/查询/应用/销量/呈现五层 + 7 处构造点，§7.4 复述并加「不得删既有反证断言」约束 |
| P1-5 | P1 | 旧档读路径错误依赖 `game-world.ts:1139` 重算补齐 | **关闭 ✅** | §2.3/§4.4/§6 #8 统一为读路径 `brandCarryover01 ?? 0`；并对 `:1139` 的 `??` 语义给出正确解释 |

### P0-3（决定性）— 关闭 ✅

- 契约层面：§2.2 明确 `consumerSegmentIds` 与 `bySegment` 的键**一律是消费者客群 id**，函数本身不做标签解析，映射责任上移到调用方。
- 实现层面：§2.4 给出的映射写法与 `src/application/mediators/game-world.ts:1265` 的 `legacySegmentIds` **逐字同源**（`map(REC03_SEGMENT_MAP[x])` + `filter(x !== undefined)` + `new Set`）。核实该行确为：`const legacySegmentIds = [...new Set(params.targetSegmentClaims.map((x) => REC03_SEGMENT_MAP[x]).filter((x): x is string => x !== undefined))]`，复用成立，不存在第二套映射。
- 反证层面：§5 #3 要求用**真实日结算写出的** `brandMemoryBySegment`（`:520` 的 `segmentId` 直接来自 `segmentIds`，均为消费者 id）走映射后断言 `> 0`。这条用例正面命中「测试假绿」的失效模式，是 V2 教训的正确吸收。
- 残留风险已降级为备注 N1（提示层与测试夹具仍用标签 id），不影响数值层契约。

### P1-3 — 关闭 ✅

- §2.2「单客群照算（P1-3）」、§5 #4 用例名 `'single consumer segment still yields its carryover not zero'`、§6 #2 三处表述一致，无第二口径。
- `hasHistory` 只保留「记忆表键数 ≥ 2」的提示层语义，与数值层解耦；`brandHintForSecondGame` 现有实现（`concept-brand-hint.ts:28-29`）确为 `entries.length < 2 → hasHistory:false`，与本规格不冲突。
- 边界闭环：空数组 → `average01=0`（§6 #6），单元素 → 该值（§6 #2），两者不再互相覆盖。

### P1-4 — 关闭 ✅

- §4.4 的清单覆盖五层：领域接口（`EstimationInput`、`MarketFitChannel`）、查询层（新文件）、应用层（两处注入）、销量侧（`memoryAverage` 来源）、呈现层（三处 UI）。
- 构造点清点为 7 处，均可核实（详见§五证据表）：`delivery-gate-context.ts:365`（`marketFit` 在 `:395`）、`product-completeness-fixtures.ts:81`、三份 `product-completeness-*.test.ts`、`concept-progression.test.ts:52`、`concept-editor-readout.test.tsx:164-189`。
- 附带约束「改写须区分渲染纯性与重算变化，不得删除既有反证断言」写进 §7.4，避免了「为过编译而删断言」的降级路径。
- 需修正的机制描述见备注 N2（该 UI 测试是类型断言，不会因必填字段报错）。

### P1-5 — 关闭 ✅

- 事实核实：`game-world.ts:1139` 为 `estimates: saved.snapshot.estimates ?? estimateFourChannels(...)`，仅当整个 `estimates` 为 `null` 才重算；而 `lockVersion` 场景快照必然携带 `estimates`，故 `??` 右侧不触发。V1.1 的「按 `:1139` 重算补齐」判断确属错误，本稿删除正确。
- 兜底规则统一为读路径 `brandCarryover01 ?? 0`，并在 §6 #8 给出「旧快照非空但字段 `undefined` → 显示 0、不抛错」的完整边界。
- 与 §4.4「不升 `SAVE_SCHEMA_VERSION`、不新增顶层字段」自洽：`EstimateBundle` 经 `rec03Snapshots` 由 `serialize()` 透传（`game-world.ts:3366`），`worldStateSchema` 为 `.passthrough()`（`save-schema.ts:272`），新增派生字段随快照落盘但不构成 schema 变更——这一链路本稿描述准确。

---

## 二、五项重点核查

### 核查 1：键位链路端到端一致性 — 通过（附 1 条 P2）

链路已闭合为单一路径：`targetSegmentClaims`（标签）→ `REC03_SEGMENT_MAP`（`rec03-content.ts:30-33`，5 条映射）→ 消费者 id 去重 → `brandCarryoverForSecondGame` → `MarketFitChannel.brandCarryoverBySegment`（键仍为消费者 id）→ UI 用 `segments` 列表的 `id→contentName` 反查（§2.2 末条）。

- 核实 `REC03_SEGMENT_MAP` 实际 5 条：`SEG-HARDCORE→pc_gamers`、`SEG-COMPETITIVE→online_gamers`、`SEG-STRATEGY_FAN→pc_gamers`、`SEG-MASS_MARKET→home_players`、`SEG-YOUTH→arcade_enthusiasts`；多标签映射到同一消费者 id 的合并由 `new Set` 承担，写法正确。
- 核实 `REC03_DEFAULT_CONSUMER_TO_TAG` 仅 `arcade_enthusiasts→SEG-YOUTH` 一条，本稿「不完整、不得用作反查主路径」的判断属实，UI 以 `segments` 为准的决定正确。
- 残留：提示层 `brandHintForSecondGame` 对键**不做校验**，其现有测试夹具用标签 id（见备注 N1）。

### 核查 2：必填字段与连带构造点 — 通过（附 2 条备注）

- `MarketFitChannel` 现定义为 `types.ts:349-358`，字段位置与规格标注逐行吻合（`positioningFit:351`、`positioningFitBand:352`、`genreFit:353`、`uspSupported:355`、`noveltyNote:356`、`contentVolumeBand:357`）。
- `EstimationInput` 现为 `product-blueprint-estimation.ts:33-44`，无 `brandCarryover`，新增可选入参不破坏既有调用。
- 必填 vs 可选的论证（类型层面保证非 `undefined`，使 §5 #1 的 `.toFixed` 与夹逼可成立）站得住；代价是构造点全部要补值，本稿已列全。
- `delivery-gate-context.ts:365/395` 经核实精确命中；`product-completeness-fixtures.ts:81` 亦为直接类型标注的 `const marketFit: MarketFitChannel = {`，必填后会报错，列入清单正确。

### 核查 3：旧档读路径与快照透传 — 通过

- 已核实 `types.ts:274`：`estimates: EstimateBundle | null`；`save-schema.ts:272` 的 `.passthrough()` 允许未知键透传。
- 结论「`brandCarryover01` 会进存档 JSON，但不构成 schema 变更」成立；「读档渲染必须 `?? 0`」是唯一安全解。
- 「restore 时重算补字段」作为备选被允许，但 §7.2 #4 明确由编码择一且须满足 §5 #9，未留双口径。

### 核查 4：数值等价与量纲 — 通过

- 结算侧现状核实：`market-simulation-service.ts:355` 为 `segmentIds.map(id => company?.brandMemoryBySegment?.[id] ?? 0)`，`:356` 取算术均值，`:372` 为 `Math.max(0, Math.min(1, ((brand ?? 10) * 0.7 + memoryAverage * 0.3) / 100))`。
- 换成 `brandCarryoverForSecondGame` 后 `average01 × 100` 与之在「全部记忆值有限且 ∈[0,100]」时逐位等价——论证成立，且 `:372` 逐字不动的承诺可核。
- 生产写入侧核实：`:516` 每日 `×0.995` 衰减，`:521` `signal = (sold/addressable) × (quality/100) × 8`，`:522` 夹逼 `[0,100]`。故正常路径下记忆值天然落在 `[0,100]`，等价条件在真实数据下恒满足；NaN/越界只会来自外部篡改，新函数的夹逼属改善。
- 量纲自检表（§2.5）四行全部与源码一致：`company.brand` 为 `0-100`、默认 10（`company.ts:16,84`）；`attractionExponents.brand = 0.05`（`demand-pool.ts:106`）。

### 核查 5：验收口径可落到测试 — 通过（附 2 条备注）

- §5 十三条逐条挂到 `文件:用例名`，符合 §13.5。测试分层正确：重算断言下沉 `application` 层（`brand-carryover.test.ts` / `concept-progression.test.ts`），UI 层只测「显示 + 夹逼 + 不崩」——这一点直接回应了 V2 中「UI 组件测不出随口碑变化」的结构性问题。
- 反证方向双向：既测「无历史 → 0、不显示中性分」（#5），也测「有真实结算记忆 → 非 0」（#3），符合 §13.3 的双向要求。
- 现存/新建标注与实际文件系统一致：`src/application/queries/` 下确无 `brand-carryover.ts`；`src/application/__tests__/` 下确无 `brand-carryover.test.ts`；`src/ui/__tests__/` 下确无 `product-detail-copy.test.tsx`（现有为 `p10-sales-page.test.tsx` / `p12-review-page.test.tsx`），标注「待建」属实。
- 缺口：§6 #7「全部标签无映射 → UI 须标注『无可映射客群』」在 §5 无对应用例（见备注 N3）。

---

## 三、体验四问

| # | 问 | 结论 |
|---|---|---|
| 1 | 目标是否明确 | **成立**：规格把「口碑进数值」限定为 `marketFit` 内并列派生值，不改 Jaccard/cosine/`brand01` 本体；「预计 / 实际」双标签与三类归因条件（§3.3）均有字段级依据，玩家可知「这个数从哪来、为什么和预计不同」 |
| 2 | 循环是否有趣 | **NOT_VERIFIED**：本轮仍为数值层规格，真人试玩按 §7.1 #6 推迟；「读延续度 → 换玩法/画风方向 → 看下一款读数」的闭环在设计层成立，但未实测，不作阶段通过依据 |
| 3 | 不同选择是否产生不同结果 | **成立**：同一 `brandMemoryBySegment` 不同值 → 不同 `carryover01`（§5 #2）；冷读档后仍可复现且免疫会话缓存篡改（§5 #8 新增用例）；`positioningFit`/`genreFit`/band 保持不变有独立断言，防止「什么都变」的伪差异 |
| 4 | 是否避免沦为数据展示模拟器 | **有条件成立**：本稿在数值层把口碑真正接入结算（`brand01` 的 30% 权重），比 V3 呈现层方案更实；同时 §3.4-2 强制要求 strongest/weakest 方向性建议（换 `loop`/`art`/`music`/`effects`），玩家有具体可执行动作。边界须如实记录：① 延续度是「记忆信号」不是评分，不构成销量承诺；② 真人是否因此改变决策未实测；③ 赢家恒赢风险只观测不设阈值（§5 #13） |

判定说明：第 4 问不给「无条件成立」，因为「有数值」不等于「有决策乐趣」；成立仅成立于「数值真实变化 + 方向性建议可执行 + 差异可归因」三条可核实证据之上。第 2 问继续 NOT_VERIFIED，按 CODEBUDDY.md §4 不得当通过使用。

---

## 四、备注项（9 条，均不阻塞）

| # | 等级 | 备注 | 是否写入编码任务书 |
|---|---|---|---|
| N1 | P2 | **提示层与测试夹具仍用标签 id**。`brandHintForSecondGame`（`concept-brand-hint.ts:28`）对记忆表键不做校验、原样返回；`concept-progression.test.ts:52/60/72/86/97` 与 `concept-editor-readout.test.tsx:176-181` 均以 `'SEG-YOUTH'/'SEG-HARDCORE'` 为键。生产侧 `brandMemoryBySegment` 的键是消费者 id（`:520`），两套键并存会让「提示层测试绿、生产错位」。§5 #8 改写该测试时须同步把夹具键换成消费者 id。 | **必须** |
| N2 | P2 | **`concept-editor-readout.test.tsx:164-189` 的改动理由被写错机制**。该用例的 bundle 是 `as unknown as EstimateBundle`，加必填字段**不会**触发 typecheck；真实风险是运行时 `estimates.marketFit.brandCarryover01` 为 `undefined` → `:165` 的 `.toFixed` 抛错。任务书须写明「改这条是为运行时兜底，不是为过编译」。 | **必须** |
| N3 | P2 | **§6 #7 零覆盖**。规则要求「全部标签无映射 → UI 标注『无可映射客群』而非静默显示 0」，但 §5 十三条无对应用例。按 §13.2「零测试覆盖 = 漏实现」，须补 1 条（建议 `brand-carryover.test.ts::'unmapped claims yield empty ids and explicit no-mapped-segment copy'`）。 | **必须** |
| N4 | P2 | **§5 #12 的用例已存在**。`concept-progression.test.ts:91` 已有 `'product level reputation band is not used as segment criterion'`，规格标「待确认已落」。任务书须写明「复用、不新建、不改语义」，避免编码者另建同名用例造成重复覆盖。 | **必须** |
| N5 | P2 | **`concept-editor.tsx:164` 的展示门控会吞掉新字段**。现条件为 `genreFit > 0 \|\| positioningFit > 0`，否则渲染「暂无可比数据」。若某款 `positioningFit`/`genreFit` 均为 0 但 `brandCarryover01 > 0`，新读数不会显示。任务书须明确：延续度展示**不得**挂在该门控内，或门控条件须加入 `brandCarryover01 > 0`。 | **必须** |
| N6 | P3 | **`delivery-gate-context.ts:365` 的 `EstimateBundle` 是占位值**（`positioningFit:0`、`genreFit:0`），补 `brandCarryover01:0` 语义一致。建议任务书注明「占位估算」，防止后续把该处读数当真实值引用。 | 建议 |
| N7 | P3 | **数值等价无断言**。§5 #7 只测「记忆高/低改变结算件数」，未测「有限值下 `average01×100` 与原 `memoryAverage` 逐位相等」。建议加一条等价断言，防止统一来源时引入隐性回归（该项可留待编码审核复核）。 | 建议 |
| N8 | P3 | **观测用例无落盘出口**。§5 #13 只断言差值可计算，数据不进存档、不进日志，无法直接用于后续校准。须在用例注释写明「非阈值、仅供人工观测」，避免被当作校准数据源。 | 否 |
| N9 | P3 | **§2.7 的 S3 引用悬空**（「v0.1 讨论稿未落盘，待核实」）。建议改为「未采纳，无存档依据可引」，防止后续决策记录引用不存在的文档。 | 否 |

**必须写入编码任务书：N1、N2、N3、N4、N5（5 条）；建议写入：N6、N7；仅登记：N8、N9。**

---

## 五、证据核实表

> 逐条打开源码核对，不采信规格自述。「结果」列只标事实，不标评价。

| # | 规格声称 | 源码实际 | 结果 |
|---|---|---|---|
| 1 | `REC03_SEGMENT_MAP` 在 `rec03-content.ts:30-33` | `src/content/rec03-content.ts:30-34`，5 条映射，定义与内容一致 | ✅ |
| 2 | `REC03_DEFAULT_CONSUMER_TO_TAG` 仅 1 条 | `:35`，仅 `arcade_enthusiasts→SEG-YOUTH` | ✅ |
| 3 | `brandMemoryBySegment` 为可选 `Record<string, number>` | `save-schema.ts:78`；实体 `company.ts:18` | ✅ |
| 4 | 记忆写入键为消费者 id | `market-simulation-service.ts:520-522`，`segmentId` 源自 `segmentIds`（消费者 id） | ✅ |
| 5 | 衰减 `×0.995/日`、夹逼 `[0,100]` | `:516` 衰减；`:522` `Math.max(0, Math.min(100, ...))` | ✅ |
| 6 | `signal=(sold/addressable)×(quality/100)×8` | `:521` 逐字一致 | ✅ |
| 7 | `memoryAverage` 在 `:355-356`，`brand01` 在 `:372` | `:355` 取值、`:356` 均值、`:372` 公式（含 `?? 10`、`×0.7/×0.3`） | ✅ |
| 8 | `attractionExponents.brand = 0.05`（`demand-pool.ts:106`） | `src/simulation/services/demand-pool.ts:106` `brand: 0.05` | ✅ |
| 9 | `company.brand` 0–100、默认 10（`company.ts:16,84`） | `src/domain/entities/company.ts:16` 注释 `// 0-100`；`:84` `brand: params.brand ?? 10` | ✅ |
| 10 | `MarketFitChannel` 在 `types.ts:349-358` | `src/domain/entities/product-blueprint/types.ts:349-358`，字段行号逐一吻合 | ✅ |
| 11 | `EstimationInput` 在 `:33-44` | `product-blueprint-estimation.ts:33-44`，确无 `brandCarryover` | ✅ |
| 12 | Jaccard 在 `:243-244`、cosine 在 `:254` | `:243` 赋值、`:244` 分档；`:254` `cosine(...)` | ✅ |
| 13 | `estimateFourChannels` 在 `:296-302` | 函数体返回值位于 `:296-302` 区间 | ✅ |
| 14 | 读档重算 `game-world.ts:1139`、`targetTags` `:1141` | `src/application/mediators/game-world.ts:1139` `?? estimateFourChannels`；`:1141` `targetTags = [...new Set(params.targetSegmentClaims)]` | ✅ |
| 15 | 玩家公司取 `:1162` | `:1162` `this.getPlayerCompany()?.researchCompletionDays` | ✅ |
| 16 | 立项注入点 `:1201` | `:1201` `const estimates = estimateFourChannels({...})` | ✅ |
| 17 | 同源映射 `:1265` | `:1265` `legacySegmentIds`，写法与 §2.4 完全一致 | ✅ |
| 18 | `rec03Snapshots` 透传（`game-world.ts:3366`） | `:3366` `rec03Snapshots: Array.from(this.rec03Snapshots.entries())` | ✅ |
| 19 | `Estimates` 为 `EstimateBundle \| null`（`types.ts:274`） | `:274` 一致 | ✅ |
| 20 | `worldStateSchema` `.passthrough()` | `save-schema.ts:272`；另有 48/69/106/120/175/286/302/336 多处 | ✅ |
| 21 | `SAVE_SCHEMA_VERSION` 仍为 3（`:21`） | `:21` `export const SAVE_SCHEMA_VERSION = 3` | ✅ |
| 22 | `latestMarketFeedback` `:261-270`、`bySegment` `:269` | `:261-270` 一致，`:269` `bySegment` | ✅ |
| 23 | 连带构造点 `delivery-gate-context.ts:365/395` | `:365` `const estimates: EstimateBundle = {`；`:395` `marketFit: {` | ✅ |
| 24 | `product-completeness-fixtures.ts:81` | `:81` `const marketFit: MarketFitChannel = {` | ✅ |
| 25 | `concept-editor.tsx:163-166` 仅渲染三个 band | `src/ui/components/concept-editor.tsx:163-166`，`:165` `genreFit.toFixed(2)` | ✅ |
| 26 | `review.tsx:59-60` 会话缓存 fallback | `src/ui/pages/review.tsx:59-60` `latestMarketFeedback ?? getLatestDemandFeedback` | ✅ |
| 27 | `product-detail.tsx:107` 顺序相反 | `:107` `getLatestDemandFeedback(...) ?? product.latestMarketFeedback` | ✅ |
| 28 | 详情页无 `bySegment` 展示，`:368` 是合计行 | `:368` 仅 `feedback.soldUnits`；全文件无 `bySegment` | ✅ |
| 29 | 既有提示 tie-break 在 `concept-brand-hint.ts:32-42` | `:32-35` 按值降序、同值 `localeCompare`；`:29` 键数 <2 判无历史 | ✅ |
| 30 | §5 #12 用例「待确认已落」 | `concept-progression.test.ts:91` 已存在 | ✅（已落，见 N4） |
| 31 | §4.4 称 UI 测试因必填字段 typecheck 报错 | 该用例为 `as unknown as EstimateBundle` 断言，不会报错 | ⚠️（机制描述不准，见 N2） |
| 32 | `brand-carryover.ts` / `brand-carryover.test.ts` / `product-detail-copy.test.tsx` 为新建 | 三者在工作区均不存在，标注「新建/待建」属实 | ✅ |

统计：32 条核实，31 条完全一致，1 条机制描述不准（不影响结论，已转 N2）。

---

## 六、边界声明

本复审仅审**设计文档**（`docs/design/口碑数值化补充规格_v1.0.md` 正文 v1.2），不审代码实现、不评判既有实现质量；未修改任何规格、未改动他人文档、未写代码。

本报告为**书面审核结论**，用于满足 CODEBUDDY.md §13.8 硬性要求 1（置 READY 前须有 `GDR-REVIEW-*` 落档）。结论 **PASS_WITH_NOTES**，9 条备注均为非阻塞；我不宣布任务 CLOSED，不建议直接派发编码。

是否置 READY、是否书面接受 P2/P3 备注、是否派发编码、编码后是否另需编码审核复审，均由主理人依 §13.8 决定。本报告不代为决定，也不构成对体验面的通过判断（体验面仍为 NOT_VERIFIED，按 §4 不得当作通过使用）。
