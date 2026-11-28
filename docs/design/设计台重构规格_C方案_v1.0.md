# TASK-CONCEPT-REDESIGN-C-001 设计台重构规格（C 方案）

| 项 | 值 |
|---|---|
| 任务编号 | TASK-CONCEPT-REDESIGN-C-001 |
| 版本 | **v1.2**（由 v1.1 按第二轮 GDR 整改要求修订；文件名保持 v1.0 不变） |
| 状态 | **方向经 Owner 裁定；设计审核尚未进行，本稿为设计产出，非 READY** |
| 作者 | 文策渊（设计代理） |
| 裁定日期 | 2026-11-28 |
| 修订依据 | **GDR-REVIEW-CONCEPT-C-V1 / REVISE_REQUIRED / 2026-11-28** |
| 复审依据 | **GDR-REVIEW-CONCEPT-C-V2 / REVISE_REQUIRED / 2026-11-28** |
| 代码基线 | `handoff/2026-11-28`（`f76a505`，含游戏设计台） |
| 权威引用 | `docs/design/游戏编辑器设计方案.md`；`src/ui/components/concept-editor.tsx`；`src/ui/components/concept-prototype.tsx`；`src/domain/value-objects/product-blueprint-estimation.ts`；`src/content/studio-concepts.ts`；`src/infrastructure/storage/save-schema.ts`；`src/domain/entities/studio-concept.ts`；`src/simulation/services/market-simulation-service.ts`；`src/application/queries/product-feedback.ts`；`docs/tasks/REC-06_口碑与销量归因契约.md` |

> 状态声明：本稿为 v1.1 经第二轮独立设计审核判 `REVISE_REQUIRED` 后的整改版，仅完成 R1/R2 与三项非阻塞备注修正，**尚未经第三次复审**。按 CODEBUDDY.md §12/§13.8，本稿**不得置 READY、不得派发编码**；是否再次送审、是否置 READY 由主理人决定。

---

## §1 背景与现状

`f76a505` 已把设计台接入「新建项目」：格斗（`duel`）、射击（`shooter`）、益智（`puzzle`）三个样机入口，共用一套工作台。现状可归纳为三处：

1. **预期评分形态未定**：右栏反馈只呈现 `conceptWork` 的五岗位基础工作量与 A/B 差值，领域层 `EstimateBundle` 已有四通道估算，但两者未建立清晰的呈现契约，存在被追加「1–10 设计期预估分」或综合分的压力。
2. **六维选项无差别暴露**：`concept-editor.tsx` 已把 `loop/art/music/effects` 定义为核心（`primaryOptions`）、`scope/soundtrack` 定义为高级（`advancedOptions` 折叠区），但定稿无解锁条件约束，`conceptRequirements` 只提示工具与平台条件，未与产品进度、城市派生挂钩。
3. **样机仍像「要打赢的小游戏」**：`concept-prototype.tsx` 用 `turn % 3 === 1`（对手起手）、`turn % 4 === 3`（射击掉血）做隐藏节拍，`data-pose` 亦由 `turn % 3` 推导；`playDemo` 默认序列以 `hits >= 3` 为结束条件，部分配置下命中数为 0，玩家看不到反馈。

C 方案针对这三处分别给出裁定后的规格（§3/§4/§5），其余部分保持现状，不扩大首发范围。v1.1 按 GDR 的 B1–B4 补测试可验收性、口碑呈现层契约、解锁工程接口与异常边界；其中口碑缺口经 Owner 裁定纳入本轮（见 §3.5 与已裁定决策记录第 4 条）。v1.2 按第二轮审核 R1/R2 把口碑判据改为**现存字段的相对比较**（放弃不存在的客群级绝对评价分），补「口碑信号 → 设计维度」方向性映射，并修正三项非阻塞备注。

---

## §2 设计支柱与范围

| 支柱 | 表述 | 反模式（发现即标注） |
|---|---|---|
| P1 预览优先，不承诺 | 样机是「能看、能听、能试」的预览，不构成对成品质量的承诺 | 把样机胜负当作品质信号 |
| P2 四通道并列，无综合分 | 延续 `EstimateBundle` 红线：并列、不归一、不加总 | 1–10 预估分、综合分字段、单一排序 |
| P3 派生自既有存档，不新增字段 | 解锁条件与口碑提示均从现存存档字段实时派生 | 为解锁/提示新增存档字段或提升 `SAVE_SCHEMA_VERSION` |

**范围内**：右栏读数呈现规则（§3，含 §3.5 口碑呈现层契约）、高级 2 维解锁规则（§4）、样机降级为预览（§5）、各口径可测性（§6）。
**非范围**：`spec/` 冻结规格正文、领域四通道公式本体（含 `marketFit` / `estimateFourChannels`）、`SAVE_SCHEMA_VERSION`、其他品类样机、真人体验验证组织、REC-06 正文。

---

## §3 预期评分形态 【已裁定】

> **裁定结论（2026-11-28）**：四通道并列估计，无单一总分。维持现有 `EstimateBundle` 红线，不给 1–10 设计期预估分，不新增综合分字段，不碰冻结规格。v0.1 §3 的五读数方案照准。

### 3.1 权威数据层

权威数据仍是 `estimateFourChannels()` 返回的 `EstimateBundle`，四个通道**互不合成**：

| 通道 | 关键输出 | 变量/单位说明 |
|---|---|---|
| ① `workUnits` | `byDiscipline`（design/code/art/audio/qa）、`total`、`ranges`、`drivers` | 岗位工作量，单位＝工作量点；区间 `low = max(0, mid×(1−Δ))`，`high = mid×(1+Δ)`，Δ 由 `tuning.uncertaintyDelta` 注入 |
| ② `skillDemand` | `byDiscipline`、`total`、`peakFraction` | `S_d = W_d / k_peakEfficiency[d]`；`peakFraction[d] = S_d / ΣS`（ΣS=0 时为 0） |
| ③ `techRisk` | `gates`、`unsatisfied`、`rTech`、`rSynergy`、`rScope`、`maxRisk`、`riskLevel` | `riskLevel` 只是 `max` 分级（LOW/MEDIUM/HIGH），三子风险仍分别输出，非加权和 |
| ④ `marketFit` | `affinity`、`positioningFit(Band)`、`genreFit`、`uspSupported`、`contentVolumeBand`、`noveltyNote` | 吸引力画像；`positioningFit = Jaccard(C,S)`，`genreFit = cosine(typeAffinity, domainDistribution)`；**不含销量/评分/uspCredibility** |

引用自 D-01 §6 与 `product-blueprint-estimation.ts`，本稿**不改公式本体**。

### 3.2 五读数（设计台右栏并列呈现）

严格区分：**四个评分通道来自 `EstimateBundle`；第五项是上下文提示，不是评分通道**。五者并列呈现，彼此不求和、不归一、不排序出总分：

| 读数 | 来源通道 | 呈现要点 |
|---|---|---|
| 读数① 工作量 | `workUnits`（评分通道①） | 五岗位 `byDiscipline` + `ranges` 区间 + 前三大 `drivers`；标「预计」不标「得分」 |
| 读数② 技能负载 | `skillDemand`（评分通道②） | 五岗位 `byDiscipline` + `peakFraction`（瓶颈占比），与项目执行面板 `burden_d` 口径并列标注 |
| 读数③ 技术门槛与风险 | `techRisk`（评分通道③） | `unsatisfied` 门槛清单 + 三子风险 + `riskLevel` 分级；分级旁注明「取最高，非加权」；空门槛按 §3.4 #4 遮罩 |
| 读数④ 市场吸引力画像 | `marketFit`（评分通道④） | `positioningFitBand`/`genreFit`/`uspSupported`/`contentVolumeBand`；`noveltyNote` 仅作提示；口碑方向提示叠加见 §3.5 |
| 读数⑤ 受众与地区偏好 | `audience` / `marketPreference` 上下文 | **上下文提示，非评分通道**；不进任何数值、不预测销量；口碑方向提示叠加见 §3.5 |

> 命名口径：对外统一说「四个评分通道 + 一项上下文提示」，内部沿用 v0.1「五读数」作呈现层术语；不得据「五读数」推导出第五个评分通道或第五种分数。

### 3.3 红线（继承，不得突破）

- 不存在 `compositeScore` / `designValue` / `score` 字段；不给 1–10 设计期预估分。
- 不新增综合分字段、不新增存档字段、不触碰 `spec/` 冻结规格正文、**不改 `marketFit` / `estimateFourChannels` 公式本体**。
- 读数只读呈现 `EstimateBundle` 与现存存档派生提示，不得回写领域公式或触发任何评分、账本、存档写入。
- §3.5 的口碑提示属**呈现层**；任何把它写进 `marketFit` 数值的改动，均须走「需 Owner 单独审批的公式变更」，不得据本规格视为既定范围。

### 3.4 边缘情况

1. **零向量**：`M_active = ∅` 时 `workUnits.total=0`、`genreFit=0`、`positioningFit=0`（`|C∪S|=0 ⇒ 0`）；右栏显示「暂无可比数据」，不得显示 0 分。
2. **受众缺键**：`audienceAffinity` 缺键一律按 0（`X-5`）；读数⑤ 显示「请选择受众」，不推断权重。
3. **除零边界**：`cosine` 零范数返回 0；`ΣS=0` 时 `peakFraction` 全 0；`synergy` 在 `tags.total=0` 时取 0。
4. **门槛集合为空 → 呈现层遮罩**：`estimateTechRisk()` 汇总后的 `uniqueGates` 为空时（含 `platformTechStandards=[]`、模块与选项无 `techGates`、**以及 `tuning.perspectiveGate` / `tuning.structureGate` 注入后仍为空**，见 `product-blueprint-estimation.ts:176-177`），读数③ 的仪表盘显示「无门槛数据」，**不显示 LOW/MEDIUM/HIGH 任何分级**。这是呈现层遮罩规则：领域层 `riskLevel` 仍按 `max(rTech,rSynergy,rScope)` 原公式计算并返回（不改公式本体），仅在去重后门槛全集为空时由 UI 屏蔽分级文案，避免把「无数据」误读为「低风险」。
5. **读档读数来源（R2 风险）**：`game-world.ts:1139` 的 `snapshotRef` 分支以 `archetype: null`、`capabilities: {}`、`platformTechStandards: []`、`synergyPenaltySum: 0` 重算四通道，读档读数可能与立项当次不同。口径约定：数值读数沿用 D-01 §4.12「锁定当时 / 当前」并列标注，快照 `estimates` 为锁定档案值、重算值为执行期当前值，二者不互相覆盖；§3.5 的口碑提示每次从存档字段即时派生，不依赖该重算结果。

### 3.5 第一款口碑进入第二款的呈现层契约 【Owner 裁定纳入本轮】

> **裁定**：Owner 2026-11-28 裁定口碑缺口纳入本轮，闭环要求「冷读档后第一款口碑仍能改变第二款读数提示」必须成立。原 §7 第 1 项「待核实」据此关闭，转入本节为既定范围。

#### 3.5.1 硬约束（与 §3.3 红线一致）

1. **不改公式本体**：不修改 `estimateMarketFit()` / `estimateFourChannels()`，不改 `spec/` 冻结规格，不新增综合分字段，不新增存档字段。口碑只进呈现层。
2. **只读现存存档字段**：数据源为 `company.brandMemoryBySegment`（`save-schema.ts:78`）、产品 `latestMarketFeedback`（`save-schema.ts:261`）、以及 `products[]` 中本公司已上市产品记录（含 `status`、`launchDay`、`salesByPeriod`）。不得读会话缓存——P7 与审核均指出复盘页市场归因当前读会话缓存，冷读档会失效；本闭环以 `parseSave()` 后的 `WorldState` 为唯一输入。
3. **方向性提示定位**：不是销量预测、不是评分加成、不写入任何数值通道、不触发账本或存档写入。

#### 3.5.2 判据：现存字段的相对比较（v1.2 重写，R1）

> 已删除 v1.1 的「有效评价分 <50 / 50–<75 / ≥75」客群档位口径——存档中没有分客群的 0–100 有效评价分，该判据不可验证。

- **主判据：`brandMemoryBySegment` 的客群间相对排序**。派生纯函数（入参全部来自 `parseSave()` 后的 `WorldState`）：
  `brandHintForSecondGame(company, products, dayIndex) → { bySegment: Record<segmentId, { memory: number; rank: 'strongest'|'middle'|'weakest' }>, hasHistory: boolean }`
  - 字段来源：`company.brandMemoryBySegment`（`save-schema.ts:78`，`z.record(z.string(), z.number()).optional()`）；写入方为 `market-simulation-service.ts:515-525`，逐客群按
    `signal = (soldUnits / addressableUnits) × (finalQualityScore / 100) × 8` 累加，并每日乘 `0.995` 衰减、夹到 `[0,100]`。
  - **量纲**：约为 `0–8 × 售罄率 × 质量`。因此**不设绝对阈值、不判「正/负」**，只在同一公司同一时点按 `memory` 值对各客群排序：最大＝记忆最强（`strongest`）、最小＝最弱（`weakest`）、其余＝中间（`middle`）。相对序关系自动消解量纲歧义，且天然区分客群。
  - 无历史：`brandMemoryBySegment` 缺省或客群键数 `< 2` 时 `hasHistory = false`，不显示强弱提示（单一客群无法做相对排序）。
- **辅助信号（可选，仅作上下文，不参与排序）**：`latestMarketFeedback.bySegment`（`save-schema.ts:269`）每个客群只有 `addressableUnits` / `soldUnits` 件数（`save-schema.ts:261-270`），可提示「最近一期该客群是否有成交（`soldUnits > 0`）」；**件数不是记忆量纲，不得据此判强弱**，也不得与 `brandMemoryBySegment` 混算。
- **明确不引用的字段**：`estimateMediaReception()`（`product-feedback.ts:15-22`）返回的 `ReputationBand` 是**产品级单一分数**（由 `computeReviewLift(reviewScore, finalQualityScore)` 得到，<50 / <75 / ≥75 三档），**不区分客群**；`reviewScore` / `finalQualityScore` 虽在产品实体（`product.ts:36-37`）存在，但 `productSchema` 未显式声明，仅靠 `save-schema.ts:272` 的 `.passthrough()` 留存。故二者均**不作为客群提示判据**，本规格客群提示不使用任何产品级评价分。
- 不消费会话缓存中的需求池切片；历史归因缺失时只影响提示文案，不影响数值读数。

#### 3.5.3 口碑信号 → 设计维度的最小映射（R2，方向性建议）

> 玩家看到「某客群记忆最强/最弱」后必须知道下一步能做什么。以下为**方向性建议，不是数值承诺**：只给「延续 / 改变什么维度、往哪个方向试」，不指定取值、不保证效果（见 §7 第 1 项风险）。

| 信号 | 提示文案 | 可调整维度与方向（方向性） |
|---|---|---|
| 记忆最强客群（`strongest`） | 「第一款在 {客群} 的记忆最强，可延续其偏好的玩法方向与客群定位。」 | 建议**延续**：`loop` 保持同方向的核心玩法节奏；客群定位/目标受众沿用该客群；`effects` 保持当前反馈强度。 |
| 记忆最弱客群（`weakest`） | 「若想争取 {客群}，这一款需要改变设计方向。」 | 建议**改变**：`loop` 换一种核心玩法方向（如从防守反击转向主动压制）；`art` 提高辨识度（如双色像素→高对比剪影）；`music` 换配乐风格；`effects` 增强或减弱命中反馈。具体取舍由玩家定，不给精确数值。 |
| 中间客群（`middle`） | 「{客群} 记忆居中，可作为扩展目标。」 | 不强制调整；仅在玩家主动想扩大受众时参考上两行。 |

- 映射**只写提示文案与维度方向**，不改 `EstimateBundle` 任何字段、不预测销量、不构成评分加成。
- 呈现位置：第二款设计台右栏的**读数⑤（受众与地区偏好）**与**读数④（市场吸引力画像）**，各加一行显式标注：
  「第一款在 {客群} 的口碑方向 → 本款方向性提示（非销量预测、非评分加成）」。
- 冷读档要求：存档克隆后重新加载，`brandMemoryBySegment` 相对排序与映射文案必须一致；提示由存档字段即时重算，不依赖任何内存态或会话缓存。

#### 3.5.4 与既有文档的关系

- REC-06 L28「历史评价和 BrandMemory 不在 P1 范围」声明**不因本裁定改写**，本规格也不修改 REC-06 正文；本轮新增的是设计台呈现层范围，消费同一批存档字段做方向性提示，与 P1 复盘归因降级策略并存。
- REC-06 的媒体评价档位是**产品级**画像（`computeReviewLift` 的产品级有效分 → `estimateMediaReception` 的单一 `ReputationBand`），本规格的客群提示是**客群相对排序**，两者口径不同、不互换、不做数值对接。
- 若要求「第一款真正改变第二款数值」而非仅方向性提示，则必须修改 `marketFit` 公式本体（接入历史口碑为输入通道）。**该项标注为「需 Owner 单独审批的公式变更」，不写入本规格的既定范围**；本规格仅落实呈现层闭环。

---

## §4 逐步解锁强度 【已裁定】

> **裁定结论（2026-11-28）**：核心 4 维（`loop/art/music/effects`）第一款全开；高级 2 维（`scope/soundtrack`）仅预览、定稿需解锁。解锁按「技术研究 / 已完成产品数 / 城市」三条派生，全部从现存存档字段读取，不新增存档字段。v0.1 §4 照准。

### 4.1 强度分级

| 维度组 | 字段 | 第一款 | 预览/试听 | 定稿写入 `studioConcept` |
|---|---|---|---|---|
| 核心 4 维 | `loop` / `art` / `music` / `effects` | **全开**，无条件 | 允许 | 允许，无条件 |
| 高级 2 维 | `scope` / `soundtrack` | 仅预览 | 允许（切换、试听、A/B 对照） | **需满足解锁派生条件** |

### 4.2 三条派生路径（全部读现存存档字段）

| 派生路径 | 读取的现存字段 | 判据用途 |
|---|---|---|
| ① 技术研究 | `company.researchCompletionDays`（`spriteTools` / `soundTools` 完成日）、`currentDayIndex` | `scope='bespoke'` 需精灵动画工具；`soundtrack='adaptive'` 需音效编辑工具；完成日 ≤ 当前日视为已掌握。已删除 `technologyCapacity` 引用：现有 `conceptRequirements()` 只消费完成日，不消费该字段，保留会形成「列出但未使用」。 |
| ② 已完成产品数 | `products[]` 中本公司产品（`status=active/retired`），按 `companyId` 过滤 | 第一款产品数=0 → 高级 2 维仅预览；作为「第一款全开核心 4 维、高级 2 维定稿需解锁」的经验门槛 |
| ③ 城市 | `company.cityId` → 平台准入 / `platformTechStandards` | 早期街机平台不可用 `adaptive`，给可落地替代（`loop`）；决定城市层面的定稿可行性。`cityId` 不直接进入 `conceptUnlockState()`：由调用方先经 `getCity(cityId)` / `availablePlatforms(dayIndex)` 把城市解析为 `platform` 入参（转换落在 `new-project.tsx` / `game-world.ts`，见 §4.3 入参说明），`conceptUnlockState()` 只消费已解析的 `platform` |

### 4.3 解锁映射表与工程接口

| 高级选项 | 解锁路径组合 | 未解锁时行为 |
|---|---|---|
| `scope='bespoke'`（专属演出） | ① 技术研究（spriteTools）+ ② 已完成产品数 | 可预览/对照；定稿时右栏列 `editor.requires.sprite` 及「需完成首款产品」 |
| `soundtrack='adaptive'`（随局势变化） | ① 技术研究（soundTools）+ ③ 城市/平台 | 可试听预览；定稿时右栏列 `editor.requires.sound`、`editor.requires.platform` |

**派生纯函数签名（明确接口，不写「含糊复用」）**：

```
conceptUnlockState(
  concept: StudioConcept,
  ctx: {
    researchCompletionDays: Record<string, number>   // company.researchCompletionDays
    products: Array<{ companyId: string; status: 'active'|'retired' }>
    companyId: string
    currentDayIndex: number
    platform: string                                  // 当前目标平台 id，已由 cityId 解析
  }
) → { canFinalize: boolean; conditions: string[] }
```

> `cityId` 不是本函数入参（B3 备注修正）：城市影响已由 `platform` 承载。转换责任在调用方——`new-project.tsx` / `game-world.ts` 先用 `getCity(cityId)` / `availablePlatforms(dayIndex)` 解析出当前目标平台，再把 `platform` 传入；`conceptUnlockState()` 不自行解析城市，避免悬空入参。

**与现有 `conceptRequirements()` 的叠加关系**（`studio-concepts.ts:10-15` 现有签名为 `(concept, platform, research, day) → string[]`）：

1. 现有 `conceptRequirements()` **保持不变**，继续负责工具完成日与早期街机平台两类条件；`conceptUnlockState()` 内部按 `ctx.researchCompletionDays`、`ctx.platform`、`ctx.currentDayIndex` 原样调用它，取得 `baseConditions`。
2. `conceptUnlockState()` 在其上**新增**路径②「已完成产品数」判定（按 `companyId` 过滤 `products`，产品数=0 时对高级 2 维给出「需完成首款产品」条件）。路径③的城市判定由现有 `conceptRequirements()` 的平台分支覆盖，不重复实现。
3. 合并规则：`conditions = [...baseConditions, ...productCountConditions]`，`canFinalize = conditions.length === 0`。条件文案可叠加，不做去重以外的语义合并。
4. 集成点：`game-world.ts` 的立项 `rec03Draft()` 与 `new-project.tsx` 的 `requirements` 展示统一消费 `conceptUnlockState()`；`conceptRequirements()` 仍作为底层纯判据被复用，不再被描述为「已覆盖全部解锁」。
5. 不新增存档字段、不升 `SAVE_SCHEMA_VERSION`；具体阈值（产品数门槛、完成判定粒度）见 §7 第 2 项。

### 4.4 边缘情况

1. **旧存档缺字段**：`researchCompletionDays` 缺省（`undefined`）时按「未完成」处理；`cityId` 缺失沿用既有公司默认值，不报错、不移档。
2. **旧档无 `studioConcept`**：`project.studioConcept` / `product.studioConcept` 均为可选字段，缺省时走 `DEFAULT_CONCEPT`（`studio-concept.ts:12-14`：`timing/pixel/pulse/clean/shared/loop`），不视为损坏、不拒绝加载；设计台以该默认值渲染预览。
3. **前作概念引用遇定稿拦截**：`new-project.tsx:51-55` 用前作 `studioConcept` 初始化本款概念（`predecessor?.studioConcept ?? DEFAULT_CONCEPT`）。若沿用后触发 §4.3 的 `canFinalize=false`，处理为：前作六维值保留为**可编辑草稿**，右栏列出未满足条件；玩家可逐项改回满足条件的值或放弃沿用，不得静默丢弃整份前作配置，也不得绕过拦截直接写入。
4. **第一款产品数=0**：核心 4 维照常全开可定稿；高级 2 维可改可预览，定稿被拦截并展示条件，不静默丢弃选择。
5. **研究完成但产品数不足 / 城市不支持**：三路径独立判断，任一未满足即列出对应条件；条件文案可叠加，不合并为单一「不可定稿」。
6. **A/B 对照跨解锁态**：`viewReference` 切换到未解锁方案时，只允许看预览与工作量差，不允许「采用 A」写入 `studioConcept`。

---

## §5 样机降级为预览 【已裁定】

> **裁定结论（2026-11-28）**：彻底降级为预览。去掉 `turn%3`/`turn%4` 隐藏节拍，起手提示画到屏幕；演示动画不再以打赢为目标（修掉默认序列命中数为 0 的问题）；样机结果不进任何评分、账本、存档。v0.1 §5 照准。

### 5.1 去掉隐藏节拍，起手提示上屏

- 删除 `duel` 的 `incoming = turn % 3 === 1`、`shooter` 的 `turn % 3 !== 1`（护盾）与 `turn % 4 === 3`（掉血）等取模式隐藏节拍；`data-pose` 不再由 `turn % 3` 推导。
- 对手下一动作（起手/空档、护盾开合、目标移动）以**可见指示 + 节拍计数**画在屏幕上，玩家能预判而非靠隐藏节拍猜测。
- `clue` 文案（incoming/opening/target/shield/getKey/exit）继续作为 `role=status` 呈现，并与可见指示同步。

### 5.2 演示动画目的改写

- `playDemo` 的结束条件从 `hits >= 3 || health <= 0` 改为「序列播放完毕」，不再以打赢为目标。
- 重放序列按「能在任意核心 4 维配置下至少触发一次可见反馈（命中/效果/配乐切换）」设计，修掉默认序列命中数为 0、画面无变化的问题。
- 演示期间 `hits/health/point` 只作为画面反馈驱动，不作为胜负判定；`editor.clue.won/lost` 不再由演示触发。

### 5.3 结果隔离红线

- 样机的 `hits/health/point/turn` 仅为编辑会话内 React 本地状态。
- 样机结果**不进** `EstimateBundle` 四通道、不进 `conceptWork` 之外任何数值、不产生 `transaction`/`commitment`、不写入 `save-schema.ts` 任何字段。
- 定稿只写入玩家选定的 `StudioConcept` 六维配置（随经营存档保存），与样机胜负无关；A/B 对照与撤销仍仅会话内。

### 5.4 边缘情况

1. **终局态与重放期间的按钮锁定**：`finished` 态下操作与重放按钮锁定；演示序列播放中（`replaying=true`）操作按钮不接收手动输入；**重开按钮同样锁定**（`concept-prototype.tsx:151` 当前未锁，需与 L147 其他按钮一致加 `disabled={replaying}`），避免重放中被重置造成状态竞争。
2. **音频不可用**：`AudioContext` 抛错时走 `audioError` 分支，演示的视觉反馈不受影响，不因试听失败中断预览。
3. **读档恢复**：样机不存档，读档/重开回到初始态；正式企划从 `studioConcept` 恢复，不恢复任何样机进度。
4. **方案切换**：`key={JSON.stringify([kind, viewReference, shown])}` 重建样机，A/B 各自从相同起点播放，保证对照公平。

---

## §6 验收口径（每条已附测试名，待设计审核复审）

> 按 CODEBUDDY.md §13.5，每条口径必须落到「哪个测试能验证」。以下给出测试文件:用例名；标「新增」者为整改需新建/补充的测试，现有测试名已核实。写不出测试名的口径不得保留。

| # | 验收口径 | 用哪个测试验证（`文件:用例名`） |
|---|---|---|
| 1 | 未立项时玩家能操作三档样机、切换核心 4 维、试听音乐、试验效果，并在 A/B 间反复对照；读数栏并列显示四个评分通道 + 一项上下文提示，无综合分/1–10 分 | 现有：`src/ui/__tests__/new-project-wizard.test.tsx:51` `'plays the fighting prototype, compares an art change, and switches prototype families'`（样机操作/画风对照/品类切换）。新增：`src/ui/__tests__/concept-editor-readout.test.tsx::'four channels plus one context hint render in parallel with no composite score'`（DOM 断言五读数且无综合分/1–10 分）、`::'listen toggles and audio error renders on AudioContext failure'`（试听与 audioError）、`::'A/B multi-round comparison preserves independent prototype states'`（A/B 多轮对照） |
| 2 | 第一款：核心 4 维可改可定稿；高级 2 维可预览但定稿被拦截并列出条件文案；技术/产品数/城市三路径任一未满足均能看到对应条件 | 新增：`src/content/__tests__/studio-concepts-unlock.test.ts::'three derivation paths gate scope and soundtrack finalization'`（三路径派生纯函数，含 `technologyCapacity` 不在入参）、`::'product count zero blocks advanced finalization while core four stay open'`；新增 UI 用例：`src/ui/__tests__/new-project-wizard.test.tsx::'advanced options blocked when requirements exist: aria-disabled and condition texts'`（`requirements>0` 时 `aria-disabled` + 列条件文案） |
| 3 | 样机不再出现隐藏节拍；起手提示可见；默认演示序列在核心 4 维各配置下均有可见反馈；重放期间重开按钮锁定；样机胜负对评分、账本、存档零写入 | 新增：`src/ui/__tests__/concept-prototype-preview.test.tsx::'no hidden turn-based beats and opponent cue visible on screen'`、`::'default demo sequence yields visible feedback across core option combinations'`、`::'reset button stays disabled while replaying'`、`::'demo never renders won state'`；零写入前后快照断言并入：`src/ui/__tests__/new-project-wizard.test.tsx::'prototype outcome leaves estimates ledger and save unchanged'` |
| 4 | 存读档后能恢复定稿企划；旧存档可沿用默认表现方案；`studioConcept` 六维往返与旧档走 `DEFAULT_CONCEPT` 有明确断言；不升 `SAVE_SCHEMA_VERSION`、不新增字段 | 现有：`src/infrastructure/__tests__/c1-save-v3.test.ts::'V01 v2 档迁移后版本为 3，历史交易/事件不变'` 与 `::'V11 v2 档 parseSave 成功，migratedFrom=2'`、`src/infrastructure/__tests__/save-migration.test.ts::'M13 v1 档 parseSave 成功并标记 migratedFrom=1、版本 3'` 与 `::'M14 v2 档 parseSave 标记 migratedFrom=2'`（存档兼容；用例名已核实）。新增：`src/infrastructure/__tests__/concept-persistence.test.ts::'studioConcept six fields round-trip and missing concept falls back to DEFAULT_CONCEPT'` |
| 5 | 冷读档后，`company.brandMemoryBySegment` 的**客群相对排序**（strongest/middle/weakest）改变第二款读数⑤/读数④的方向性提示与 §3.5.3 映射文案；提示不进数值、不进账本、不进存档；不使用不存在的客群级有效评价分；产品级 `estimateMediaReception` 不被当作客群判据 | 新增：`src/application/__tests__/concept-progression.test.ts::'first game brand memory changes second game readout after cold load'`（存档克隆→`parseSave()`→重排 `brandMemoryBySegment`，断言排序变化→提示变化、冷读档一致、`EstimateBundle` 字段不变）、`::'no brand history renders no hint instead of a neutral score'`、`::'product level reputation band is not used as segment criterion'` |

> 说明：新测试文件与用例名为整改要求的**实现目标**，尚未创建；本规格只定义「用哪个测试能验证」。编码任务交付时须逐条回填实际测试文件:用例名，零覆盖即漏实现。

---

## §7 待核实项（保留，未填答案）

> 原第 1 项「第一款口碑如何流入第二款 `marketFit` 的代码缺口」经 Owner 2026-11-28 裁定**纳入本轮**，已移出待核实，规格见 §3.5、验收见 §6 口径 5、裁定见决策记录第 4 条。其余项仍待核实。

1. **风险：画风与音乐的独立受众偏好数值待校准**。因此 §3.5.3 的「口碑信号 → 设计维度」映射在偏好校准前**仅是方向性提示，不是效果保证**——玩家按提示换 `art`/`music` 不保证争取到目标客群，也不得据此承诺销量或评分变化。校准前映射文案只描述「往哪个方向试」，不写精确数值。
2. 高级 2 维解锁的具体阈值：产品数门槛、技术研究「完成」的判定粒度（完成日 ≤ 当前日是否足够）待核实。
3. 设计台的成就感与上手体验仍需真人试玩验证（交接记录已列为待验证项）。
4. 起手提示显式化后的具体 UI 呈现（指示样式、节拍计数位置）待与美术/UX 对齐。
5. 若未来要求口碑进入 `marketFit` 数值本体（而非 §3.5 的呈现层提示），须作为「需 Owner 单独审批的公式变更」另立规格，参数与口径本轮不填。

---

## 已裁定决策记录

| # | 决策 | 选项 | 日期 |
|---|---|---|---|
| 1 | 预期评分形态 | 四通道并列估计、无单一总分；维持 `EstimateBundle` 红线，不给 1–10 设计期预估分，不新增综合分字段，不碰冻结规格；§3 五读数方案照准 | 2026-11-28 |
| 2 | 逐步解锁强度 | 核心 4 维（`loop/art/music/effects`）第一款全开；高级 2 维（`scope/soundtrack`）仅预览、定稿需解锁；按「技术研究 / 已完成产品数 / 城市」三条派生，全部读现存存档字段，不新增存档字段；§4 照准 | 2026-11-28 |
| 3 | 样机降级深度 | 彻底降级为预览；去掉 `turn%3`/`turn%4` 隐藏节拍、起手提示上屏；演示动画不以打赢为目标（修默认序列命中数为 0）；样机结果不进评分、账本、存档；§5 照准 | 2026-11-28 |
| 4 | Owner 裁定：口碑缺口纳入本轮 | 第一款口碑以呈现层方向性提示进入第二款读数⑤/读数④；只读现存存档字段、不读会话缓存；不改 `marketFit` / `estimateFourChannels` 公式本体、不新增字段；冷读档闭环必须成立（§3.5 / §6 口径 5） | 2026-11-28 |
| 5 | Owner 裁定：口碑进入数值计算（另立补充规格） | Owner 明确要求「口碑数值计算加一下」。已另立 `docs/design/口碑数值化补充规格_v1.0.md`（正文 v1.2，经 GDR-REVIEW-BRAND-NUMERIC-V3 判 PASS_WITH_NOTES）。**边界**：不改 `positioningFit=Jaccard` / `genreFit=cosine` / `brand01` 公式本体、不碰 `spec/` 与 D-01 §6.5 冻结正文、不新增顶层存档 schema 字段、不升 `SAVE_SCHEMA_VERSION`（保持 3）、不新增综合分；`MarketFitChannel` 新增并列派生字段 `brandCarryover01` / `brandCarryoverBySegment`，随估算快照透传进存档 JSON（派生值，非 schema 字段变更），旧档读路径以 `?? 0` 兜底。本裁定是对 §3.3 第 3 条「不改 `estimateFourChannels`」的**有限突破**，仅限上述派生字段，不得据此外推。 | 2026-11-28 |

> **本裁定与 §3.3 的关系**：§3.3 第 3 条与 §3.5 第 1 条硬约束「口碑只进呈现层」在本裁定范围内**部分让位**——口碑数值经 `brandCarryoverForSecondGame()` 进入 `marketFit` 通道的并列派生字段。该让位以另立补充规格为形式、以 GDR 审核通过为条件，不覆盖本节其余红线（无综合分、不碰 `spec/`、不改 Jaccard/cosine/brand01、不升存档版本）。

---

**收尾声明**：本稿为 v1.1 经第二轮独立设计审核判 `REVISE_REQUIRED` 后的整改产出（v1.2），方向已经 Owner 裁定，但**整改后须第三次送独立设计审核复审，非 READY**。我不宣布可开工、不宣布任务完成、不建议派编码。按 CODEBUDDY.md §12/§13.8，是否送审、是否置 READY、是否派发编码，均由主理人决定。
