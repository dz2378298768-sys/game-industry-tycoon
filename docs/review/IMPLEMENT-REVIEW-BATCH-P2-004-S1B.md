# BATCH-P2-004 V0.3 · S1b 独立编码审核

| 项 | 值 |
|---|---|
| 结论 | **PASS**（补充证据后定稿）。冻结基线复跑、四组隔离反证与四规则双语原文核对均通过。保留初审结论记录：**PASS_WITH_NOTES**，当时备注四规则正文精确双语核对待补；本次附录已补齐，不再保留该阻塞备注。 |
| 审核人／日期 | `general-purpose-14`，2026-11-29 |
| 审核基线 | 实现 `src/content/p2-project-content-cross.ts` SHA-256 `db66bbf5dce054708e95c8b0a94243f27b71f72504b6f23b106ae5091d4ee073`；测试 `src/content/__tests__/p2-project-content-cross.test.ts` SHA-256 `a2c0205b38069b979e3b3e00a657867c1b98ad3c5d132d04b43b92cb175a877d`；规格 `docs/tasks/BATCH-P2-004_内容层拼装与承诺对账.md` SHA-256 `9a3d494e44174859b8ece7016ab999330a67f22e5b64cbd2baef43be7641e5ae`。 |
| 隔离副本 | `D:/gc/agent-collaboration/p2-s1b-review-14`；仅在隔离副本进行临时反证，未改共享生产源码或测试。 |

## 1. 规格与实现核查

| 项 | 判定与证据 |
|---|---|
| §2.3 / §8.2 四条交叉规则及优先级 | `src/content/p2-project-content-cross.ts:56-85,96-147` 按作者表顺序定义规则，查询保序取首条胜出，导出全部匹配与胜出规则。四个重叠锚点及每规则胜出数由定向用例逐项锁定。 |
| 240 格及数量口径 | `src/content/p2-project-content-cross.ts:164-168` 排序并生成 12×20 组合；冻结测试逐项断言 240 格、58 次命中、54 格胜出、4 个多命中格、186 个无命中格及胜出数 15/12/13/14：`src/content/__tests__/p2-project-content-cross.test.ts:38-51`。 |
| 六维与 A/B/C 投影 | 冻结测试逐格断言六维顺序及文案键，并从 V0.3 作者表读取 A/B 绑定与中英正文期望，逐格校验 A/B 完整投影；交叉 C 与默认 C 分别精确校验 ID、copyKey 和 task 绑定：`src/content/__tests__/p2-project-content-cross.test.ts:53-103`。无交叉 C 同语言标题插值有中英文具体断言：`:204-216`。 |
| 交叉任务和规则级标签 | 生产逻辑以 `cross:{ruleId}:{genreId}:{settingId}` 生成组合任务 ID，按规则复用 `cross-label:{ruleId}`；冻结测试断言 54 个唯一任务 ID、4 个标签及跨组合标签复用：`src/content/p2-project-content-cross.ts:119-147`、`src/content/__tests__/p2-project-content-cross.test.ts:74-84,180-187`。 |
| 题材任务/交叉任务证据分工 | 两种任务使用不同证据键并保留双语内容；定向例对 horror × puzzle 的题材证据与交叉证据分别精确断言：`src/content/p2-project-content-cross.ts:87-94,119-147`、`src/content/__tests__/p2-project-content-cross.test.ts:189-202`。 |
| 查询无副作用 | 测试创建真实执行项目，序列化快照、种入非空 USP 后恢复，再执行预览/导出，逐项比较项目、序列化存档、冻结蓝图、USP、模块实例和题材 ID：`src/content/__tests__/p2-project-content-cross.test.ts:109-149`。 |
| 四条规则中英作者文案 | 隔离副本脚本逐项读取规格 §2.3.1 的 4 条规则，对 title/evidence/label/promise 的中文、英文共 32 个文本逐字核对实现规则块，全部匹配；结果 PASS。 |

## 2. 独立运行与反证

在隔离副本 cwd 执行 `npm test -- --run src/content/__tests__/p2-project-content-cross.test.ts`，11/11 通过，退出码 0。随后每次仅对隔离副本生产实现改一个行为点；每次反证后还原并复跑，均恢复 11/11、退出码 0。

| 反证点 | 隔离副本临时改动 | 失败证据（预期规则 vs 实际结果） | 还原结果 |
|---|---|---|---|
| 双命中优先级 | `matches[0]` 改为 `matches.at(-1)` | 6 failed / 5 passed。胜出分布由预期 15/12/13/14 变成 13/10/15/16；两个 simulation 重叠格实际胜为 `carry_relations` 而预期 `verify_rules`；两个 action/shooter 重叠格实际胜为 `reinforce_conflict` 而预期 `rewrite_physics`；规则标签锚点亦失败。失败指向优先级规则。 | 恢复首条胜出后 11/11，退出码 0。 |
| 交叉 C 错绑 | 将胜出 C 的 taskId 从 `crossTask.id` 改为默认 `themeTask.id` | 6 failed / 5 passed。实际 `theme:crime`、`theme:mythology`、`theme:post_apocalyptic`，与预期 `cross:verify_rules:...` / `cross:rewrite_physics:...` 不符；逐格交叉 C 全对象断言及四重叠锚点失败。失败指向 C 必须绑定胜出交叉任务。 | 恢复交叉 task 绑定后 11/11，退出码 0。 |
| 规则级标签改为按格 ID | 分别对胜出标签和候选匹配标签拼入 `genreId:settingId` | 胜出标签变体 2 项失败：单格标签值不符，去重数 54 而非 4。候选标签变体 1 项失败：逐格预期 `cross-label:reinforce_conflict`，实际带组合后缀。失败指向稳定规则级 ID 和跨格复用。 | 两处恢复规则级 ID 后各自 11/11，退出码 0。 |
| B 承诺投影破坏 | 保持 B 类型结构但把所有导出 B binding 强制成 `loop/pressure` | 1 failed / 10 passed。首个题材 `crime` 的作者表期望为 `effects/clean`，实际得到 `loop/pressure`；逐格 B 完整对象断言失败。仅变更类型表达不触发失败，故反证使用了实际返回值扰动。 | 恢复 S1a B 投影后 11/11，退出码 0。 |

## 3. 交付边界

审核范围为 V0.3 §2.3、§8.2、§9 B1/B2 的 S1b 纯内容组合查询与导出。未审 S4a/S6a 的运行接线、工时结算或发售承诺兑现；相关状态仍由对应阶段审核。S1b 本次未发现阻塞缺陷，技术审核结论 **PASS**；是否由主 AI 置 ACCEPTED/推进状态由主 AI 裁定。

## 4. 补充证据与结论沿革

保留初审时的 **PASS_WITH_NOTES** 原始结论。初审注记为「四条交叉规则的 title/evidence/label/promise 中英值在全格测试中主要验证键可解析、内容非空；尚未逐条精确比对 §2.3.1 作者原文」。依主负责人后续要求，在同一隔离副本按冻结三方 SHA 完成精确核对，未修改共享生产源码和测试；现将原备注关闭，最终技术结论为 **PASS**。

### 4.1 四规则 32 项双语原文小表

以下各字段均以规格 `docs/tasks/BATCH-P2-004_内容层拼装与承诺对账.md` §2.3.1 作为期望源，逐条逐字检查实现 `rules` 对应规则块中中文和英文值；每个核对单元 8 项，共 32 项。差异列无内容表示全部精确匹配。

| ruleId | 任务标题 zh/en | 交付证据 zh/en | 标签 zh/en | C 承诺 zh/en | 差异 |
|---|---|---|---|---|---|
| `verify_rules` | 题材规则复验 / Setting rule verification | 交付两次核心玩法运行对照，记录玩家动作、触发条件成立或不成立时各自可见的结果，并与规则预期核对 / Deliver two core-play runs recording the player action and visible results with and without the trigger, checked against the rule | 规则可复验 / Verifiable rules | 核心玩法允许玩家对照验证一条题材规则 / Let players verify one setting rule through a core-play comparison | 无 |
| `rewrite_physics` | 双条件动作对照 / Two-condition movement check | 针对一条虚构物理规则，记录玩法中的一次开启和一次关闭对照 / Compare the same gameplay action with one fictional physics rule enabled and disabled | 世界会改变操作 / World-driven handling | 一条题材物理规则能改变同一操作的结果 / Let one setting physics rule change the outcome of the same action | 无 |
| `carry_relations` | 关系传导验收 / Relationship consequence check | 让同一选择在两个关系状态下产生可辨别结果 / Make one choice produce distinguishable outcomes under two relationship states | 关系改变后续 / Relationships with consequences | 让不同关系状态改变同一玩法选择的结果 / Let relationship state change the outcome of one gameplay choice | 无 |
| `reinforce_conflict` | 双目标对抗验证 / Competing objectives check | 记录一个带两项相互牵制目标的虚构对局，并验证取舍可见 / Record a fictional contest with two competing objectives and verify the trade-off is visible | 对抗目标有取舍 / Competing objectives | 在一个对抗场景里让玩家看见两个目标的取舍 / Show the trade-off between two objectives in one contested scenario | 无 |

### 4.2 补充独立复跑与四组隔离反证

本次以隔离副本固定的实现、测试、规格三方 SHA（见报告表头）为输入。冻结基线复跑定向命令仍为 `npm test -- --run src/content/__tests__/p2-project-content-cross.test.ts`，结果 11/11、退出码 0。下列每次反证只在隔离副本临时改生产文件单一行为；失败原因均指向目标规则。每次随即恢复原生产文件并重跑，均 11/11 复绿、退出码 0，最终副本三项 SHA 与冻结基线完全一致。

| 反证点 | 唯一临时改动 | 实际失败 / 期望差异 | 还原复绿 |
|---|---|---|---|
| 双命中优先级 | `matches[0]` → `matches.at(-1)` | 6 failed / 5 passed；胜出数 15/12/13/14 → 13/10/15/16；`simulation × crime/mythology` 实际 `carry_relations`，期望 `verify_rules`；`action/shooter × post_apocalyptic` 实际 `reinforce_conflict`，期望 `rewrite_physics`。 | PASS：11/11，退出码 0。 |
| 交叉 C 错绑 | 胜出 C 的绑定目标由 `crossTask.id` 改为 `themeTask.id` | 6 failed / 5 passed；实际任务 ID 如 `theme:crime`、`theme:mythology`、`theme:post_apocalyptic`，期望 `cross:{winner}:{genreId}:{settingId}`。 | PASS：11/11，退出码 0。 |
| 标签按格生成 | 对胜出标签及候选规则标签分别拼入 `genreId:settingId` | 胜出标签变体 2 项失败：单格常量不符且唯一标签数 54≠4；候选标签变体 1 项失败：实际带组合后缀、期望 `cross-label:{ruleId}`。 | PASS：每项恢复后均 11/11，退出码 0。 |
| B 承诺投影错误 | 保留结构但把输出 `promiseB.binding` 强制改为 `loop/pressure` | 1 failed / 10 passed；`crime` 题材规格期望 `effects/clean`、实际 `loop/pressure`，失败在逐格 B 作者绑定断言。 | PASS：11/11，退出码 0。 |
