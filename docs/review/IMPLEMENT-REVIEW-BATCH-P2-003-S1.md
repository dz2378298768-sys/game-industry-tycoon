# BATCH-P2-003 V2.5 · S1 独立编码复审

| 项目 | 记录 |
|---|---|
| 结论 | **PASS**（仅 S1 题材目录、立项／门禁接线、发售投影及旧档缺省兼容） |
| 审核人／日期 | `general-purpose-3`（独立编码审核），2026-11-29 |
| 设计基线 | `docs/tasks/BATCH-P2-003_开发流程主干与双评分.md` V2.5 §6 S1、§7 #2；原始目录取 `docs/design/品类与题材设计规格_V0.2.md` §5.1、§8.3、§8.4.1 |
| 本地实现版本 | `game-industry-tycoon-main-latest` 的 S1 整改工作区快照。`git rev-parse HEAD` 实测基线为 `8147f3b64fbffc8fa49988cd7e83459861f62586`；S1 代码及测试是该基线上的本地修改和未跟踪文件，**该 SHA 不是 S1 实现提交，无独立实现 commit**。见下方工作区内容指纹。 |
| 下游引用 | `docs/tasks/BATCH-P2-004_内容层拼装与承诺对账.md` V0.3 §8.1、§9 A3 的上游证据；不代替 P2-004 自身的验收或 READY。 |

## 1. 复审结果与真实用例

| 核查项 | 实现路径 | 验证证据 |
|---|---|---|
| 目录和值域 | `src/content/themes.json:2-21`；`src/content/themes.ts:40-63` | `src/content/__tests__/themes.test.ts:6-35` 的独立期望逐项锁住 20 个题材 ID、80 个向量值、20 个年代锚、33 个显式成本偏向、60 个显式客群偏移；`:51-66` 的 120 格运行时亲和验证覆盖 60 个显式偏移和 60 个默认值，锁定字面系数 `1.25 / 0.80 / 1.00` 及未知值的纯算术回退。独立对照 V0.2 逐项无数值错位，以 §8.4.1 明细为准。 |
| 年代仅为元数据 | `src/application/mediators/game-world.ts:1305-1316,1327-1329,2264-2266`；V2.5 §1 第 2 步只要求选定品类和题材，未新增题材年代门 | `src/application/__tests__/rec03-project-creation.test.ts:123-154` 从 1970 年实际立项至发售。另独立运行 1970 年 12×20 个 REC-03 预览、实际创建及冻结快照检查，**240/240** 通过；再对 20 个题材各以 `earliestYear` 年 1 月 1 日及其前一日调用真实预览和立项，断言 Project、冻结蓝图、两路门禁的 ID 一致，**40/40** 通过。 |
| 未知题材拒绝，无副作用 | `src/application/mediators/game-world.ts:1305-1316,1327-1329,1356,2264-2266` | `src/application/__tests__/rec03-project-creation.test.ts:156-171`：同一未知 ID 分别经过 REC-03 预览、REC-03 提交、普通 `createProject`，均返回 `PRJ_THEME_UNKNOWN`，且承诺账本逐项相同、无新增 Project。目录算术查询返回中性与命令拒绝是两个不同契约。 |
| 立项、快照和交付门 | `src/application/mediators/game-world.ts:1273,1299-1302,1359-1368,2302-2313`；`src/simulation/services/project-service.ts:144-148`；`src/application/mediators/delivery-gate-context.ts:178-189,355-361` | REC-03 实际立项写 `Project.settingId` 和 `FrozenBlueprint.positioning.settingIds`；交付优先读冻结快照，无快照时用 Project 派生。兼容投影定向断言见 `src/application/__tests__/p1-execution-boundaries.test.ts:76-88`，不将该夹具单独视为真实立项证据。立项后冷读真实证据见 §2。 |
| 发售权威投影及冷读 | `src/simulation/services/project-service.ts:408-418` 的共享 Product 构造从 `launched.settingId` 生成 `Product.settingIds`；玩家与 AI 共用该构造（`src/application/mediators/game-world.ts:2353,3210`）；存档声明 `src/infrastructure/storage/save-schema.ts:129,245` | `src/application/__tests__/rec03-project-creation.test.ts:123-154` 从实际立项经五学科生产、运行时门禁通过、真实交付及发售，断言成立及重建 GameWorld 后仍为 `['sci_fi']`；`src/application/__tests__/integration.test.ts:44-118` 还验证普通立项实际上市和冷读。 |
| 旧档缺省 | `src/infrastructure/storage/save-schema.ts:129,245`；`src/application/mediators/game-world.ts:3492,3551` | `src/infrastructure/__tests__/save.test.ts:126-142` 验证旧形态 Project 不带 `settingId` 可解析且不补写题材；另在真正不传题材的立项、双冷读、门禁和上市链中分别确认 Project 缺省、门禁数组为空、上市产品及重建后均不生成 `settingIds`（见 §2）。 |

## 2. A3 补充独立运行证据

使用 Vite SSR 在同一工作区载入真实生产模块，未改源码或注入题材字段。固定 `seed=73`、旧街机平台、`simulation` 品类；年代检查仅将模拟日期置为锚点前一日或当日，然后走同一真实命令。以下是仓库测试之外的独立复验，不冒充已提交的 Vitest 用例：

1. 正例传 `sci_fi`，兼容例省略题材；两组分别调用 `createExecutionProject`，由 `world.projects` 和 `serialize().rec03Snapshots` 检查相同项目的 ID 和冻结 `positioning.settingIds`，同时检查采用冻结快照和无快照投影的门禁输入。
2. 在上市前执行 `serialize()` → `JSON.stringify` / `JSON.parse` → `parseSave` → 新 `GameWorld.restore`，检查项目、已登记的冻结快照、两路运行门禁输入；用重建后的世界继续聘用和运行五学科，直至交付门通过，再调用真实交付与 `launchProject`。
3. 对返回 Product 检查正例题材为 `['sci_fi']`、兼容例不含 `settingIds`；再将发售后世界做同样的 JSON 冷读，按 Product ID 查回并重复断言。

运行结果：`earliestYearBoundary=40`；`sci_fi` 和省略题材两个案例均为 `coldProject=true / gate=true / coldProduct=true`，进程退出 `0`。另外，稍早独立对照规格明细实测亲和 **120/120** 格（含默认）以及 1970 年当日 **240/240** 组真实立项均通过。

最终补测版的独立定向 Vitest：`themes.test.ts`、`integration.test.ts`、`rec03-project-creation.test.ts`、`p1-execution-boundaries.test.ts`、`save.test.ts` 共 **5 文件 / 50 用例通过，退出 `0`**。主代理另提供同轮四命令结果：全量测试 **138 文件 / 1460 用例**，`typecheck`、`lint:check`、`build` 均通过；不将该结果计为本报告作者亲跑。

## 3. 本地实现指纹与结论边界

以下为归档时从工作区读取的 `git hash-object <path>` 内容指纹，不是 commit；可用同命令核对所引用的快照：

| 文件 | 内容指纹 |
|---|---|
| `src/content/themes.json` | `0b9e012d602897ee40f40a43b79e71ee78d399d4` |
| `src/content/themes.ts` | `5ad9752e9ff7f7160df1df7aab706a8524adf109` |
| `src/content/__tests__/themes.test.ts` | `d7708f5d6dbb239853bf36c51fa9abbcbc05278f` |
| `src/application/mediators/game-world.ts` | `c4b662e8829b0c6c30b15d48ef019ab31718566e` |
| `src/application/mediators/delivery-gate-context.ts` | `0f0bf056b9c0b6ef7f6e0f6e671c3e9ebf5ce160` |
| `src/simulation/services/project-service.ts` | `3dcfb95920cb53d348ad905d5236453de9cc9f6d` |
| `src/domain/entities/product.ts` | `69cbe8240087227a7ef1e29447346f6416d9d9f9` |
| `src/infrastructure/storage/save-schema.ts` | `cca66a52e1327653cadaccd99f442ef7753d285f` |
| `src/application/__tests__/rec03-project-creation.test.ts` | `01a8a3d22f76d5ab290c50e6a53e7800c3fb84e8` |
| `src/application/__tests__/integration.test.ts` | `cf5adbfb94afc5eefe370996aa8fe11758df61a7` |
| `src/infrastructure/__tests__/save.test.ts` | `ba5bf9851c42a882c3f49ac95163f14ebfe047c3` |

原三项阻塞（发售丢失题材、年代硬拦截/未知题材预览不一致、目录回归证据不足）均关闭。**S1 PASS 不覆盖 S2–S6、实际题材工作量映射或整批 v3→v4 迁移**；本次旧档结论只针对 S1 字段缺省与往返。P2-004 A3 可引用本报告登记上游证据，其自身静态查询、未知/缺省不生成内容及不写存档的断言仍由该批验收。
