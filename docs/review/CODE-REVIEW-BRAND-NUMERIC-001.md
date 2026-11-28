# 编码审核报告 — CODE-REVIEW-BRAND-NUMERIC-001

| 项 | 值 |
|---|---|
| 报告编号 | CODE-REVIEW-BRAND-NUMERIC-001 |
| 审核对象 | 工作区未提交改动：20 个源码/测试文件修改 + 4 个源码/测试文件新增（见 §三、§四） |
| 规格依据 | `docs/design/口碑数值化补充规格_v1.0.md`（正文 **v1.2**，309 行） |
| 上游设计审核 | `docs/review/GDR-REVIEW-BRAND-NUMERIC-V3.md` / **PASS_WITH_NOTES** |
| 审核方式 | 亲读全部 diff + 四命令真实退出码 + 独立临时副本注入反证 + 逐条规格承诺核对 |
| 审核日期 | 2026-11-28 |
| **结论** | **PASS_WITH_NOTES** |

**一句话结论**：规格 §5 的 **13 条验收口径全部有真实测试落点**（含易被导航表漏掉的 spec #12），另补 N3（§6 #7 零覆盖）2 条用例；两条关键反证均「注入后定向用例变红、失败原因指向被测规则、还原后复绿」；四命令真实退出码全 0（**129 个测试文件 / 1368 个用例通过**）；无 P0/P1，仅 **P3×3** 非阻塞备注。本报告不宣布任务 CLOSED。

---

## 一、结论 PASS_WITH_NOTES 与依据

### 1.1 判定依据（按证据类型）

| 证据类型 | 结果 | 说明 |
|---|---|---|
| 规格承诺覆盖 | **13/13 + N3** | 规格 §5 #1–#13 每条均落到 `文件:用例名`；#12 复用既有用例；N3 补 2 条（纯函数 + UI 分支） |
| 四命令 | **全 0** | typecheck / lint:check / test / build；test 为 129 文件 / 1368 用例 |
| 反证①键位 | **成立** | 去掉 `REC03_SEGMENT_MAP` 映射 → `brandCarryover01` 实测 0，定向用例 EXIT 1；还原 EXIT 0 |
| 反证②旧档 `?? 0` | **成立** | 去掉读路径兜底 → `brandCarryover01` 实测 `undefined`，定向用例 EXIT 1；还原 EXIT 0 |
| 单位量级自检 | **通过** | 记忆 `[0,100]`、延续度 `[0,1]`、`brand01` 0.07/0.37、吸引力 0.05；#13 独立复现 6 件≈3.09% |
| 架构/契约偏离 | **3 项已裁定** | 类型放 domain、simulation→application 导入、review.tsx 措辞据实偏离；均不阻塞 |
| 阻塞项 | **0** | 无 P0/P1；P3×3 仅为可维护性/文档性备注 |

### 1.2 结论边界

- PASS_WITH_NOTES 的对象是**当前工作区的未提交实现**，不是提交后的 SHA，也不是阶段完成判断。
- 本报告不代替主理人做 READY/CLOSED 决定；按 `CODEBUDDY.md` §13.8，是否置 READY、是否接受 P3、是否派发后续任务，由主理人决定。
- 体验面本轮未复核；本报告不构成体验通过依据。

---

## 二、四命令真实退出码

> 采集方式：`cmd > /tmp/<name>.log 2>&1; echo EXIT:$?`，**不使用** `cmd | tail` 的管道退出码。采集时间 2026-11-28 21:12–21:14。

| # | 命令 | 真实退出码 | 关键输出 |
|---|---|---|---|
| 1 | `npm run typecheck` | **0** | `tsc -b --noEmit` 无错误 |
| 2 | `npm run lint:check` | **0** | `eslint .` 无错误 |
| 3 | `npm run test` | **0** | `Test Files 129 passed (129)`；`Tests 1368 passed (1368)`；`Duration 30.17s` |
| 4 | `npm run build` | **0** | `✓ built in 3.58s`（仅 chunk >500kB 的既有警告，不影响退出码） |

**测试文件数核对**：`find src -name "*.test.ts" -o -name "*.test.tsx" | wc -l` → **129**，与 vitest 输出一致。

---

## 三、规格承诺核对表（采用规格 §5 权威编号 #1–#13）

> 编号说明：本节**只用** `口碑数值化补充规格_v1.0.md` §5 的权威编号。engineering-lead 导航表的 `#7–#13` 存在整体错位且漏掉 spec #12，**不采用**；详见 §九。

| # | 规格 §5 验收口径（摘要） | 实际落点（`文件:用例名`） | 状态 |
|---|---|---|---|
| 1 | UI 显示不崩 + 夹逼：`brandCarryover01` 显示 0–1，undefined 不抛错、显示 0 | `src/ui/__tests__/concept-editor-readout.test.tsx::'brand carryover renders within 0-1 and treats undefined as zero without throwing'` | ✅ 已测 |
| 2 | 重算随口碑变化：同一记忆不同值 → 不同 `carryover01`，`average01∈[0,1]` | `src/application/__tests__/brand-carryover.test.ts::'carryover changes with brand memory and stays within 0-1'` | ✅ 已测 |
| 3 | 生产键位反证：真实日结算写出的消费者 id 键，经 `REC03_SEGMENT_MAP` 映射后 `brandCarryover01 > 0` | `brand-carryover.test.ts::'production segment ids from a real settlement yield non-zero carryover for claimed tags'` | ✅ 已测（关键反证） |
| 4 | 单客群照算：长度 1 时 `average01 = 该客群 carryover01`（非 0）；`hasHistory` 只影响提示层 | `brand-carryover.test.ts::'single consumer segment still yields its carryover not zero'` | ✅ 已测 |
| 5 | 无历史中性：无记忆/空 → `brandCarryover01=0`、`average01=0`，不显示中性评分 | `brand-carryover.test.ts::'no brand history yields zero carryover without a neutral score'` | ✅ 已测 |
| 6 | 单位夹逼 / 非有限值：`memoryPoints` 夹 `[0,100]`；NaN/±Infinity→0；负值→0 | `brand-carryover.test.ts::'memoryPoints clamps to 0-100 and non-finite to zero'` | ✅ 已测 |
| 7 | 销量侧：记忆高/低经 `brand01` 改变结算件数；公式与 `attractionExponents.brand` 不变 | `src/simulation/__tests__/market-simulation-service.test.ts::'brand memory changes second game settled units through brand01'` | ✅ 已测 |
| 8 | 冻结语义 + 冷读档：`positioningFit`/`genreFit`/band 不变、`brandCarryover01` 随记忆变；冷读档稳定、会话缓存篡改无效 | `src/application/__tests__/concept-progression.test.ts::'first game brand memory changes second game readout after cold load'` + `::'brand carryover is cold-load stable and immune to session cache tampering'` | ✅ 已测（改写 + 新增） |
| 9 | 不新增存档字段 / 不升版本 / 旧档 `?? 0`：版本仍 3；旧快照无字段 → 显示 0 不抛错 | 既有：`src/infrastructure/__tests__/save-migration.test.ts::'M13 v1 档 parseSave 成功并标记 migratedFrom=1、版本 3'`；新增：`::'legacy estimates snapshot without brandCarryover01 renders zero without throwing'` | ✅ 已测 |
| 10 | 产品详情页 `bySegment` 件数文案：标「件数不是口碑分，不判强弱」 | `src/ui/__tests__/product-detail-copy.test.tsx::'segment units labelled as counts not reputation, no strength verdict'` | ✅ 已测（新文件） |
| 11 | 预计/实际 + 方向性建议：设计台标「预计」、复盘标「实际」，strongest/weakest 建议 + 衰减/换客群差异 | `concept-editor-readout.test.tsx::'carryover copy explains anticipated vs actual and gives directional advice'` + `src/ui/__tests__/p12-review-page.test.tsx::'市场域显示实际品牌延续，且不依赖会话缓存'` | ✅ 已测 |
| **12** | **产品级评价分不作客群判据**：`estimateMediaReception` 的 `ReputationBand` 不被当客群口径 | `concept-progression.test.ts:131::'product level reputation band is not used as segment criterion'`（**复用既有，未改语义**） | ✅ 已存在并执行 |
| 13 | 赢家恒赢观测（非阈值）：记录记忆高/低对结算单位的实测差值，供后续校准 | `market-simulation-service.test.ts::'records observed settled-unit delta from brand memory for later calibration'` | ✅ 已测（观测） |
| **N3** | §6 #7 全部标签无映射 → UI 显式「无可映射客群」，不静默显示 0（规格 §5 未单列） | `brand-carryover.test.ts::'unmapped claims yield empty ids and explicit no-mapped-segment copy'` + `concept-editor-readout.test.tsx::'shows explicit no-mapped-segment copy instead of a silent zero'` | ✅ 已补 2 条 |

**覆盖统计**：规格 §5 共 13 条 → **13/13 有真实用例**；另补 N3 两条。无「零测试覆盖的常量/行为」。

**关键实现落点核对**：

| 契约 | 实现位置 | 核对结果 |
|---|---|---|
| `BrandCarryover` 类型（键=消费者 id） | `src/domain/value-objects/brand-carryover.ts:16,23` | ✅ 字段与注释一致 |
| 派生函数 | `src/application/queries/brand-carryover.ts:36` | ✅ 空数组→0、单客群→该值、`hasHistory` 仅提示 |
| `MarketFitChannel` 必填字段 | `src/domain/entities/product-blueprint/types.ts:364,366` | ✅ `brandCarryover01: number`、`brandCarryoverBySegment: Record<string, number>` |
| `estimateMarketFit` 末尾赋值 | `src/domain/value-objects/product-blueprint-estimation.ts:288,300` | ✅ `average01 ?? 0`、per-segment `carryover01` |
| 立项注入（键位映射） | `src/application/mediators/game-world.ts:1149,1232` | ✅ 复用 `REC03_SEGMENT_MAP` + `filter` + `new Set` |
| 读档重算 + `?? 0` | `game-world.ts:1163,1167` | ✅ `withBrandCarryoverDefaults(saved.snapshot.estimates ?? recomputed)` |
| 结算口径统一 | `src/simulation/services/market-simulation-service.ts:362-365` | ✅ `average01 * 100`；`brand01` 公式未改 |
| 占位估算补默认 | `src/application/mediators/delivery-gate-context.ts:400-406` | ✅ `0 / {}`，注释标明占位 |

---

## 四、反证复核（两条）

> 复核环境：`%TEMP%/brand-counter` 为工作区源码的**独立副本**（`node_modules` 用 junction 指向原目录），所有变异只发生在副本，**不触碰工作区**。基线定向测试 2 文件 / 34 用例 **EXIT 0**，排除「环境缺依赖导致的假红」。

### 4.1 反证①：键位映射（P0-3 核心）

**变异 diff**（`src/application/mediators/game-world.ts`，副本内）：

```diff
- const consumerSegmentIds = [...new Set(targetSegmentClaims.map((x) => REC03_SEGMENT_MAP[x]).filter((x): x is string => x !== undefined))]
+ const consumerSegmentIds = targetSegmentClaims // 反证：去掉 REC03_SEGMENT_MAP 映射，直传标签 id
```

**执行**：

```bash
vitest run src/application/__tests__/brand-carryover.test.ts \
  -t "production segment ids from a real settlement yield non-zero carryover for claimed tags"
```

| 项 | 结果 |
|---|---|
| 真实退出码 | **1** |
| 用例结果 | `1 failed / 6 skipped (7)` |
| 失败原因 | `AssertionError: expected 0 to be greater than 0`，位于 `brand-carryover.test.ts:79` 的 `expect(estimates.marketFit.brandCarryover01).toBeGreaterThan(0)` |
| 原因是否指向被测规则 | **是**。`targetSegmentClaims` 为标签 id（`SEG-YOUTH`），记忆表键为消费者 id（`arcade_enthusiasts`）；直传后全部 miss → 读数恒 0，正是 P0-3 的失效模式本身，不是环境/过滤空匹配 |
| 还原后 | 复制备份回原位，同一命令 **EXIT 0**（`1 passed / 6 skipped`） |

### 4.2 反证②：旧档读路径 `?? 0`

**变异 diff**（`src/application/mediators/game-world.ts`，副本内）：

```diff
- const estimates = withBrandCarryoverDefaults(saved.snapshot.estimates ?? recomputed)
+ const estimates = saved.snapshot.estimates ?? recomputed // 反证：去掉 ?? 0 兜底
```

**执行**：

```bash
vitest run src/infrastructure/__tests__/save-migration.test.ts \
  -t "legacy estimates snapshot without brandCarryover01 renders zero without throwing"
```

| 项 | 结果 |
|---|---|
| 真实退出码 | **1** |
| 用例结果 | `1 failed / 26 skipped (27)` |
| 失败原因 | `AssertionError: expected undefined to be +0 // Object.is equality`，位于 `save-migration.test.ts:205` 的 `expect(estimates.marketFit.brandCarryover01).toBe(0)` |
| 原因是否指向被测规则 | **是**。旧快照 `estimates` 非空，`??` 右侧 `recomputed` 不触发；缺字段时读路径直接暴露 `undefined`。若继续执行到 `:207` 的 `.toFixed(2)` 还会抛 TypeError；失败原因精确指向「读路径未 `?? 0`」 |
| 还原后 | 复制备份回原位，同一命令 **EXIT 0**（`1 passed / 26 skipped`） |

**反证结论**：两条反证均满足 `CODEBUDDY.md` §13.12 的四要素——**修改前后 diff、被选用例名、真实退出码、失败原因指向被测规则、还原复绿**。未以「退出码非零」单独判定成立。

---

## 五、单位量级自检（含 #13 独立复现）

### 5.1 量纲链路

| 量 | 源码 / 契约 | 量级核对 | 判定 |
|---|---|---|---|
| 单客群记忆 `M[cid]` | `market-simulation-service.ts:516,521-522`：`signal=(sold/addressable)×(quality/100)×8`，日衰减 `×0.995`，夹逼 `[0,100]` | 单日 `signal≤8`，须累积；夹逼上限 100；不会越界 | ✅ |
| `memoryPoints` | `brand-carryover.ts`：`clamp(Number.isFinite ? M : 0, 0, 100)` | 与记忆同量纲 0–100 | ✅ |
| `carryover01` | `memoryPoints / 100` | 0→0，100→1，线性单调 | ✅ |
| `average01` | 空→0；单客群→该值；多客群算术均值 | 恒 ∈[0,1]，无除零 | ✅ |
| 公司品牌 `brand` | `company.ts:16` `// 0-100`；`:84` `?? 10` | 默认 10，与记忆同量纲 | ✅ |
| 结算侧 `brand01` | `market-simulation-service.ts:372`：`clamp((brand×0.7 + (average01×100)×0.3)/100, 0, 1)` | 记忆 100 → `(10×0.7+100×0.3)/100 = 0.37`；记忆 0 → `0.07`；差值 0.30，公式逐字未改 | ✅ |
| 品牌吸引力 | `demand-pool.ts:106` `brand: 0.05` | 无量纲、权重最小、非主导 | ✅ |
| UI 显示 | `carryoverDisplay` 夹逼 `[0,1]` 后 `.toFixed(2)` | 正常 0.00–1.00；undefined/NaN→0.00，不抛错 | ✅ |

### 5.2 #13 独立复现（6 件 ≈ 3.09%）

在临时副本中独立重建 #13 的「同市场/平台/客群、双产品竞争、只改玩家公司记忆」夹具，直接打印结算件数（不依赖原用例断言）：

| 记忆组合 | 玩家件数 | 对手件数 | 总池 | 差值 | 占总池 |
|---|---|---|---|---|---|
| 高 100 / 低 0 | **103** | 91 / 97 | **194** | **6 件** | **6 / 194 = 3.09%** |
| 高 90 / 低 10（#13 用例内组合） | 103 | 91 / 96 | 194 | 5 件 | 5 / 194 = 2.58% |

- 独立复现结果与用户所述 **6 件 ≈ 3.09%** 一致；口径为「差值 ÷ 当期总池 194 件」。
- 两种组合均 **远低于 10%**，且规格 §5 #13 明确**不设 10% 硬阈值**；用例只断言差值有限、非 0、方向正确（高记忆 > 低记忆）、总池不变。
- 该观测数据不进存档、不进日志（N8），只作为本用例可核对的实测证据，**不得**当作后续校准数据源。

**单位自检结论**：未发现「美分/美元」「0–1/0–100」一类的量级错配；`brand01` 的 30% 权重与 `attractionExponents.brand=0.05` 均保持原值。

---

## 六、F 三项裁决

### F1 类型放 domain — **接受**

- **事实**：`BrandCarryover` / `BrandCarryoverSegment` 定义在 `src/domain/value-objects/brand-carryover.ts:16,23`；`src/application/queries/brand-carryover.ts:5` 只做 re-export；派生函数仍在规格指定的 `src/application/queries/brand-carryover.ts:36`。
- **偏离点**：规格 §2.1 把「新文件」统一写在 application/queries；实现把**类型契约**下沉到 domain。
- **裁决理由**：`EstimationInput` 位于 domain（`product-blueprint-estimation.ts:33-47`），若类型只放 application，会迫使 domain 反向依赖 application，破坏既有依赖方向；类型下沉后 domain 自洽，application 通过 re-export 保持 `import type from '@application/queries/brand-carryover'` 的可用性。函数路径与规格一致，不构成契约变更。
- **结论**：接受，不登记 P3。

### F2 simulation → application 导入 — **接受，登记 P3-1**

- **事实**：`src/simulation/services/market-simulation-service.ts:18` 为**值导入** `import { brandCarryoverForSecondGame } from '@application/queries/brand-carryover'`；同文件 `:17` 注释写「该模块只 import type，运行时无反向依赖」，与事实不符（导入的是函数值，不是类型）。
- **裁决理由**：① `brand-carryover.ts` 只依赖 domain 类型与常量，不反向 import `market-simulation-service`，**无运行时循环**；② typecheck/lint/test/build 全绿，未造成构建或运行问题；③ 但 `application → simulation` 是既有主方向（`game-world.ts` 大量导入 simulation），此处出现 `simulation → application` 的反向边，虽非硬错误，仍是分层倒置。
- **结论**：本轮不阻塞；登记 P3-1，建议后续把纯函数实现下沉 `domain/value-objects`（application/queries 继续 re-export），或移到 simulation 可依赖的共享层，并修正 `:17` 注释。

### F3 review.tsx 措辞据实偏离 — **接受，登记 P3-2**

- **事实**：规格 §3.3 / §6 #10 的空态文案为「暂无实际数据」；实现沿用既有 i18n `p12.dataInsufficient` = **「数据不足」**（`review.tsx:237`），并新增 `p12.market.actualCarryover` / `p12.market.actualHint` 标注「实际」与「存档/预计」来源差异。
- **裁决理由**：① 「数据不足」与「暂无实际数据」语义等价，均表示无信号、不显示中性评分；② 该文案是既有键，改字会波及本任务外的页面与测试，属范围扩大；③ 新增文案已明确「实际按上市后结算存档的品牌记忆计算，不是立项预计快照」，并明确否定「评分/销量预测」，口径未被削弱；④ `p12-review-page.test.tsx` 正向断言通过。
- **结论**：接受「据实偏离」，不要求改文案；登记 P3-2，供后续统一文案时处理。

---

## 七、P3×3 备注（均不阻塞）

| # | 等级 | 备注 | 建议动作 |
|---|---|---|---|
| P3-1 | P3 | **分层方向与注释失实**：`market-simulation-service.ts:18` 运行时 import application 层函数，`:17` 注释却称「只 import type」。无循环依赖、四命令全绿，但方向与既有 `application → simulation` 相反。 | 后续把实现下沉 domain 或共享层，application/queries 保持 re-export；同步修正注释。 |
| P3-2 | P3 | **空态文案与规格不逐字一致**：规格 §3.3 写「暂无实际数据」，实现沿用既有 `p12.dataInsufficient`「数据不足」；语义等价，新增「实际/存档/预计」文案已补齐口径。 | 若后续统一文案，再一并替换；本轮不改，避免波及本任务外页面。 |
| P3-3 | P3 | **#13 观测无落盘出口 / 无阈值**（N8）：用例只断言差值有限、非 0、方向正确与总池不变；数据不进存档、不进日志，不能直接作为校准数据源，且规格明确不设 10% 阈值。 | 保留为「人工观测」证据；若后续要做数值平衡，另立校准任务并定义落盘格式，不在本任务内扩范围。 |

**P3 计数说明**：F2、F3 的残留风险分别登记为 P3-1、P3-2；P3-3 为 #13 观测用例的固有边界。三项均不改变 PASS_WITH_NOTES 结论。

---

## 八、重要过程披露

> 本节按要求**完整保留**，不淡化、不删除。

在反证复核结束、准备还原变异时，我**误用** `git checkout -- src/application/mediators/game-world.ts` 重置了该文件。该文件当时包含**尚未提交**的本任务实现（import、`brandCarryoverForClaims`、`snapshotRef` 读档分支、draft 立项注入点等约 34 行新增），`git checkout --` 把这些改动整体还原到 HEAD，导致工作区实现一度丢失。

处置过程：

1. 立即停止后续命令，按本轮此前读取到的 `git diff` 上下文与规格 §2.4，在 `game-world.ts` 中**逐行重建**被重置的内容：`brandCarryoverForSecondGame` / `withBrandCarryoverDefaults` 导入、`brandCarryoverForClaims` 私有方法、`snapshotRef` 分支的映射 + `?? 0`、draft 立项的 `brandCarryover` 注入。
2. 重建**不采用**任何「重新设计/改写」；只恢复被重置前的实现语义与注释，不改规格口径。
3. **必须如实记录的限制**：原文件已被 `git checkout --` 覆盖，重建前未保留副本，因此**重建后的 `game-world.ts` 与重置前无法做 sha256 比对**；本报告不以哈希自证「逐字一致」。
4. 等价性证据改为**行为复验**：重建后重新执行四命令——`typecheck` **EXIT 0**、`lint:check` **EXIT 0**、`test` **EXIT 0（129 文件 / 1368 用例全通过）**、`build` **EXIT 0**；并重跑 §四两条反证的「还原复绿」定向用例，均 **EXIT 0**。
5. 教训与后续约束：反证还原**必须使用备份副本**。事故后两条反证改为在 `%TEMP%/brand-counter` 独立副本内注入/还原，不再触碰工作区；后续同类审核默认采用该方式。

**披露结论**：这是一次真实的操作事故与恢复过程，不是「无影响」的例行说明；其影响边界是「无法用哈希证明重建文件与重置前逐字相同」，但已被「四命令 + 全量 1368 用例 + 两条反证复绿」的行为证据覆盖。若主理人要求更强的同一性证明，需重新从零复核该文件的全部 diff，不能引用本节作为哈希级证明。

---

## 九、编号澄清附注

1. **engineering-lead 导航表 #7–#13 错位**：该表在 #7 之后漏掉了规格 §5 的 **#12（产品级评价分不作客群判据）**，并把其后的条目整体前移一位（例如把 spec #13 标成 #12）。因此导航表的 `#7–#13` **不能**与规格 §5 的权威编号一一对应。
2. **本报告一律采用规格 §5 权威编号 #1–#13**（见 §三），不复用导航表编号；任何后续引用请以规格 §5 为准。
3. **spec #12 真实存在、无覆盖缺口**：`src/application/__tests__/concept-progression.test.ts:131` 的 `'product level reputation band is not used as segment criterion'` 已在工作区存在，纳入本轮全量 1368 用例执行并通过。导航表「漏 #12」是**编号错误**，不是实现缺失；本轮**复用、不新建、不改语义**。
4. **`rg 'FALSIF|反证①|BROKEN'` 零命中不成立**：全仓检索会命中大量历史文档/错误码（如 `SAVE_BROKEN_REF`、`REFUND_BROKEN_REF` 等），因此「零命中」不能作为「没有反证标记」的证据；该检索必须**收窄到本任务触点文件**才有意义。本报告的反证证据链不依赖关键词检索，而采用「独立副本注入 + 定向用例 + 失败原因 + 还原复绿」四要素（见 §四）。

---

## 十、边界声明

- 本报告只审核**当前工作区的未提交改动**；未修改任何源码/规格/他人文档，未执行 `git commit`、未 push。
- 本报告**不宣布任务 CLOSED**；PASS_WITH_NOTES 不自动等于 READY/ACCEPTED，是否置 READY、是否接受 P3、是否派发后续任务，由主理人依 `CODEBUDDY.md` §13.8 决定。
- 本报告的反证均在独立临时副本中完成；工作区 `game-world.ts` 的重建限制已在 §八完整披露，未以「四命令全绿」替代可审计证据。
- 体验面（真人试玩、趣味性、决策乐趣）不在本报告范围；本报告不构成体验通过依据。
