# TASK-P2-002-S2-RUNTIME-01：预算模式单日隔离执行与一次提交

# History: V0.1 archived scope (no write authorization)

| 任务书字段 | 历史内容（已撤回） |
|---|---|
| 编号 | P2-002-S2-RUNTIME-01 |
| 名称 | Runtime Host 稳定根与服务代理 |
| 目标 | 为后续预算日事务建立稳定公开 facade 与绑定所属 context 的根；公开服务引用身份稳定，日结提交只允许经 base 校验后单点切换 currentRoot，且不改变既有行为。 |
| 背景 | P2-002 S2 的预算日结需要在可丢弃运行态上推进，并在整日成功后发布；旧 `intent` 日结和既有公开服务调用契约必须保持不变。此卡只建立 Host/root/context 运行态基础，不实现日结事务。 |
| 规格及版本 | `docs/tasks/BATCH-P2-002_POP底层换血.md` V0.4-S2-R3 冻结版 §6.1–6.2；独立设计审核 `docs/review/GDR-REVIEW-BATCH-P2-002-V0.4.md` §7 判定 S2 设计 PASS。 |
| 范围 | 1. `src/application/mediators/game-world.ts` 的状态字段与装配段；2. 同目录新增运行态/Host 模块；3. 新增 `src/application/__tests__/runtime-host.test.ts`。新增文件仅按本任务门禁逐步创建。保持改动限制在以上范围。 |
| 非范围 | 不改 `advanceSimulation`、预算草稿推进/提交逻辑、旧日结分支、销售日集成测试、冻结规格；不改其他既存未提交文件；不实现服务的通用 Proxy 克隆，不通过存档 replay 或有损序列化复制带私有槽状态的服务；不提交 Git commit。A16/A17 不计入本任务阶段通过。 |
| 依赖 | R3 §6.1–6.2；S2 设计 PASS；主 AI 已提供基线：`npm run test` 141 files/1524 passed，`npm run typecheck`、`npm run lint:check`、`npm run build` 均 exit 0。编码前须由主 AI 确认本任务书准入，并解决/明确共享工作树既存改动归属，确保不覆盖其他代理工作。 |
| 功能要求 | 1. Host 持有唯一 currentRoot；候选根须以 expected base 身份校验后才能单点切换，拒绝 stale base，不部分发布。2. root/context 与所属 context 绑定；构造、读档、既有赋值及 API 使用兼容。3. 对外公开 facade 对象身份稳定，内部服务按所属 context 运行；不得用通用 Proxy 克隆带私有槽服务。4. 稳定方法派发须正确支持方法先 bind 后 spy：`scheduler.executeDay` 先 bind 捕获的原方法在后续 `vi.spyOn` 后仍直接派发当前 delegate，不递归进入 spy。5. 兼容公开读取 `sales.deps.projectCreationIndexById`。6. `finance.getLedger().postTransaction` 的 spy 必须观察到内部 personnel 使用同一真实账本，聘用回滚仍通过旧断言。7. `calendar.currentDayIndex` getter 使用 delegate 作为 receiver；保留 `setSpeed`/`getSpeed` 行为。8. 两个 GameWorld/Host 实例互相隔离，不串根、不串服务状态。9. 旧 `intent` 路径、构造/读档、公开赋值/API、加载行为不变。 |
| 数据接口 | 在不改变 `GameWorld` 既有公开 API 的前提下，增加内部运行态/Host 表示：具有所属 context 的 root、当前 root 读取以及 expected-base 校验的单点切换接口。根必须包含完成运行所需的状态与服务引用；面向现有公开服务采用稳定 facade，保证方法 receiver、早期 bind、后续 spy、公开依赖读取和真实共享账本语义。具体类型/字段须遵循既有代码形状；若需改变公共契约，立即停止并报主 AI，不自行扩展。 |
| UI | 无 UI 变更。不得改 UI 文案、布局或交互。 |
| 异常 | stale base 发布必须拒绝且 currentRoot 不变；不得出现部分切换。不同 context 间读写隔离。不得吞掉服务异常或改变旧错误行为。发现接口契约无法在授权范围内兼容、需改非范围文件或遇到冻结规格矛盾时立即停止并报告主 AI。 |
| 测试 | 新增 `src/application/__tests__/runtime-host.test.ts`，优先覆盖：冷读切换后的稳定已缓存方法仍派发当前 delegate；旧方法先 bind、后 spy 的 scheduler 链不递归且按兼容方式可观察；两个实例相互隔离；stale base 失败且根不变；读档/构造与旧公开 API 兼容。按需验证 getter receiver 与 shared ledger spy。另运行 `market-simulation-service.test.ts` 和 `input-guards.test.ts` 定向兼容回归，使用单 worker；不得修改这两个测试或 `sales-daily-integration.test.ts`。不以 A16/A17 作为此卡通过依据。 |
| 验收 | 1. 任务书经主 AI 确认后方可写生产代码。2. 限定文件改动符合范围，无冻结规格和禁改文件变动。3. 新增测试覆盖要求中的 Host/root/facade 与兼容行为且通过。4. 定向回归 `market-simulation-service.test.ts`、`input-guards.test.ts` 在单 worker 下通过并记录准确退出码。5. 实施后由编码者自验并报告文件清单、测试命令/准确退出码、兼容及存档说明、未完成项；四命令基线由主 AI 统一安排，未经授权不重复并行运行。6. 独立编码审核另行执行；本任务不自审、不提交。 |
| 交付物 | 本任务书；实施获准后由编码代理生成 `docs/DELIVERY-P2-002-S2-RUNTIME-01.md`，记录修改文件、设计映射、准确测试证据、兼容/存档说明及风险；独立审核代理另行生成 `docs/REVIEW-TASK-P2-002-S2-RUNTIME-01.md`。任务书不是实施或审核结果。 |
| 禁止事项 | 不改冻结规格；不动 `advanceSimulation`、预算推进/草稿、旧日结分支及 `sales-daily-integration.test.ts`；不改未授权文件、不覆盖既存改动、不提交；不改变既有公开 API、存档 schema、加载和旧行为；不通用代理化/克隆带私有槽服务；不把未经主 AI 确认的任务书当作生产代码授权；不得将自验材料冒充独立审核。 |

## 版本状态与历史决定

- V0.1 原 Host/facade 卡已撤回，未改生产代码。
- V0.2 独立审查为 REVISE_REQUIRED，具体理由见历史记录；不作为现行范围。
- V0.3 为现行实施任务书。独立复核 PASS（2026-11-29，审核者 runtime-boundary-audit），确认 R1–R4 在任务书层关闭；完整 A16/A17 验收仍独立。2026-11-29 主 AI 已完成当前工作树基线：全量测试 141 files/1524 passed、typecheck、lint:check、build 均退出码 0。A17 文件交割已由主 AI 接管。主 AI 现正式标记 READY，仅授权 V0.3 范围。
- R3 §7 批次玩法设计 PASS 保持不变；新增运行时接口/数据边界按受影响部分定向复核。


## V0.3 实施任务书（独立设计复核 PASS；主 AI READY，2026-11-29）

2026-11-29 文件交割：A17 排序测试写入工作已结束；主 AI 接管 `src/simulation/__tests__/sales-daily-integration.test.ts`。本卡 READY 后仅将该文件的预算故障注入接点交给 Runtime 单写入者；须保留乱序、逐笔流水、双产品及已落盘返工原有断言。A17 完整验收仍未关闭。

| 字段 | 约定 |
|---|---|
| 编号 | P2-002-S2-RUNTIME-01 V0.3 |
| 名称 | 预算模式单日隔离执行与一次提交 |
| 目标 | 预算日失败不改变公开世界、账本、缓存和事件；连续多日只保留此前成功日。 |
| 背景 | V0.1 状态代理不能隔离词法回调；V0.2 独立复审退修 R1–R4。 |
| 规格 | 冻结 P2-002 V0.4-S2-R3 §6.1–6.2、A16/A17；批次设计 PASS 不替代本补案复核。 |
| 范围 | 单写入者独占 `src/application/mediators/game-world.ts` 的装配、预算冷读/执行入口、单日发布、预算模式对外路由与状态兼容；新增同目录运行态模块；按复制表为 `src/simulation/services/market-simulation-service.ts`、`refund-service.ts`、`personnel-service.ts` 增加精确复制；允许调用但不改 Project/Employee 服务。预算故障机制测试独占 `src/simulation/__tests__/budget-day-runtime.test.ts`。A16 完整集成测试由后续 A16 集成批次独占；A17 文件暂由 #5 独占，完成后须明确交割，Runtime 卡才可修改其中预算故障 seam。 |
| 非范围 | 不改正式 intent 接线、经济规则、调度阶段顺序、默认模式、v3 schema、UI 或存档迁移语义。既有 ledger、finance、scheduler、factory 文件只读；不实现完整 A16/A17 验收矩阵。 |
| 依赖 | 定向独立复核通过、主 AI 确认当前四命令基线和 READY；A17 文件须先明确交割。 |
| 功能 | 独立执行实例精确 fork，依次推进日期/RNG、AI/团队预步、既有 scheduler、草稿服务及人事投影、现金与事件校验；校验 base 后单根交换；失败原样抛出。 |
| 数据接口 | 仅预算模式使用稳定公开转发；内部 hook、复制协议、运行根不可进入存档或升级为玩家 API。 |
| UI | 无界面变化；保留交付页面真实点击与 UI 禁用回归。 |
| 异常 | 同实例预算重入写拒绝，故障原样传播，finally 释放，另一实例不受影响；intent 原样。 |
| 测试 | `src/simulation/__tests__/budget-day-runtime.test.ts` 为本卡独占预算原子机制测试；`src/application/__tests__/runtime-host.test.ts` 只测稳定读口/模式路由兼容；允许修改 `src/simulation/__tests__/market-simulation-service.test.ts` 迁移预算 hook。A17 `sales-daily-integration.test.ts` 由 #5 持有，交割后才允许本卡修改其预算故障 seam，原有业务/逐笔断言必须全部保留。A16 完整矩阵另属后续集成卡，不得由本卡测试冒领。 |
| 验收 | V0.3 逐槽复制表、锁/重入与已提交态反例、预算模式及 intent 兼容矩阵、两种原子故障反例、类型/lint/build/全量测试真实退出码通过；A16 完整矩阵与 A17 逐笔验收均为后续独立门槛，不因本卡通过自动通过。 |
| 交付物 | 本任务书、`docs/DELIVERY-P2-002-S2-RUNTIME-01.md` 和独立 `docs/REVIEW-TASK-P2-002-S2-RUNTIME-01.md`。 |
| 禁止事项 | 不重放存档克隆，不临时切公开根，不丢弃或静默替换状态，不降低原断言；不提交、不覆盖其他工作。 |

### 逐槽复制与装配

同一次 fork 使用一个带对象身份映射的数据图复制器，只复制数据，不复制服务、函数或闭包。测试既覆盖源中同对象的别名，也覆盖同 ID 但不是同一对象的情况。

| 槽 | 分支策略及必须保持的关系 |
|---|---|
| 世界、项目执行索引、REC03、REC04、交付门、AI 日志 | 同图复制 `world`、`executionProjects` 双键、`rec03Snapshots`/`rec03Requests`、`rec04RecruitingGuardByCompany`、`deliveryGateEvaluations`、`aiDecisionLog`。执行双键保留同一草稿对象；REC04 私有槽与 world 切片原来相同则共享草稿副本，原来不同则保留差异。 |
| 位次、人事序列、日期、随机、模式 | 位次 Map 精确复制并由草稿销售引用；原值复制 `employmentSeq`，不能从存档重算；新日历保留日和速度，RNG 按 `state()/restoreState()` 精确复制；按构造选项保留已解析模式和 AI 开关。 |
| 财务 | 现有 `FinanceService.fork()` / `UnifiedLedger.fork()`；保留现金基线、开户/冻结、承诺、交易顺序、幂等、同一流水在索引中的关系与双向冲销。所有相关服务使用同一分支 finance。 |
| 员工/项目/人事 | 复制 Employee/Project 自己的列表而非按 world 重建，保留条目在原图的别名和差异；Personnel 显式复制 persons、employments、candidates、personEvents、pendingHires、snapshot、params（含两者原有别名）；ID 工厂重新绑定分支 receiver。 |
| 销售/退款 | 销售复制 explainCache、latestDemandFeedback、warnings，并用分支依赖重新装配；退款精确复制 postedUnitsByRecord、countedBatchIds、indexSeeded、dueIndex、indexedBatchCount、lastIndexedBatchId、scannedThroughDay、appendedTxKeys、eventIds。桶按对象身份复制，包括已被 world 替换的旧批次；不得按 ID 改挂。 |
| 回调及配置 | 真正构造分支 receiver；在最终 finance/RNG/位次 Map 就绪后统一装配 personnel、employee、project、refund、marketing、contract、sales、scheduler。人员及执行阶段词法回调不得从父实例复制。冷读继续沿旧迁移/replay 初始化，热 fork 不调用。固定内容输入可以共享；预算真实外部接点是 demand scopes/内容查询，只能返回固定输入，不得写外部状态。草稿内懒迁移诊断延后到发布成功，不进入存档或游戏事件。 |

### 模式路由、读取和重入

- `intent` 保持原实例与内部虚调用，不经预算代理；`budget` 的对外 GameWorld 命令以公开 receiver 执行于已提交根，只有预算单日业务链用真实工作 receiver。公开已缓存服务与绑定的方法按当前 committed delegate 调用，getter 使用真实 delegate 作 receiver。预算冷读成功才切根；原始 world/账本/Map/实体是根内引用，不承诺跨根更新。
- 预算日锁内使用显式白名单：公开 world/日期只读、calendar 的日期/速度读、finance 余额和账本只读查询；未列入的 GameWorld/服务调用默认拒绝。`listCandidates`、`listPendingHires`、`previewRecruitImpact`、`getDeliveryGateEvaluation` 不属纯查询；命令、服务写调用、赋值、restore 和再次 advance 拒绝。原始可写对象在日结回调内仅允许读，调用方不得经预存引用改写，不承诺拦截任意对象深写。锁按实例持有，finally 释放。
- 窗口外保留 `world = …` 和深写、预算 `executionProjects` 既有夹具访问以及 `sales.deps.projectCreationIndexById`。预算模式明确拒绝替换整个服务对象（不接受无法保真 fork 的任意实例，不得接受后静默丢弃）；旧 intent 的字段赋值语义不变。复核须裁定这一有意限制及其现有调用影响。实例级 spy 与通过真实账本安装的既有即时 spy 必须保持观察原调用路径。

### 必跑反例（V0.2 补充复审）

- 同时回归 `sup01-real-player-e2e.test.tsx` 和 `code07b-e2e.test.tsx` 中的真实内部交付登记 spy。预算推进锁须在**调用时**检查：推进前已绑定的公开写方法与回调内新取得的方法都不得写入；推进前缓存和推进中取得的 raw 引用均受只读前置约束。
- 退款过账后验证同 ID 的桶内旧对象仍为 `pending`、world 新对象为 `posted`；复制后两者仍不同且不与源共享。对未替换批次验证草稿桶与草稿 world 保留同一引用。常规非注册拒账留下的 `pending` 不得因热分支重置游标而在次日重扫。
- 销售拒账反例使用正常生产需求输入形成非空销售批，注入严格限定该次 `MarketSimulationService` 销售入账，验证 `market-simulation-service.ts` 现有 `SALES_POSTING_FAILED` 分支及整日回滚；不得拦截 GameWorld AI 资产交易的 `bulkPostTransactions`。
- **本卡只验原子边界机制**：后置草稿接点真实完成当日到期退款并冲销另一笔旧销售，检查交易正反引用/索引后抛错；同时验证公开读取仍为 committed。该用例用已经存在的生产状态，不声称满足完整 A16 的候选归属市场矩阵。
- **完整 A16 是后续集成退出门，不能由本卡降格或替代**：其真实 AI 上市进入足以改变归属的低余量池、另一 AI 真立项、固定 28¢ 键排序及反转候选 ID 的无账本负对照、同一起点内存/冷读重试/成功三支，逐款预算键/销量/记录/账本毛额与引用比较，以及 R3 规定的首评/最近摘要和品牌 D+1 状态均须在相应生产写入卡完成后另行验收。当前 `latestMarketFeedback`、`caliberVersion`、上市品牌与 D+1 结转缺口不得用 undefined、空池或测试注入伪造通过。完整 A16 的新增测试文件由后续集成 owner 独占；本卡测试另用独立 `budget-day-runtime.test.ts`。

### 故障接点、反证及写入交割

- 预算销售草稿在 `MarketSimulationService.simulateDailySalesWithDemand` 的 `finance.bulkPostTransactions` 调用处测试拒账：只对分支实例、只对该次非空销售批，进入真实拒账处理分支；生产无注入时仍直接调用原过账函数。不得跳过 scheduler 或模拟假销售。
- 草稿 scheduler 返回后、最终对齐和验证前，内部的每实例同步后置接点可读取草稿 world/finance。真实退款后冲销另一笔旧销售，验证草稿中的正反向关系并故障退出；注入期间公开账本、人员、日期、缓存和事件仍为旧态。另测最终现金断言失败、第二日失败只保首日、锁内拒绝副作用查询/服务写/重入且另一实例能推进，锁释放后同一世界可重试。
- 不改变正式模式的 spy 接缝。测试覆盖预算服务绑定方法跨提交/冷读、已热缓存的成功与失败日、旧批次引用拓扑、两种模式的现有兼容矩阵与原 v3 冷读。`market-simulation-service.test.ts` 的 budget spy 迁移到后置接点；`sales-daily-integration.test.ts` 在 #5 完成及交割前只读。两处接点无默认效果，不公开或返回草稿，也不写存档。

## History: V0.2 technical proposal (REVISE_REQUIRED)

**独立复审结论：REVISE_REQUIRED。** 独立执行实例可行，但 V0.2 未达到编码准入。R3 批次玩法设计 PASS 不变；以下四项须进入下一版任务边界，并通过定向复核。

- **R1：区分纯查询与有副作用的查询。** 预算推进锁内仅允许白名单纯查询（例如读已提交日期、现金余额）；`listCandidates`、`listPendingHires`、`previewRecruitImpact`、`getDeliveryGateEvaluation` 会补池、人事迁移、记承诺或写缓存，锁内拒绝。GameWorld 命令、公开服务写方法、属性 setter、restore 和再次推进同样拒绝；锁按实例隔离，`finally` 释放。原始 world/ledger/Map 在推进外保留既有写法，回调内禁止经预存原始引用改写，不承诺检测任意深写。
- **R2：补逐槽复制及装配表。** 对 world、执行双索引、REC04、员工与项目服务缓存用同一分支对象映射保留原别名和原本不相等的对象；人事切片、参数与快照按实际槽复制，不用 hydrate 冒充。保留退款扫描游标、去重及桶内已被 world 替换的旧批次引用，不按 ID 强行重绑；显式复制销售三缓存。最终 finance、RNG、创建位次 Map 齐备后统一装配分支闭包。冷读继续走 v3 迁移与 replay，热 fork 不走冷读。预算真实输入来自 demand scopes 与内容查询，输入须是固定只读；懒迁移诊断若发生在草稿内，需缓冲至成功发布或明确不发出。
- **R3：确定两种模式的兼容路由。** Intent 保留原 GameWorld receiver 与服务调用链；预算只在日内使用独立 receiver，外部继续读已提交对象。保留 budget `executionProjects` 的既有夹具读写，不提升为公开 TS API。对原 public 服务 setter 逐项定义可 fork 替换与显式拒绝策略，禁止接受替换后在下一日静默丢失；继续保留 `world = …` 和推进窗口外的深写。上述兼容矩阵中的原测试不得降低断言。
- **R4：确定两处预算故障接缝。** 每实例同步、默认无效果：在真实草稿销售批量入账处可注入拒账；真实 scheduler 返回后、最终校验与发布前可对草稿账本冲销另一笔旧账并抛错。后置接点迁移两个预算 scheduler spy，保留 intent 的原 spy；本卡不承诺 A16 市场场景，完整 A16 后续按 §76–77 的独立集成门验收。A17 文件在 #5 交割前不动。

**V0.2 复审记录（REVISE_REQUIRED）：** R1–R4 在 V0.3 主任务表与 §逐槽复制、模式路由、故障接点中已响应。V0.3 不构成生产编码授权，待本轮最终独立复核与主 AI READY。

1. **执行和发布分离。** 保留真实 branch-owned receiver 的现有方法体与实例字段，正常构造工作实例，使 `personnelTick` 和 `advanceProjectsBeforeCashCheck` 的词法 `this`、售后注册查询、项目/人事钩子均属于该实例。禁止用 `restore()`、serialize/replay 复制热运行态。实现上可抽真实内部 `GameWorldRuntime`，或以等价、可验证的同类内部构造方案实现；不得复制原型槽或重用捕获旧 receiver 的闭包。正式 `intent` 保留当前公开真实 GameWorld receiver 和同实例内部 spy 语义；budget 分支每日独立 fork，并共用原 `DailyScheduler` 业务阶段。
2. **精确复制与重绑。** 装配区和执行类由一个写入者连续负责。预算 fork 隔离 `world`、日历日期/速度、RNG 完整状态、财务分支、执行双索引、项目位次、人事序号、REC03/04、交付门、AI 日志及全部可观察服务缓存。使用账本/财务现有 `fork()`；销售、退款、人事按各自显式复制和重绑能力交割。引用关系在草稿内保留：执行双索引共用对象，销售依赖指向草稿位次表，退款游标及桶中的批次按原引用关系隔离，人员/调度等持有同一真实草稿账本。默认 provider 必须只提供固定只读输入；扩展 provider 不得写已提交运行态或产生待回滚外部副作用。
3. **公开兼容与重入。** 公开字段读/写先盘点实际消费者；公开服务句柄和早绑调用动态转发至已提交真实服务，真实实例作为方法与 getter 的 receiver。`world`、原始 ledger、Map 和实体仍是其所属根的直接引用，不承诺缓存这些对象后跨根更新。整个预算日同步执行期间，外层方法和属性 setter 的重入写入、再次推进及读档明确拒绝；外部不得通过事先获得的原始引用在调用期间反向修改已提交世界，技术复审须确认生产调用点符合此约束。公开读只见已提交态；不临时换根，也不让回调持有外层代理。
4. **提交边界和故障接点。** 草稿按现有先后完成日期/RNG、AI、人员预步、日结，再做现金一致性、服务缓存及员工视图对齐，计算当日事件增量；仅当 expected base 仍有效时一次交换已提交实例，然后发布成功日事件。原故障原样抛出，未过校验草稿不得发布，多日推进保留较早成功日。预算测试通过草稿本地接点，在生产退款后冲销一笔不同的旧交易，再核对草稿索引并抛错；公开读同时只能见旧账。另审核现有 budget scheduler spy 的故障接点迁移，保留 intent 的先 bind 后 spy 行为。`sales-daily-integration.test.ts` 须由 A17 维护者明确交割后才能更改此接点。
5. **既有调用兼容矩阵。** 不把私有执行索引升级成新增公开 API；按现有用法保留实际 JavaScript 属性语义并逐项回归：`src/ui/__tests__/sup01-real-player-e2e.test.tsx:40,103–106` 对公开实例 spy `submitDeliveryForProject` 与内部 `this.registerDeliveryGateEvaluation`，两者必须仍可观察；`src/application/__tests__/rec03-project-creation.test.ts:49` 对同一 `executionProjects` 删除 exec/legacy 双键、真实 budget 上市及 v3 往返；`src/ui/__tests__/p07-p08-panels.test.tsx:82` 清空该 Map 后 UI 显示评估不可用并禁用确认；`src/simulation/__tests__/c1-bankruptcy-restructuring.test.ts:257` 直接设置 `aiCompetitionEnabled` 后调用同实例 `runAiMonthly(0)`，验证真实资产出售及双方余额/现金基线。方案不得让 `intent` 内部方法调用绕过公开对象 spy；若 budget 需不同内部 receiver，必须分别定义/测试两个模式的属性与 receiver 契约。
6. **复审与验收。** 先核对构造/读档兼容、测试接点、可变状态清单、公开写口与生产回调；确认不需要改变冻结的玩法、默认模式、比较器和存档结构，再确认精确文件与阶段。实施反证至少覆盖错绑草稿闭包、公开读取提前看到草稿、退款与旧账冲销后失败、最终现金断言失败、多日部分提交、读档续玩，以及旧 `intent` 行为。S2 原验收项不删减。
- 兼容验收补充：scheduler 先 bind 后 spy 的调用链、`sales.deps.projectCreationIndexById`、finance 真实共用账本、calendar getter receiver 及 speed API，均按主 AI 补充条款纳入。
- 既存工作树状态：开始时发现多项未提交改动，包含 `game-world.ts`、`create-game-world.ts`、`delivery-gate-context.ts` 及明确禁改的 `sales-daily-integration.test.ts`。主 AI 以已通过四项检查的当前工作树为基线，指定本卡编码者独占 `game-world.ts` 的状态与服务装配段，保留该文件既存差异，不整文件重写、不清理工作树。`create-game-world.ts`、`delivery-gate-context.ts` 均只读；`sales-daily-integration.test.ts` 由 A17 编码者独占。如果授权段落出现新的外部写入，或现有逻辑无法兼容保留，停止并报告。
