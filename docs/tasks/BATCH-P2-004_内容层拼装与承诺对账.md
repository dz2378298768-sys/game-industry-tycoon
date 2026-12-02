# BATCH-P2-004 内容层：三层拼装与承诺对账

| 项 | 值 |
|---|---|
| 版本 | **V0.3**（S1a ACCEPTED，见 `docs/review/IMPLEMENT-REVIEW-BATCH-P2-004-S1A.md`；S1b ACCEPTED，见 `docs/review/IMPLEMENT-REVIEW-BATCH-P2-004-S1B.md`，沿用同一已验收题材目录；S4a/S6a R2 独立设计 PASS，见 `docs/review/GDR-REVIEW-BATCH-P2-004-V0.3.md` 的双轨窄修版复审，仍待各自上游实现验收及 READY） |
| 落档 | 2026-11-29（初稿 11:40） |
| 整改依据 | `docs/review/GDR-REVIEW-BATCH-P2-004-V0.2.md` §2 的 B1–B4 及依赖门禁。S4a/S6a 另送独立审查。 |
| 关联 | `BATCH-P2-003_开发流程主干与双评分.md` V2.5（设计基线，S1 实现验收另见 §8）；`品类与题材设计规格_V0.2.md` §5 / §8.3 / §8.4（目录来源，仍为 DRAFT）；`设计台重构规格_C方案_v1.0.md` §4（档位解锁） |
| 定位 | 给 P2-003 的六步链路补上「**内容从哪来**」这一层。P2-003 定的是流程与评分，本批定的是**内容如何由 12×20 组合生成**，以及**立项时的承诺如何在发售后对账** |

---

## 0. 一句话

**P2-003 定完了「怎么做一个项目」，这一层补的是「这个项目长什么样」。**

玩家选完品类＋题材后，立项书应说明做什么：六条品类维度任务、一条题材专属任务，命中交叉时再加一条（通常 7–8 条），列出工时分配与三条可在发售时对账的承诺。中途设计按组合显示内容，但操作仍是原六维。售后保留 P2-003 的匹配度、质量，再加独立承诺兑现度；承诺不成为发售硬门。以下新增规则均为送审候选，不以此稿修改已过审的 P2-003。

---

## 1. 上游现状与内容缺口

| 缺什么 | 现状证据 | 后果 |
|---|---|---|
| 题材元数据已由上游承担 | P2-003 V2.5 §6 S1；工作区已有 `src/content/themes.json:1-22` / `src/content/themes.ts:1-39`（在制证据，不等同已验收） | 本批只补类型命名、题材表现、专属任务及承诺模板，不重建目录和 `settingIds` 路径 |
| 没有「设计任务」这个对象 | `grep "designTask\|workItem\|taskList"` 在 `src/` **零命中** | 设计只剩六维开关，玩家看不到「这一款要做哪些事」 |
| 交叉卖点未投影到售后 | `src/domain/entities/product.ts:8-22` 没有交叉标签字段；现有 `PositioningProfile.sellingPoints` 属于蓝图 USP（见 §5.3） | 本批不能借用蓝图卖点字段冒充只读标签 |
| 独特度只是市场饱和度 | `genreNovelty01 = unique01 = clamp(1 − 同类产品数/8, 0, 1)`（P2-003:433，V0.2 §7） | 「组合有创意」和「市场上没人做过」是两件事，现在只有后者 |
| 只有 2 个核心模块 | `rec03-content.ts:17-21`，12 品类共用 | 已知欠账 C1（P2-003 §10 O3） |

⇒ P2-003 负责让 240 种组合可选、可判契合；P2-004 负责让组合有可验收的内容差异，不把上游在制当成缺失，也不替上游判定通过。

---

## 2. 三层结构

### 2.1 类型模块（12 个，每个给 6 条命名）

类型决定**总量与骨架**，它已有的 `complexityMultiplier` 保持不变，新增的是「这一维在这个品类里叫什么」。

以下为 S1a **完整候选作者表**。`中文 ／ EN` 是同一稳定文案键的两份值。A 的正文承诺采用对应维度的可定稿档位，主题化维度名用于定位选项。V0.3 的 12 个品类均绑定核心循环的进取档 `pressure`，使首作也能兑现 A，详见 §6.1。具体关卡、支线、动作效果等只可放在明确标为「举例」的说明中，兑现证据只认上市生效档。

| `genreId` | `loop` | `art` | `music` | `effects` | `scope` | `soundtrack` | A：绑定与文案 |
|---|---|---|---|---|---|---|---|
| `arcade` | 高分循环 ／ High-score loop | 目标辨识 ／ Target visibility | 开局节拍 ／ Opening beat | 连续得分反馈 ／ Streak feedback | 局内挑战规格 ／ Run challenge format | 单局铺底 ／ Run soundtrack | `loop=pressure`：高分循环采用压迫档 ／ Use the Pressure preset for the high-score loop |
| `puzzle` | 谜题体系 ／ Puzzle rules | 线索辨识度 ／ Clue visibility | 解谜动机 ／ Puzzle motif | 解答反馈 ／ Solution feedback | 谜题变式规格 ／ Puzzle variant format | 解谜氛围 ／ Puzzle ambience | `loop=pressure`：谜题循环采用压迫档 ／ Use the Pressure preset for the puzzle loop |
| `platformer` | 位移与落脚 ／ Movement and landing | 路面轮廓 ／ Terrain readability | 跳跃节拍 ／ Jump rhythm | 落地反馈 ／ Landing feedback | 跳跃关卡规格 ／ Stage layout format | 关卡配乐 ／ Stage soundtrack | `loop=pressure`：位移与落脚循环采用压迫档 ／ Use the Pressure preset for the movement and landing loop |
| `fighting` | 读招与反应 ／ Reads and reactions | 招式轮廓 ／ Move silhouettes | 对局节拍 ／ Bout rhythm | 命中反馈 ／ Hit feedback | 擂台规格 ／ Arena format | 对局配乐 ／ Bout soundtrack | `loop=pressure`：读招与反应循环采用压迫档 ／ Use the Pressure preset for the reads and reactions loop |
| `sports` | 对局攻防 ／ Match offense and defense | 球员与边线辨识 ／ Player and boundary visibility | 赛场节拍 ／ Match rhythm | 得分反馈 ／ Scoring feedback | 赛制规格 ／ Competition format | 赛场配乐 ／ Venue soundtrack | `loop=pressure`：对局攻防循环采用压迫档 ／ Use the Pressure preset for the offense and defense loop |
| `racing` | 赛道规则与手感 ／ Track rules and handling | 车辆设计 ／ Vehicle design | 比赛节奏动机 ／ Race motif | 速度反馈 ／ Speed feedback | 赛道规格 ／ Track format | 赛段配乐 ／ Race-stage soundtrack | `loop=pressure`：竞速循环采用压迫档 ／ Use the Pressure preset for the racing loop |
| `adventure` | 探索与发现 ／ Exploration and discovery | 路标与陈设 ／ Landmarks and set dressing | 发现动机 ／ Discovery motif | 互动反馈 ／ Interaction feedback | 地点与章节规格 ／ Location and chapter format | 行旅配乐 ／ Exploration soundtrack | `loop=pressure`：探索与发现循环采用压迫档 ／ Use the Pressure preset for the exploration and discovery loop |
| `action` | 打击与连段 ／ Strikes and combos | 动作辨识度 ／ Action readability | 战斗节奏 ／ Combat rhythm | 打击反馈 ／ Impact feedback | 关卡与敌人规格 ／ Level and enemy format | 关卡配乐 ／ Stage soundtrack | `loop=pressure`：打击与连段循环采用压迫档 ／ Use the Pressure preset for the strikes and combos loop |
| `shooter` | 瞄准与走位 ／ Aiming and movement | 目标与掩体辨识 ／ Target and cover visibility | 交锋动机 ／ Encounter motif | 命中与危险反馈 ／ Hit and danger feedback | 交锋地图规格 ／ Encounter map format | 交锋配乐 ／ Encounter soundtrack | `loop=pressure`：瞄准与走位循环采用压迫档 ／ Use the Pressure preset for the aiming and movement loop |
| `simulation` | 系统与经营 ／ Systems and management | 状态图示 ／ State icons | 经营节拍 ／ Management motif | 状态变更反馈 ／ State-change feedback | 经营场景规格 ／ Management scenario format | 工作场景配乐 ／ Workplace soundtrack | `loop=pressure`：系统与经营循环采用压迫档 ／ Use the Pressure preset for the systems and management loop |
| `strategy` | 资源与决策 ／ Resources and decisions | 地图与单位辨识 ／ Map and unit readability | 决策动机 ／ Decision motif | 决策结果反馈 ／ Decision feedback | 战局规格 ／ Scenario format | 回合配乐 ／ Turn soundtrack | `loop=pressure`：资源与决策循环采用压迫档 ／ Use the Pressure preset for the resource and decision loop |
| `rpg` | 成长与战斗循环 ／ Progression and combat loop | 角色设计 ／ Character design | 角色主题曲 ／ Character theme | 技能表现 ／ Skill feedback | 世界与支线规格 ／ World and quest format | 场景配乐 ／ Location soundtrack | `loop=pressure`：成长与战斗循环采用压迫档 ／ Use the Pressure preset for the progression and combat loop |

### 2.2 主题模块（20 个，每个 6 条修饰 + 1 条专属任务 + 1 条 B 承诺模板）

主题决定**表现与规则**；§5.2 给 V0.2 §8.3 既有工作量加法提供候选基值。A 承诺模板由品类提供，C 由交叉或无交叉模板提供，题材不重复写三条。ID 以现有目录为准（例如「灵异」为 `horror` 的示例表述，正式题材名「恐怖」；「校园」为 `slice_of_life`）。

#### 2.2.1 六维修饰表（20×6）

| `settingId` | `loop` | `art` | `music` | `effects` | `scope` | `soundtrack` |
|---|---|---|---|---|---|---|
| `sci_fi` | 科技设定自洽 ／ Consistent technology | 界面与机械 ／ Interfaces and machines | 合成器动机 ／ Synth motif | 装置反馈 ／ Device feedback | 技术规格边界 ／ Technology limits | 设备空间氛围 ／ Machine-space ambience |
| `fantasy` | 魔法条件 ／ Rules of magic | 奇异材质 ／ Otherworldly materials | 远征主题 ／ Quest theme | 施术反馈 ／ Spell feedback | 世界与遗迹 ／ Worlds and ruins | 奇境配乐 ／ Wonder soundscape |
| `horror` | 超自然规则 ／ Supernatural rules | 阴冷色调 ／ Cold palette | 不安动机 ／ Unease motif | 异常反馈 ／ Anomaly feedback | 空间与遮蔽 ／ Spaces and concealment | 压迫氛围 ／ Ominous ambience |
| `historical` | 年代行为逻辑 ／ Period constraints | 年代服饰与陈设 ／ Period attire and sets | 年代器乐动机 ／ Period instrument motif | 器物反馈 ／ Period prop feedback | 年代与地点边界 ／ Period and place limits | 场景器乐 ／ Period scene score |
| `crime` | 证据与后果 ／ Evidence and consequences | 现场痕迹 ／ Scene traces | 紧张动机 ／ Tension motif | 线索显现 ／ Clue reveal | 案件与人物 ／ Cases and characters | 城市夜景配乐 ／ City-at-night soundtrack |
| `military` | 协同与限制 ／ Coordination and constraints | 装备标识 ／ Equipment markings | 队列节拍 ／ Formation rhythm | 调度反馈 ／ Coordination feedback | 场景与行动目标 ／ Scenarios and objectives | 环境张力 ／ Operational ambience |
| `slice_of_life` | 日常关系网 ／ Everyday relationships | 明亮生活感 ／ Everyday warmth | 日常旋律 ／ Everyday melody | 交流反馈 ／ Social feedback | 一日安排与地点 ／ Daily routines and places | 校园配乐 ／ Campus soundtrack |
| `post_apocalyptic` | 稀缺与重建 ／ Scarcity and rebuilding | 废墟与拼装 ／ Ruins and salvage | 残缺动机 ／ Fragmented motif | 损耗反馈 ／ Wear feedback | 废土与聚落 ／ Wastelands and settlements | 荒野环境配乐 ／ Wasteland soundtrack |
| `mythology` | 传说与誓约 ／ Legends and vows | 图腾与器物 ／ Emblems and artifacts | 传说主题 ／ Legend theme | 誓约反馈 ／ Vow feedback | 门派与地域 ／ Schools and regions | 行旅器乐 ／ Journey score |
| `fairy_tale` | 寓言规则 ／ Fable rules | 绘本材质 ／ Storybook textures | 童谣动机 ／ Nursery-rhyme motif | 童话反馈 ／ Fairy-tale feedback | 故事地点 ／ Story locations | 绘本配乐 ／ Storybook soundtrack |
| `sports_drama` | 训练与胜负 ／ Training and outcomes | 队服与赛场 ／ Kits and venues | 赛场节拍 ／ Venue rhythm | 关键回合反馈 ／ Turning-point feedback | 赛季与人物 ／ Seasons and players | 赛场配乐 ／ Venue soundtrack |
| `urban` | 城市日程 ／ Urban routines | 街区轮廓 ／ Neighborhood silhouettes | 街区动机 ／ Neighborhood motif | 日程变化反馈 ／ Schedule-change feedback | 社区与职场 ／ Communities and workplaces | 都市配乐 ／ Urban soundtrack |
| `extreme_sports` | 路线与节奏 ／ Lines and rhythm | 地形辨识 ／ Terrain readability | 加速动机 ／ Acceleration motif | 动作反馈 ／ Trick feedback | 场地规格 ／ Venue format | 场地配乐 ／ Venue soundtrack |
| `comedy` | 预期与反转 ／ Setup and reversal | 道具轮廓 ／ Prop silhouettes | 喜剧节拍 ／ Comic rhythm | 笑点反馈 ／ Punchline feedback | 笑料与场景 ／ Gags and settings | 喜剧铺底 ／ Comic underscore |
| `fighting_culture` | 读招与礼仪 ／ Reads and etiquette | 流派标识 ／ Style markings | 出场动机 ／ Entrance motif | 对招反馈 ／ Exchange feedback | 擂台与流派 ／ Arenas and schools | 擂台配乐 ／ Arena soundtrack |
| `mecha` | 驾驶与限制 ／ Piloting and constraints | 装甲与座舱 ／ Armor and cockpit | 机械节拍 ／ Mechanical rhythm | 操控反馈 ／ Control feedback | 机体与场景规格 ／ Chassis and scene formats | 机械氛围 ／ Machine ambience |
| `frontier` | 资源与安顿 ／ Resources and settlement | 工具与地貌 ／ Tools and landscapes | 拓荒动机 ／ Settlement motif | 环境变化反馈 ／ Environmental feedback | 聚落与地带 ／ Settlements and regions | 地貌配乐 ／ Landscape soundtrack |
| `medical` | 判断与排程 ／ Judgment and scheduling | 区域与状态辨识 ／ Area and status readability | 值班动机 ／ Shift motif | 状态提示 ／ Status feedback | 科室与虚构情境 ／ Units and fictional scenarios | 值班配乐 ／ Shift soundtrack |
| `space_opera` | 舰队与远航 ／ Fleets and voyages | 舰船与星图 ／ Ships and star charts | 星海主题 ／ Space theme | 航行反馈 ／ Voyage feedback | 航线与星区 ／ Routes and sectors | 星空配乐 ／ Stellar soundtrack |
| `variety` | 轮换与变式 ／ Rotation and variants | 页卡与道具 ／ Cards and props | 开场节拍 ／ Opening rhythm | 回合反馈 ／ Round feedback | 节目与玩法清单 ／ Show and activity lineup | 节目铺底 ／ Show soundtrack |

#### 2.2.2 专属任务与 B 承诺表（每题材一条）

任务栏给出双语标题与交付证据。题材专属任务交付题材规则、设定或核对记录，交叉任务交付该规则在品类玩法中的运行对照，见 §2.3.2。S1a 只读出作者定义的任务及其证据说明。`workUnits` 为整数，`1` 点＝`1` 设计人日，表中数值为首轮标定候选。B 正文只承诺其绑定维度采用指定保守档。

| `settingId` | 专属任务：标题；交付证据 | `workUnits` | B：绑定与文案 |
|---|---|---|---|
| `sci_fi` | 技术设定说明 ／ Technology brief；说明一种装置的用途与限制，并标注一个使用点 ／ Describe one device's purpose and limit and mark one use | 5 | `effects=clean`：装置反馈采用简洁特效档 ／ Use the Clean effects preset for device feedback |
| `fantasy` | 魔法规则卡 ／ Magic rule card；列一条施术条件，并标注生效与失效各一例 ／ List one spell condition with one working and one failing case | 5 | `art=pixel`：奇异材质采用像素美术档 ／ Use the Pixel art preset for otherworldly materials |
| `horror` | 超自然规则卡 ／ Supernatural rule card；交付一张可查阅的设定卡，列出一种异常的触发条件、排除条件和适用边界 ／ Deliver a reference card stating one anomaly's trigger, exclusion and limits | 5 | `art=pixel`：阴冷色调采用像素美术档 ／ Use the Pixel art preset for the cold palette |
| `historical` | 史实考据 ／ Period reference check；给两件道具或陈设保留参考和年代核对记录 ／ Record references and period checks for two props or set pieces | 6 | `music=pulse`：年代音乐采用脉冲档 ／ Use the Pulse music preset for the period motif |
| `crime` | 证据因果表 ／ Evidence chain sheet；标注一条线索的来源、观察和能支持的结论 ／ Record a clue's source, observation and supported conclusion | 5 | `effects=clean`：线索显现采用简洁特效档 ／ Use the Clean effects preset for clue reveals |
| `military` | 协同用语表 ／ Coordination glossary；核对两个虚构单位的术语和一个目标提示 ／ Check terminology for two fictional units and one objective cue | 5 | `effects=clean`：调度反馈采用简洁特效档 ／ Use the Clean effects preset for coordination feedback |
| `slice_of_life` | 日常可信度 ／ Everyday consistency；核对两个人物的一日安排是否能在同一地点相遇 ／ Check that two characters' schedules let them meet at one location | 4 | `soundtrack=loop`：日常场景采用循环配乐档 ／ Use the Loop soundtrack preset for everyday scenes |
| `post_apocalyptic` | 废土资源记录 ／ Salvage register；列一项稀缺资源、一个来源和一次消耗 ／ Trace one scarce resource to a source and a use | 5 | `art=pixel`：废墟与拼装采用像素美术档 ／ Use the Pixel art preset for ruins and salvage |
| `mythology` | 传说传承表 ／ Legend lineage sheet；记录一项传说及其在两个人物或地点的回响 ／ Trace one legend through two characters or places | 6 | `soundtrack=loop`：行旅配乐采用循环档 ／ Use the Loop soundtrack preset for the journey score |
| `fairy_tale` | 寓言因果卡 ／ Fable consequence card；记录一个选择、一个后果和一条回看线索 ／ Record a choice, a consequence and a clue that connects them | 4 | `art=pixel`：绘本材质采用像素美术档 ／ Use the Pixel art preset for storybook textures |
| `sports_drama` | 赛季路径卡 ／ Season path card；对齐一次训练、一次比赛和对应个人目标 ／ Connect a training session and a match to a personal goal | 5 | `music=pulse`：赛场音乐采用脉冲档 ／ Use the Pulse music preset for the venue rhythm |
| `urban` | 城市日程图 ／ Urban schedule map；核对两处场景之间的活动时间与动线 ／ Check activity times and travel links between two locations | 4 | `soundtrack=loop`：都市配乐采用循环档 ／ Use the Loop soundtrack preset for the urban soundtrack |
| `extreme_sports` | 场地路线卡 ／ Route card；标注一条路线的起点、判断点和结束点 ／ Mark a route's start, decision point and finish | 5 | `effects=clean`：动作反馈采用简洁特效档 ／ Use the Clean effects preset for trick feedback |
| `comedy` | 笑点节拍表 ／ Comic timing sheet；对齐一个铺垫、一个反转及两段间隔 ／ Align a setup and a reversal with their timing | 4 | `music=pulse`：喜剧音乐采用脉冲档 ／ Use the Pulse music preset for comic rhythm |
| `fighting_culture` | 流派辨识卡 ／ Style recognition card；列两套虚构流派各一条辨识线索 ／ Give each of two fictional schools a distinguishing cue | 4 | `art=pixel`：流派标识采用像素美术档 ／ Use the Pixel art preset for style markings |
| `mecha` | 座舱状态说明 ／ Cockpit state brief；记录一种机体的两种状态及其提示 ／ Record two chassis states and their cockpit cues | 6 | `effects=clean`：座舱状态反馈采用简洁特效档 ／ Use the Clean effects preset for cockpit feedback |
| `frontier` | 聚落资源图 ／ Settlement resource map；列一处聚落的来源、消耗与补充点 ／ Map a settlement's source, use and replenishment point | 5 | `soundtrack=loop`：地貌配乐采用循环档 ／ Use the Loop soundtrack preset for the landscape score |
| `medical` | 虚构值班流程图 ／ Fictional shift flowchart；用两个虚构场景核对排程先后，不写真实诊疗步骤 ／ Check scheduling order in two fictional scenes without real clinical steps | 6 | `effects=clean`：场景状态提示采用简洁特效档 ／ Use the Clean effects preset for scenario feedback |
| `space_opera` | 星区航线说明 ／ Route and sector brief；标注两个星区间的一条路线与一个约束 ／ Mark a route between two sectors and one constraint | 6 | `soundtrack=loop`：星空配乐采用循环档 ／ Use the Loop soundtrack preset for the stellar soundtrack |
| `variety` | 轮换流程图 ／ Rotation flowchart；核对两项小游戏之间的交接、提示和结束 ／ Check the transition, cue and ending across two minigames | 4 | `music=pulse`：轮换音乐采用脉冲档 ／ Use the Pulse music preset for the rotation motif |

### 2.3 交叉模块（54 个候选格，按 4 类接口声明）

交叉只在「主题提供的规则能被类型机制消费」时存在。声明方式是接口，不是格子清单：

| 接口 | 提供规则的主题 | 消费它的类型 | 交叉产出 |
|---|---|---|---|
| 可验证的规则 `verify_rules` | `horror / sci_fi / fantasy / mythology / crime` | `puzzle / strategy / simulation` | 一条交叉任务（5–8 人日＝5–8 点）＋一个展示标签 |
| 可改写的物理 `rewrite_physics` | `sci_fi / post_apocalyptic / fantasy` | `racing / action / shooter / platformer` | 同上 |
| 可承载的关系 `carry_relations` | `slice_of_life / crime / historical / fairy_tale / mythology` | `rpg / adventure / simulation` | 同上 |
| 可强化的对抗 `reinforce_conflict` | `military / crime / mythology / post_apocalyptic` | `action / shooter / fighting / sports` | 同上 |

#### 2.3.1 交叉任务、标签与 C 文案（S1b 完整候选作者表）

| `ruleId` | 交叉任务：标题；交付证据 | `workUnits`（点＝设计人日） | 展示标签 | C 承诺 |
|---|---|---|---|---|
| `verify_rules` | 题材规则复验 ／ Setting rule verification；交付两次核心玩法运行对照，记录玩家动作、触发条件成立或不成立时各自可见的结果，并与规则预期核对 ／ Deliver two core-play runs recording the player action and visible results with and without the trigger, checked against the rule | 5 | 规则可复验 ／ Verifiable rules | 核心玩法允许玩家对照验证一条题材规则 ／ Let players verify one setting rule through a core-play comparison |
| `rewrite_physics` | 双条件动作对照 ／ Two-condition movement check；针对一条虚构物理规则，记录玩法中的一次开启和一次关闭对照 ／ Compare the same gameplay action with one fictional physics rule enabled and disabled | 7 | 世界会改变操作 ／ World-driven handling | 一条题材物理规则能改变同一操作的结果 ／ Let one setting physics rule change the outcome of the same action |
| `carry_relations` | 关系传导验收 ／ Relationship consequence check；让同一选择在两个关系状态下产生可辨别结果 ／ Make one choice produce distinguishable outcomes under two relationship states | 6 | 关系改变后续 ／ Relationships with consequences | 让不同关系状态改变同一玩法选择的结果 ／ Let relationship state change the outcome of one gameplay choice |
| `reinforce_conflict` | 双目标对抗验证 ／ Competing objectives check；记录一个带两项相互牵制目标的虚构对局，并验证取舍可见 ／ Record a fictional contest with two competing objectives and verify the trade-off is visible | 8 | 对抗目标有取舍 ／ Competing objectives | 在一个对抗场景里让玩家看见两个目标的取舍 ／ Show the trade-off between two objectives in one contested scenario |

无交叉 C 模板：`完成题材任务「{taskTitle}」 ／ Complete the setting task “{taskTitle}”`，其中唯一插值是同语言任务标题，绑定该题材已有专属任务；无交叉不新增任务或展示标签，也不降低承诺上限。

上表成员集合展开为 **58 次规则命中、54 个有交叉的组合、4 个双规则格、186 个无交叉格**。规则表顺序即优先级，取首条。按表序原始命中数 `15 / 12 / 15 / 16`，胜出数 `15 / 12 / 13 / 14`。S1b 导出全部匹配及胜出规则，配置源只维护四条规则。

#### 2.3.2 专属任务与交叉任务的证据分工

- 专属任务交付题材文件或核对记录，以 `theme:{settingId}` 识别。即使没有交叉，也独立验收这份题材交付物。
- 交叉任务交付品类玩法运行记录，以 `cross:{ruleId}:{genreId}:{settingId}` 识别。记录应能辨识所用规则、实际动作或决策、条件与可观察的结果差异。两项可引用同一条规则，但须有不同交付物和各自可查的证据。玩法观察不能代替题材记录，题材记录不能代替玩法观察，同一个观察结果不能重复记作两项完成。
- 以 `puzzle × horror` 为例，T 的 5 点对应超自然规则卡，X 的 5 点对应两次解谜运行对照。只交规则卡，只能证明 T 的交付证据；只交玩法对照，只能证明 X 的交付证据。见 §8.2，S1b 提供证据说明，真实完成与砍除状态由 S4a 另审。

下表为玩法消费的代表样例，供 GDR 核对组合差异及独立证据。样例不写入 240 格配置，不增加档位或玩法实现范围。

| 组合／规则 | 题材规则与专属交付物 | 品类消费动作或决策 | 交叉交付物中的可观察结果 |
|---|---|---|---|
| `puzzle × horror` ／ `verify_rules` | 超自然规则卡定义镜像只在虚构灯灭时出现，灯亮排除，同一谜室内有效 | 玩家在同一谜室切换灯态，在同一位置检查镜面 | 两次解谜运行分别记录出现与未出现，按出现条件核对；规则卡独立留存 |
| `racing × sci_fi` ／ `rewrite_physics` | 技术设定说明记录虚构重力装置的用途、限制和一个赛段使用点 | 玩家在同一赛段以同一入弯输入通过装置开／关两种条件 | 运行对照显示开启时车辆走外线、关闭时留在内线，附两条路线记录；装置说明单独留存 |
| `adventure × slice_of_life` ／ `carry_relations` | 题材关系规则规定只有获信任者可借用私人藏书室。专属交付物核对角色与玩家在集市的相遇时段 | 玩家在同地向同一角色提出同一借阅请求，只切换关系状态 | 关系达标时藏书室变为可访问，未达标时仍关闭，两次选择结果独立于日程核对 |
| `sports × mythology` ／ `reinforce_conflict` | 虚构誓约规定需要留人看守誓物。传说传承表记录两支队伍如何继承这条誓约 | 玩家在同一虚构对局选择留守誓物点或离点争取当回合得分 | 对局记录分别显示保住誓物目标但放弃本回合得分机会，或拿分但失去誓物目标，两条变化可分别观察 |
| `racing × slice_of_life` ／ 无交叉 | 保留日常可信度记录及日常题材六维修饰，例如「赛道规则与手感／日常关系网」 | 核对人物日程仍有题材交付价值，赛车走线本身没有消费这条日程规则 | 只交 T，无交叉任务和标签，C 使用本语言的「日常可信度／Everyday consistency」任务标题 |

四个双命中格的取舍如下，另一命中保留在导出中供核对：

| 组合 | 胜出理由 |
|---|---|
| `simulation × crime` | `verify_rules`。玩家在案件调度中切换证据是否齐全，观察系统是否允许推进案件。证据门直接进入经营决策，无需另加人际状态。 |
| `simulation × mythology` | `verify_rules`。玩家在同一经营流程分别满足和违反虚构誓约，观察同一调度操作放行或被拒。先验证系统约束，关系后续不是该场景的主要决策。 |
| `action × post_apocalyptic` | `rewrite_physics`。玩家用同一位移输入对照虚构负载限制开启与关闭时的落点。动作循环当下就能消费该规则，双目标对抗需要额外目标设置。 |
| `shooter × post_apocalyptic` | `rewrite_physics`。玩家用同一走位输入对照虚构低重力开启与关闭时能否到达指定掩体。低重力直接作用于走位；次要对抗目标仅在特设遭遇中出现。 |

---

## 3. 内容复用与计数

六维显示的源数据为 `12×6 + 20×6 = 192` 条，不写 `240×6 = 1440` 条逐格文案。全量作者记录还包括 12 条 A 模板、20 条 B 模板、20 条专属任务、交叉规则（含任务、标签及 C 模板）和 1 条无交叉 C 模板，不能把 192 条当作全量内容数。新增一个题材的基础记录是 6 条修饰、1 条专属任务、1 条 B 模板，其交叉覆盖另随接口规则计算；逐格导出是验收产物，不是配置源。

---

## 4. 三层不是新机制，是给六维换名字

这条必须写死，否则实施时会做出两套并行的设计系统。

**六维（`loop` / `art` / `music` / `effects` / `scope` / `soundtrack`）仍是唯一的计费与评分骨架。** 三层拼装产出的是**文案与任务**，不改六维的档位、权重、档位系数、市场后果：

```
维度标题与副标题 = 品类维度名 + 题材修饰（分两行、各自本地化）
档位选项 = 既有两档，保留现有可辨识名称；交叉任务单列，不覆盖六维 ID
玩家付出的六维成本 = P2-003 §4.2.3 的既有计费（档位系数不变）
选择的市场后果 = 该维的专属项（P2-003 §4.2.1，不变）
```

例：恐怖 × 益智的 `loop` 显示「谜题体系 / 超自然规则」，进取档 `pressure` 仍用 P2-003 的系数 `1 + 9/72 = 1.125` 和同一市场后果；与 RPG 共享规则，不共享绝对人日（两者的基准总量不同）。

六维以外的任务在 S1a/S1b 只登记工时数据，不凭空生效；运行时消耗、任务完成态及不重复计费的方案必须由 S4a 单独送审（见 §5.1）。

---

## 5. 接口与数值候选（均不得覆盖 P2-003）

### 5.1 独立任务工时：只立 S4a 变更提案

P2-003 V2.5 §4.1、§4.2.2–4.2.3 与 §7#8 仍是生效口径：`designUnitsTotal = B`，其中 `B = round(100 × complexityMultiplier × (1 + 0.15×m) × (1 + 0.10×t))`；`m` 为支援模块数（0–2），`t` 为技术门槛数（现批为 `0` 道）。题材不改 `B`、档位计费或 `designProgress`，全保守基准仍为 **60–195 点（60–195 人日）**。

S4a 待审方式：若任务要占设计产能，在项目工期预估与执行分解中**单列** `T + X`（题材专属任务 4–6 点＝4–6 人日，交叉任务 5–8 点＝5–8 人日，无交叉 `X=0`），且只计一次；不要把 `B + T + X` 回填 `designUnitsTotal` 后按六维档位再乘，加项也不在 §5.2 的题材偏向里重复记。第 2 步的预估和第 3 步的定稿字段、任务完工/砍除的来源、能否进入既有 WP 与发售检查，均在 S4a 单独审查；没有通过前，运行时保持 P2-003 原行为。

`239` 是 V2.5 满配角色扮演全进取的近似**实耗**，不是全保守基准。按 §2 候选作者表静态枚举 240 格及 0/2 支援，`T+X` 为 **4–14 点（人日）**；若 S4a 采纳独立列工时，`B+T+X` 的全保守静态端点为 **64–207 点（人日）**：`puzzle × slice_of_life` 0 支援 `60+4=64`（并列最低之一），`rpg × historical`、`rpg × mythology` 2 支援均为 `195+6+6=207`。这不是新的 `designUnitsTotal` 范围，不含 §5.2 的生产学科偏移，不等于真实完工验证。按 P2-003 示例产能 `3` 设计点/自然日（`3` 人日/自然日）换算，RPG 峰值的新增 `12` 点需要 `4` 个自然日的该学科产能；总工期是否增加要看瓶颈。

### 5.2 `baseThemeCost[d]` 六维基值（P1 候选，待 GDR 采纳）

目录 V0.2 §5.1 / §8.3 只有 `art/story/systems/audio` 四通道偏向、学科方向及 `narrativeWaste` 写法，没有六维基值、四→六映射或六→五映射。P2-003 V2.5 §4.2.1 给的是**进取相对保守**的六维工作量差，不能当作已核定的题材基值。以下以 `src/content/studio-concepts.ts:39-47`（亦见 P2-003 独立终审 §4）为量级锚点，直接暂借六维增量数字，不另引入放大倍率；这是一份保守标定候选，不是外部行业工时实测，也不改变原档位权重。

| 六维 `d` | `baseThemeCost[d]`（业务＝代码单位） | 量级锚点 `conceptWork()` | 原始偏向键 | 候选五学科落点（只分摊该维偏移） |
|---|---|---|---|---|
| `loop` | 9 人日＝`9` 工作量点 | design 5 + qa 4 | `systems` | `code` 100%（`1.0`，系统实现） |
| `art` | 3 人日＝`3` 工作量点 | art 3 | `art` | `art` 100%（`1.0`） |
| `music` | 4 人日＝`4` 工作量点 | audio 4 | `audio` | `audio` 100%（`1.0`） |
| `effects` | 16 人日＝`16` 工作量点 | code 9 + qa 7 | `art` | `art` 75%（`0.75`）＋ `qa` 25%（`0.25`）；按视觉产出/验证分摊，比例为候选，不是从原代码推导 |
| `scope` | 23 人日＝`23` 工作量点 | art 18 + qa 5 | `story` | `art` 18/23、`qa` 5/23（约 78.26%/21.74%，精确比值 `18/23` / `5/23`）；承接戏剧的内容制作与验证，不重记设计定稿 |
| `soundtrack` | 17 人日＝`17` 工作量点 | code 5 + audio 12 | `audio` | `audio` 100%（`1.0`） |

`1` 工作量点＝`1` 标准产能人日（不是 1 自然日、1 美分或 1 个百分比）。六基值合计 72 点只用于量级校验，**不作为 72 点整包加给项目**。全目录共用一份六维常量，不在 20 条题材记录逐条重复，不乘复杂度、支援模块数、档位系数或技术门槛。数值预览入口接收可缺省的 `settingId` 和显式布尔值 `narrativeWaste`，先从上游目录解析 ID。无题材或查无记录时直接返回六维与五学科逐键 `0`，包括调用方传入 `true` 的情形。只有已解析的合法记录才进入公式，其中原始 `costBias` 缺键视为中性 `1.00`，所以合法记录的 `costBias={}` 仍可叠加叙事浪费。「童话寓言」的 `story/systems/audio` 按目录原值 `0.90` 计算。

```
Δ[d] = baseThemeCost[d] × (themeCostBias[d] − 1)   // 沿用 V0.2 §8.3；先按上表把原始四键投影到六维
有叙事浪费时，仅将 scope 对应的题材戏剧子量乘 1.25，再减去中性基值：
Δ[scope] = (baseThemeCost[scope] + Δ[scope]) × 1.25 − baseThemeCost[scope]
每个 WP 学科的题材偏移 = 按上表分摊并求和 Δ[d]，只叠加一次到既有工作量分解最终输入。
```

`1.25`＝仅戏剧子量增加 25%，不乘整条 art/qa 学科，不改受众、六维选档或 `designUnitsTotal`；不把叙事浪费再次记成第二笔工作量。保留小数直到既有 WP 的精度边界，显示层可舍入；不把有符号偏移逐维取整或截为 0。未知/无题材的存档沿用上游旧档规则，**不**默认成一个有效题材、也不加偏移。若合法基线发生负学科工作量，阻断 S4a 并重新标定，不静默夹断。映射、叠加顺序、预估/实际/交付的同源接线仍须 GDR 审查；S1a 仅供数值对照，不接 WP 执行路径。

| 可复算对照（固定品类/档位/平台，关闭叙事浪费，除非注明） | 对工作量的预期差（人日＝工作量点） | 必须不变 |
|---|---|---|
| 目录夹具中的合法中性记录（`costBias={}`） | 关闭时六维/五学科全 `0`。开启时六维仅 `scope +5.75`，五学科仅 `art +4.50`、`qa +1.25` | `designUnitsTotal`、档位权重 |
| 缺省题材／未知题材 ID（分别带 `true`） | 六维与五学科各键显式 `0`，没有可解析内容组合 | 原工期输入与 `designUnitsTotal` |
| `post_apocalyptic`（仅美术 `1.40`） | `art +6.00`、`qa +1.60`；`code` 绝对量不变、占比下降 | `designUnitsTotal`、档位权重 |
| `horror`（仅音频 `1.40`） | `audio +8.40`（音乐 `+1.60`、配乐 `+6.80`）；其余学科 `0` | `designUnitsTotal`、档位权重 |
| `historical`（戏剧 `1.30`／系统 `1.20`） | 无浪费：`code +1.80`、`art +5.40`、`qa +1.50`；同组合只开浪费：`code +1.80`、`art +11.25`、`qa +3.125` | 同组合开关浪费不改变受众、契合系数或 `designUnitsTotal` |
| `fairy_tale`（美术 `1.40`／其余 `0.90`） | `code −0.90`、`art +4.20`、`audio −2.10`、`qa +1.10`；不得把负偏移清零 | `designUnitsTotal`、`design` 学科工作量 |

现实校验两层：① `src/content/rec03-content.ts:17-21` 现有核心/章节基础美术为 35–70 点/模块，音频核心 10、章节 35 点/模块；上表 `+6.00` 美术、`+8.40` 音频是专项增量，不是整模块或全项目乘 1.4。按所属学科 `1` 工作量点/自然日（`1` 标准人日/自然日）的控制夹具，这两项分别新增 `6.00` / `8.40` 天学科负载；真实总工期需根据瓶颈另验。② S4a 固定 seed 42 重放 `docs/review/REC04E_REC05_P1默认路径与价格数值复核_2026-11-27.md:7-36` 的旧金山、动作、街机、推荐首作范围，默认起始现金 `$120,000 = 12_000_000 cents`。末世、恐怖各做同题材 A/B。对照开关覆盖**整组题材偏移**，关闭组抑制 §5.2 的全部工作量偏移，开启组正常计算。两组保持配置、团队、任务状态和实际 `narrativeWaste` 判定一致。按已采用目录，`action × post_apocalyptic` 的戏剧差为 30 个百分点（`0.30`），无浪费，预期 `art +6.00`、`qa +1.60`。`action × horror` 的戏剧差为 35 个百分点（`0.35`），有浪费，预期 `audio +8.40`、`art +4.50`、`qa +1.25`。若另做只开关音频的单项对照，两组都保留浪费，差值仅为 `audio +8.40`。记录五学科负载、瓶颈、READY/发售日、最低实账现金（美元＋cents）。历史 Day 123 READY / Day 200 上市只作夹具来源。候选须保留首作自然发售且不实账破产，使用原始资金、薪资与命令路径。同题材无偏移对照也无法完成时报告上游阻塞。

### 5.3 交叉卖点只读展示

现有 `PositioningProfile.sellingPoints` 会进蓝图 `E-USP` 验证与完整度（`src/domain/value-objects/product-blueprint-composition.ts:259-264`、`src/domain/value-objects/product-completeness-quality.ts:90-91`），不能往里写无蓝图支撑的展示标签；当前 `Product` 也没有独立 `sellingPoints` 字段。S1b 只给出候选标签 ID 和本地化文案，不能写入真存档。S6a 如需持久化，另审独立只读产品投影（例如 `crossoverSellingPointIds`），仅发布已完成且未砍任务的标签。不得接蓝图 USP、`unique01`、`innovation01`、评分、认知、传播或销量；如未来要讨论数值影响，不是本批验收范围。

---

## 6. 三条承诺与对账（本批唯一的新机制）

### 6.1 承诺从哪来

内容预览为每个合法组合生成 A、B、C 各一条。S6a 另审立项固化与发售结算。S1a/S1b 只交模板与绑定。

| # | 来源 | 绑定 |
|---|---|---|
| A | 品类模块 | `loop=pressure`，12 个品类的核心循环进取档 |
| B | 题材模块 | `art=pixel`、`music=pulse`、`effects=clean` 或 `soundtrack=loop` 中作者表指定的一项 |
| C | 先生成题材专属任务的通用模板，命中交叉时用胜出模板替换 | 只绑定最终 C 所指真实任务，未命中时仍可全额兑现 |

P2-003 的六维阶段在本批继承《设计台重构规格 C 方案 v1.0》§4 定稿门槛。64 种组合描述的是六维值域，实际可定稿集合继续按上游条件派生。`scope=bespoke` 需 `spriteTools` 已完成且已有本公司成品。`soundtrack=adaptive` 继续遵守已裁定的首作阶段、工具与平台条件。A 始终使用首作即可定稿的 `loop=pressure`，B 的四种保守档首作也可定稿。此前 A 绑 `scope=bespoke` 的平台跳跃、赛车、冒险、模拟、策略和角色扮演，改绑后不再因高级档未解锁而只能得 `5/6`。首作和解锁后均有条件达到 `3/3`，条件是所绑定的两档合法生效且 C 对应任务完成并未被砍。反馈显示 A/B 所需档位、C 所需任务，以及上游对尝试使用高级档的解锁提示。解锁后 A/B 绑定和模板均保持原样。

静态锚点使用 `racing × slice_of_life`。首作夹具无已完成产品、无 `spriteTools`，`bespoke` 只能预览。用 `scope=shared`、`soundtrack=loop`、`loop=pressure` 表达可定稿方案，A 绑 `loop=pressure`、B 绑 `soundtrack=loop`，C 指向 `theme:slice_of_life`。以 C 完成作纸面输入，满额为 `3/3`。同组合在 `spriteTools` 已完成且已有本公司成品时，`scope=bespoke` 可按上游规则定稿，其余输入不变，A/B/C 与满额数均相同。静态验收只验证模板和两种解锁夹具下的选档口径，实际固化及兑现由 S6a 验证。

### 6.2 关键：三条承诺的偏好档不共线

这是设计上唯一重要的一点。**A 偏好贵的那档，B 偏好便宜的那档，C 要任务。** 以灵异 × 益智为例：

| # | 承诺 | 绑定 | 兑现 1.0 | 兑现 0.5 | 兑现 0 |
|---|---|---|---|---|---|
| A | 谜题循环采用压迫档 | `loop` | `pressure`（进取） | `timing`（保守） | — |
| B | 阴冷色调采用像素美术档 | `art` | `pixel`（保守） | `silhouette`（进取） | — |
| C | 核心玩法允许玩家对照验证一条题材规则 | `cross:verify_rules:puzzle:horror` | 完成且未砍 | — | 未完成或已砍 |

`承诺兑现度 = (A + B + C) / 3`

| 配置 | A | B | C | 兑现度 |
|---|---|---|---|---|
| A/B 同为进取（`loop=pressure`、`art=silhouette`） | 1.0 | 0.5 | 1.0 | **5/6 ≈ 0.83** |
| A/B 同为保守（`loop=timing`、`art=pixel`） | 0.5 | 1.0 | 1.0 | **5/6 ≈ 0.83** |
| A/B 混合（`loop=pressure`、`art=pixel`） | 1.0 | 1.0 | 1.0 | **3/3 = 1.00** |
| 同一混合方案，交叉任务未完成或已砍 | 1.0 | 1.0 | 0.0 | **2/3 ≈ 0.67** |

前三行固定 C 完成且未砍，未绑定的四维可保留任意合法档。满额要求 A 的进取档、B 的保守档同时生效，还要求 C 对应任务真实完成且未砍。档位和任务完成各自取证，C 不由六维状态推断。

⇒ 同时说明为什么三条承诺不能都绑进取档：那样 `承诺兑现度` 就退化成 `innovation01` 的单调函数，等于把「进取档数/6」算了两遍。

### 6.3 对账判定

- A/B 只看上市生效档位：偏好档得 `1.0`，另一合法档得 `0.5`；无合法定稿不得绕开发售门。C 只看对应真实任务：完成且未砍得 `1.0`，未完成或已砍得 `0.0`。C 不从六维状态反推；若 S4a 未交付可审计任务状态，就阻断 S6a，而不是把目录模板视为完成。
- 立项确认写入不可变绑定（拟 `project.promises`），成功发售时一次性保存逐条兑现结果；失败或重复发售命令不得写出第二份账。发布后改文案、档位权重或模板不能改历史分值。产品/项目分别由什么字段持有及兼容策略需 S6a 审查。
- 老档无承诺记录显示「未记录」，不补造模板或显示 `0/3`。总值保留三条求和除 3 的原始精度，展示可显示半条和两位小数；`0.83` 等不是仅有四档。

### 6.4 承诺兑现度进不进销量：**不进**

承诺兑现度是**档案，不是评分**。A/B 绑定的档位已通过 P2-003 的公式影响项目，C 是内容对账，不新增质量或市场输入。P2 只显示单作对账；跨作品信誉、品牌和首日需求不在本批，不承诺后续数值效果。

---

## 7. 复盘三轴（对齐玩家视角）

| 轴 | 来源 | 判据 | 现状 |
|---|---|---|---|
| **售后匹配度** | 实际购买量 ÷ 预估购买量 | 沿用 P2-003 V2.5 §4.5，不能用立项契合代替；品类×题材契合可作旁注 | 不改 |
| **设计质量** | `mediaScore` 定级；双栏照旧显示 `mediaScore` / `playerScore` | ≥65 叫好 / ≥50 且 <65 中评 / <50 差评；`playerSentiment` 不作为 UI 玩家分 | 不改 |
| **承诺兑现度** | 三条承诺对账 | §6.3，允许半条；独立附在原四象限之后 | **S6a 新增候选** |

售后保留原四象限、双评分和定价体检，再加单独对账；**不给总分**，不替换上游档位和显示边界。

示例输出（测试可断言原始立项契合 `1.05`，UI 沿上游只显示档位词）：

```
《镜中旧宅》  恐怖 × 益智（展示样例；分数非该组合的推导锚点）
售后匹配度   对路（实际/预估 0.90）；立项契合另显示「可行」
设计质量     媒体 71 / 玩家 86
承诺兑现     2 / 3（0.67）
  已兑现     谜题循环采用压迫档          loop=pressure
  已兑现     阴冷色调采用像素美术档      art=pixel
  未兑现     核心玩法允许玩家对照验证一条题材规则  交叉任务发售前被砍
```

---

## 8. 批次拆分

| 步 | 本批增量与文件所有权 | 派发前置 | 风险 |
|---|---|---|---|
| **P2-003 S1（上游，不属本批）** | 独占 `themes.json`、`themes.ts` 的 20 题材 ID、四维向量、年代、60 格受众亲和、原始四键成本偏向，以及 `settingIds` 怎么接通/往返 | 以 P2-003 V2.5 §6 S1、§7#2/#14 为准 | 复用，不重做 |
| **S1a** | 内容层静态读模型：12×6 品类命名、20×6 题材修饰、20 条专属任务、A/B 与默认 C 模板、§5.2 共享六维基值及纯预览。文件范围为本批新增内容表及定向测试 | 依 §8.1 的 A3 门禁引用 P2-003 S1 正式实现验收和目录版本。作者表、数值候选及交付断言经独立 GDR 后，由主 AI 置 READY | 纯内容与纯函数 |
| **S1b** | 四类交叉规则、每规则任务/标签/C 模板、确定性组合查询与 240 格导出。文件范围为本批交叉内容表及定向测试 | S1a 实现和同一上游目录版本均已验收。规则、证据分工及重叠优先级经独立 GDR 后，由主 AI 置 READY | 纯内容与纯函数 |
| **S4a** | 依 §5.1/§5.2 接运行时工时、同源预览及六维文案；不扩档、不改评分 | S1a/S1b 已验收；P2-003 S3/S4 状态机和 WP 合入稳定；独立变更审查、回归基线与主 AI READY | STRICT：工作量、产能、状态机 |
| **S6a** | 立项固化承诺、成功发售时结算、独立复盘投影 | S4a 任务源已验收；P2-003 S5/S6 和 v3→v4 契约稳定；P2-002 S3-c 结算口径及 `caliberVersion` 稳定；独立迁移审查、主 AI READY | STRICT：存档、发售与跨系统 |

### 8.1 S1a 静态内容契约

- **A3 上游验收门禁。** 派发前登记 P2-003 S1 正式实现验收的版本或 SHA、验收记录路径及验证用例。验收证据须从实际立项命令开始，断言选定题材 ID 与冻结蓝图、项目冷读、权威发售投影及其冷读逐步一致。默认采用 P2-003 V2.5 §7#2 约定的 `Product.settingIds` 单值。若上游正式裁定由蓝图持有发布题材 ID，由 P2-003 回填唯一权威投影并提供对应冷读与发售证据。验收覆盖旧档缺省、未知 ID 被拒，以及已知题材在目录年代锚 `earliestYear` 对应日期的前一天和当天均可选。`earliestYear` 仅作目录元数据。仅靠预览、手置字段或设计 GDR 结论不能满足门禁。P2-004 只登记并消费上游验收证据，目录或接线验收缺失时不得派发 S1a。
- **A3 验收登记。** 上游为 P2-003 V2.5 S1 整改工作区快照，目录指纹 `0b9e012d602897ee40f40a43b79e71ee78d399d4`。`docs/review/IMPLEMENT-REVIEW-BATCH-P2-003-S1.md` §1–§3 记录独立 PASS、立项与冻结快照、真实发售、冷读、未知题材拒绝及年代锚前后验收。接受 `docs/review/GDR-REVIEW-BATCH-P2-004-V0.3.md` 对 S1a/S1b 静态设计的 PASS_WITH_NOTES；运行时备注留在 S4a/S6a。
- 内容查询输入接收 `genreId` 与单个可缺省的 `settingId`，六维按固定顺序 `loop/art/music/effects/scope/soundtrack`。两 ID 引用上游目录。旧档缺题材沿用通用显示，缺题材和未知 ID 均无组合、任务、模板或标签。新立项的题材 ID 准入由 P2-003 校验，纯目录查询可用于 240 格静态检视。
- 品类记录：`genreId`、`labelsByDimension`（每维一个双语文案键）、`promiseA`（模板 ID、文案键、合法维度与进取档）。题材记录：`settingId`、`modifiersByDimension`（每维一个双语文案键）、`themeTask`（稳定任务 ID、标题/验收描述文案键、整数 `workUnits`）、`promiseB`（模板 ID、文案键、合法维度与保守档）。公共无交叉 C 模板引用 `themeTask.id`。`baseThemeCost` 和两个映射只存一份；不修改 `themes.json` 的现有字段或 `costBias` 原值。
- 稳定键使用 ASCII ID，不能从翻译反推。若 `g=genreId`、`s=settingId`、`d=dimension`，约定品类文案 `p2.content.genre.{g}.{d}`、修饰 `p2.content.theme.{s}.{d}`；任务 ID `theme:{s}`，其文案 `p2.content.theme.{s}.task.title` / `.evidence`；A/B 模板 ID `a:{g}` / `b:{s}`，其文案 `p2.content.genre.{g}.promise` / `p2.content.theme.{s}.promise`；无交叉 C ID `c:theme`、文案 `p2.content.theme.promiseC`。模板 ID 与立项后每条实例的唯一性不同；后者由 S6a 审查。
- 内容纯查询输出六条 `{dimension, labelKey, modifierKey}`、一条题材任务及 A/B/默认 C。数值预览接收 `settingId` 与显式 `narrativeWaste` 布尔值，在入口解析同一目录，输出六维与 `code/art/audio/qa/design` 五学科偏移。§5.2 定义缺省、未知、合法中性的区别。测试通过目录夹具提供合法中性记录并直接传布尔值，运行时的真实判定由 P2-003 S2 提供，后续 S4a 安排接线。S1a 可访问的状态限于目录和预览输入。§2.1–§2.2 提供 72 条命名、120 条修饰、20 条任务、12 条 A、20 条 B，§2.3.1 提供默认 C。实现采用获审内容、绑定及工时。

### 8.2 S1b 组合查询契约（候选，不是 READY 指令）

- 输入复用 S1a。四条接口规则各有 `ruleId`、题材和品类 ID 集合、双语任务模板、整数 `workUnits`（5–8 点＝5–8 人日）、规则级 `labelId`、双语标签文案与 C 模板。按 §2.3 表序取第一条匹配规则。
- 先保留 S1a 的 A、B、默认 C。命中时追加一条交叉任务 `cross:{ruleId}:{genreId}:{settingId}` 和一个候选标签 `cross-label:{ruleId}`，并用 `c:{ruleId}` **替换默认 C**，令其只绑定这一交叉任务。无交叉则只保留默认 C `c:theme`，绑定 `theme:{settingId}`，`{taskTitle}` 从同语言的专属任务标题读取。各合法格最终恰有 A/B/C 各一，交叉任务和标签各为零或一。四个规则的 `labelId` 唯一并在同规则的多个组合间复用。交叉任务实例 ID 在 54 个胜出格全局唯一。
- 文案路径 `p2.content.cross.{ruleId}.{suffix}`，`suffix` 为 `task.title`、`task.evidence`、`label` 或 `promise`。查询只输出两类任务各自的证据说明与工时。完成、砍除状态及发售投影由 S4a/S6a 审定。
- 导出按 `genreId → settingId` ASCII 升序给出 240 格，逐格记录所有匹配规则（表序）、胜出规则、任务 ID 和工时、文案键、候选 `labelId`、A/B/C 绑定。`puzzle × horror` 取 `verify_rules`，`T+X=10`，C 只绑定 `cross:verify_rules:puzzle:horror`。`racing × slice_of_life` 无交叉，`T+X=4`，C 只绑定 `theme:slice_of_life`。四个重叠锚点及玩法消费理由见 §2.3.2。

### 8.3 S4a / S6a 续稿范围与分段门禁（候选，未放行）

送审对象为 **V0.3-S4a/S6a-R2 运行退修稿（DRAFT）**。相对 R1 仅窄修 S4-C 日结恢复与 S6-A 首发校验/故障边界，其他审查项及 V0.3 的 S1a/S1b 静态规格、结论和状态不变。权威顺序：冻结规格与 Owner 裁定、P2-003 V2.5 已审契约、题材目录 V0.2 对上游已采用的条目、本任务新增且获独立审定的候选。S4a、S6a 分别走 STRICT 独立 GDR、主 AI 正式置 READY、编码与独立实现验收；`PASS_WITH_NOTES` 的非阻塞备注由主 AI 书面接受。设计复算、在制代码或上游整批设计 PASS 均不是实现验收。

| 门 | 所有者和必须落档的交接 | 不满足时 |
|---|---|---|
| **S4a 入场** | 同一目录快照的 S1a/S1b 实现均已验收；P2-003 S2 的真实 `narrativeWaste`、S3 三步立项及 S4 六维状态机/WP/进度/回归均交接。**§5.2 的生产落点建议由 P2-003 S4 独占**：先独立审核该映射及叠加顺序，再由主 AI 锁定所有权；S4 用它完成自身 §7#4/#8（且不含 `T/X`），S4a 只读 S4 的冻结结果。交接记录需给唯一调用点、有效档位如何分解、正偏移遇到无原始来源 WP 的承载、精度、重规划和阶段就绪清单。 | S4 如已有独立批准且不同的映射，不叠加两个结果；先协调与 §5.2 的差异再送审。若 S4 缺运行依赖，先送审 §5.2 独立交接，不以等待 S4a 的实现倒推 S4 已验收。不在未定接口上编码。 |
| **S4a 出场** | §8.4 单账、日派工、可选工包与既有 READY/交付路径能共存；§9 D1–D6、真实路径两组对照及工期/现金结果均验收。S4a 实施只使用 S4 交接后的 WP 装配、处理可选 WP 的最小边界、其 UI 投影和持久化校验，不另取所有权重做 S4。 | 若无法复用同一产能、保持四道门、在两模式复用经验证的 R3 全日事务能力，或首作失去自然发售/实账破产，退回设计，不写过渡运行路径、不进 S6a。 |
| **S6a 入场** | S4a 的真实任务来源已验收；P2-003 S5/S6 与 v3→v4 的实现契约稳定，须交接成功立项、上市生效定稿读取器、**真实前端的首发计划持久化和单命令发布**、`sourceProjectId` 唯一发布、分段提交、复盘挂点与冷读校验。P2-002 S3-c 的结算口径与 `caliberVersion` 已稳定。 | P2-002 R3 只释放 S2 隔离设计，不是 S3-c 放行或验收。不能由 S6a 给 UI 开第二条定价/营销写路径，或借改旧 `intent`、日销量、评分、退款和上游迁移补洞；缺任一交接仍不可派发。 |

同一核心文件／存档写入流串行交接：在同一批已验收 S1a→S1b 基线上，S4→S4a；后者完成且 S5/S6、P2-002 S3-c 交接完成后才到 S6a。实际共写 `game-world`、执行内核、存档 schema 的次序由主 AI 记录；本稿不改变任何上游公式、审批或迁移。

**待确认，不由编码代裁：** ① S4 对 §5.2 的实际接线/精度、必修 WP 的来源及交付/返工边界尚无验收证据；② `05_Project与WorkPackage执行规格_V0.1.2.md` §4.3、§5.4/§5.5 对就绪、现行砍范围及预留释放有独立约束，§8.4 的新可选 WP 停用不是既有 `descope` 或 D-01 设计改稿，其兼容性由独立 GDR 检验；③ S5/S6 的真实首发事务、v4 持久化形状及 POP S3-c 都未锁定。各项交接与 GDR 未完成不得编码；真实自然发售/资金和真人体验未验证。六项退修回查索引：S4-A→§8.4.2/D3；S4-B→§8.4.3/D4；S4-C→§8.4.1、§8.4.3/D4–D5；S6-A→§8.5.1/F2；S6-B→§8.5.2/F3；S6-C→§8.4.3、§8.5/F1。

### 8.4 S4a：一个工作量账，两个可选任务

**唯一输入与输出。** 第 2 步预估和第 3 步确认使用同一个应用层工作量装配合同：既有模块/内容包生产量及原折扣 → P2-003 S4 六维替换/计费 → S4 已完成的 §5.2 有符号五学科偏移 → 拆解必修工包 → 单列 `T` 与胜出的 `X` 的两行绝对设计量（无交叉无 `X` 行）。§5.2 内部只对 `scope` 戏剧子量处理 `narrativeWaste`，不要再乘整学科或再加 `Δ`。按学科，`WP总量[d] = S4必修工包合计[d] + (d === design ? T + X : 0)`，其中 `1` 点＝`1` 标准人日；不能把任务塞进按原始工作量占比分摊的分母、协同折扣或六维档位成本。工期/预算预估按**同一合成 WP 清单**和相同产能规则派生，不用 `B+T+X` 代替总项目工时、也不承诺工期等于新增人日。无产能且有工作量显示缺岗，不显示零天。若有效学科为负、来源缺失或分摊不守恒，拒绝该预估/确认的工作量计划并退回规格，不夹断、不把负值分派给 WP。

首范围仅新建玩家项目的三步正式立项路径；AI、开档产品、旧入口与旧项目维持原状。第 2 步显示上游 `designUnitsEstimate`（全保守、0 技术门槛）和独立的可选设计量 `T/X`；若提供跨学科工期，只标「预估」并注明所用档位候选/人员假设，缺平台不假填门槛或受众。第 3 步显示 `designUnitsTotal`（仍是全保守 `B`）和同样分列的可选项，以及按当前合法候选和团队的工期；只有成功确认才冻结品类/题材、任务 ID 与工时、证据类型/文案键及候选标签信息，并建立 WP。无确认就只有预览，不占项目位次、不建预算承诺或工作包。固定档位、平台、团队、阶段时，预估和确认的 WP 清单除预览身份外须一致。第 4 步上游六维选档、重开历史及设计 ETA 仍以六维为准；可选剩余设计量在另一行显示，综合预计交付按必修进度另标。S4a 单独发布时可显示任务和静态示例，不显示已签承诺或对账；S6a 生效后再显示正式三条。

#### 8.4.1 唯一工作账与必修选择器（S4-C）

`ExecutionProject.workPackages` 是工作量、实际交付点和任务状态的唯一账；`worklogs` 与统一财务账本是产出和费用证据。可选包只由有效的 `sourceRef.contentTaskId` 识别（不借模块/内容包 ID）；稳定 WP ID 由**已落盘执行项目 ID＋稳定任务 ID＋design** 派生，不随界面别名、快照轮次改写。每个任务恰有一个 `design` WP，不与任何任务或必修包互设依赖；附属元数据只含冻结交付物类型 `setting_record` / `crossover_check_record`、双语标题与候选标签，停止时才写 `disposition { reason, dayIndex }`。状态、工时、余额只读原 WP，不另设任务进度账。现有正常 WP 和返工 WP 的分类不变。

**同一个选择器先分流再调用既有规则。** 执行层以有效 `contentTaskId` 为唯一可选判据；所有必修计算先取非可选集，再跑原各调用点的 `NORMAL/REWORK`、归档及状态筛选。有可选元数据但来源无效、双重来源、重复 ID 或可选依赖边是完整性错误，不按普通包容错。该分流覆盖：legacy 总分母/进度和 READY（`src/application/mediators/game-world.ts:1589-1655`）、QA/Build 的交付证据、内容档位与工期门判据（`src/application/queries/execution-qa.ts:22-69`、`src/application/mediators/delivery-gate-context.ts:200-214`）、返工 affected/baseTotal、目标构建、rebaseline 与撤销（`src/application/mediators/game-world.ts:1699-1773`、`src/domain/value-objects/project-execution-engine.ts:662,860-949`）。返工**入口前**剥离可选包及其日志视图，不仅在计算后扣掉；重建成功才按原 ID 将原可选包还回，同一全量账里的历史日志/费用不删除。排除只作用于必修/设计证据口径；派工、可选预览、执行财务和 `Build` 实际成本仍计入真实已发生的可选支出。`designUnitsTotal`、legacy `RangeItem`、工资等不另加同一笔。

#### 8.4.2 显式分配与可达性（S4-A）

第 4 步项目详情的「可选设计工项」卡提供一个**项目级**分配控件「必修优先（默认）」或「可选工项优先用 25% 的设计产能」。只在 §8.4.3 的同一生产编辑窗内可预览/确认；无需按员工分队。确认只持久化项目级计划枚举 `required_first | reserve_25`，用同一执行项目的稳定 ID 写一次。下一次未提交的日推进生效、同一计划重提无变化，切回默认即停止保留；选项不会提前写工时、建新前置或改变其他学科。没有剩余可选工项则当日等同默认；暂停或活动返工期间不分配给可选包，原计划不丢；首次到达 READY 永久冻结计划和工项（返工重入不重开）。

**派工顺序与例外。** 在现有五学科顺序与各学科派工规则下，设计轮到时先刷新必修依赖，就绪冻结点看到的才是当轮必修资格；保留既有队列内依赖传播和优先级，不另把阻塞必修计作已就绪。设当日项目真实设计产能为 `C`，有明确计划且可选可生产时：① 预留 `0.25×C`，按 T→X 执行，未用余额返还同日；② 剩余产能给必修设计队列，必修子包完成后依既有规则刷新必修依赖、继续消费；③ 再把未被就绪必修消费的余量给 T→X。无计划直接由②、③依次执行。可选包无必修出边，①、③不跨学科、不改必修资格或其内部次序；其他学科仍按旧规则推进。`Σ必修设计产出+Σ可选设计产出≤C`。最后一个必修包当天完成，也应先完成该日所有合规分配再按原时点提交 READY；零产能不派工，无计划不保证可选必达。

**预览与代价。** 比较「当前计划」和「拟选计划」，用同一已提交工作包/依赖、合法团队实际 `Cap_d`、计费输入和同一派工推演到原 READY。固定当前人员/档位、未来无额外返工或缺勤是预览条件；输出 C 能否按时完成/预计会停项/缺岗、各任务剩余、预计 READY 日差、按 WP/日取整的新增可选费用与总实支估计（美元和美分），另标延期期间可能继续发生的原薪资，不承诺实账余额或提前解绑资金。既定计划不使 `designUnitsTotal` 变、不把可选耗时加进六维档位成本；预览不可持久化进度或预支产能。S4a 尚无承诺对账时只显示任务结果预估；S6a 才对应已固化的 C。

**可复现反例及正对照。** `puzzle × horror` 的 T/X 各 5 点（各 5 标准人日）。同一立项确认后受控夹具的必修设计尾段剩余 60 点、日设计产能 4 点（4 标准人日/模拟日），其余学科至多同日就绪、设计必修无阻塞并可连续吃满；取原规则下单日设计价 $1.00/点（100 美分/点）作可整除对照。默认第 15 日必修完成且 T/X 零产出，READY 当天停项；选择 25% 则头 5 日 T、后 5 日 X 各每天 1 点，剩余 3 点给必修，第 10 日两个交付都完成、必修还剩 30 点。之后每天 4 点，第 18 日剩余 2 点用完进入 READY；可选多实支 $10.00（1,000 美分），没有额外人工产能、没有改变 QA/D-02 门，READY 推迟 3 模拟日。这个量化夹具可在真实命令测试中控制尾段输入，不替代 D6 默认资金自然发售、也不要求 60 点是首作真实配置。不得设置 `DONE`、`READY` 或补写日志来通过测试。

#### 8.4.3 编辑、停项、费用及证据（S4-B/C）

生产编辑窗按权威态同时判定：有 S4a 活动项目数据、玩家公司拥有当前项目、legacy `phase='PRODUCTION'` 且 `!isPaused`、执行 `state='ACTIVE'` 且无 `reworkSessionId`，并且既有 READY 截止尚未发生。首次 READY 的冻结由可选工项集合的共享截止日持久化（即使已全 DONE），不从当前状态猜；两种项目 ID 先解析成同一个已落盘内核态。砍除和计划改写均用此判据，拒绝时不改版本、计划或历史。

**日费用与完成凭证。** 生产入口在内存草案先执行 ①–③，按稳定 WP ID 汇总同日实际交付点；同包先吃一段、后又吃一段，也只按原 `round(总点数×日单位成本)` 生成一条汇总工作日志及最多一笔正 `project_expense`（一次取整）。按首次派工序提交，既有未分段包顺序不变；统一引用 `expenseKey(executionId,day,wp)` 及该 WP `referenceId`，零额有工作日志时仍不造交易。以批量入账的原结果核验日志/实账金额与身份，不能以账本幂等吞后段，或用已发布键再加一份产出。对 S4a 项目，执行态随同一事务持久化 `lastTaskDispatchDay`（包括成功零产出的生产日），两种项目别名检查同一字段；成功日重复无动作，回退日期非法，不以存在销售或有正费用判重。若本日尚无提交标记却已有本项目本日同键新费用，或实际结果与计划量/金额不符，视一致性错，不继续更新 WP。任一后序失败都不发布该事务的部分日志、点数、可选耗尽、截止或费用。

**S4-C：两模式统一整日发布。** `budget` 维持 P2-002 R3 §6.1 规定的整日事务；S4a 运行启用后，`intent` 也在同一个能力下逐日执行。边界由 `GameWorld.advanceSimulation`（`src/application/mediators/game-world.ts:3307-3349`）在任何当日写入前，按新建/冷读共用的有效模式与 S4a 运行启用态选择，不按当天有无可选工时或正费用切换；未启用 S4a 的 `intent` 不变，含 S4a 工包的存档不得降级到无整日事务的旧入口。以 R3 全日能力经集成验证为前置，若不能复用则阻塞 S4a；R2 不采用分段发布、不引入续跑游标。

从上一成功日复制可丢弃的运行态，**先隔离、再**推进 `GameCalendar`／RNG、跑 AI 与配员预步，再按原顺序执行 `DailyScheduler.executeDay`：销售、退款、营销、合同与人事/月结等阶段，随后经 `advanceProjectsBeforeCashCheck → advanceExecutionProjects → advanceProjectDay` 跑真实执行分支，并完成预算、现金与破产等后序。中途 `this.world`、项目/员工服务和执行双索引必须绑定当日草案，不能把调度器传入的当日 `currentDayIndex` 当成已提交日。草案内的各阶段共享同一 `FinanceService`／统一账本，保留交易及冲销、余额、承诺和幂等索引，不以有损存档重放代替运行态隔离。`advanceSimulation` 尾部的财务断言、服务索引同步和员工投影对齐中，凡可能失败或修改已持久化状态的步骤，都须在提交该草案前完成，不能在发布后才报本日失败。财务一致性与双索引校验通过后，世界（含 WP、日志、`lastTaskDispatchDay`、截止、员工投影）、账本、服务状态和缓存、日期/RNG 与执行双索引一起发布，并只对外释放已提交事件。沿用每阶段成功语义、模式公式、输入与顺序；外层事务不改 `intent` 旧销售、退款、反馈字段、成功的业务拒绝或正常跨日经营路径，不把 `budget` 销量和品牌机制接进 `intent`。现有可恢复的 `CASH_SHORTAGE` 仍按原规则只留下暂停及其既有风险标记，不留下该项目失败派工的点数、日志或费用；该暂停仅随整日成功发布，不在整日失败后补写。

**失败与重跑。** 未处理异常或最终校验失败即丢弃本日全部草案，不发布本日任何阶段、其他项目、事件或日期，并停止本次推进的剩余天数；同一次调用内较早成功的日仍有效。失败后保存只读到最后成功日；内存重试和冷读都从其 `currentDayIndex + 1` 重新调用真实 `advanceSimulation(1)`，依原顺序重跑整日，不直接调用调度器/项目函数、不跳过前序、不改日历补洞。已提交日仍用原全局日期和 `lastTaskDispatchDay` 判重，不以成交或费用判重。玩家改计划、砍除或独立交付各自提交，先于推进已成功的命令不因后续日失败回滚。

| 处置 | 唯一状态及后果 |
|---|---|
| 自然完成 | 仅当已提交正产出日志按 WP 汇总达到原基线、应付交易与日志和账本能对应，才认定该具名模拟交付物完成；完成日取最后一条正产出日志日。不得仅凭模板、状态 `DONE`、剩余零或界面手勾。 |
| 玩家砍除 | 仅生产编辑窗内按精确 `contentTaskId` 执行一次。待做、部分投入、已完成均可砍，转 `DEACTIVATED`、原因 `player_cut`，记录模拟日，剩余归零但保留基线、已投入和费用引用；重复对已砍包请求在同一编辑窗内无动作。越权、未知或 READY 后即使是同一请求都拒绝。砍掉已完成的交付不兑现、不发布标签。 |
| 首次到达 READY | 同一事务完成当日派工、入账、必修 READY 判定与可选集合截止；未完成的 WP 记 `unfinished_at_handoff` 并停用，已完成 WP 不动，原 `player_cut` 原样保留。READY 后冻结即使日后返工、暂停恢复、重新交付或冷读；不要求额外确认、不延后一天。 |
| 预算与工程变更 | 砍除和到期仅停止未来实际派工和费用，降低对应的剩余工作及前瞻成本估计；**不动现金、已付费用、工资、现有承诺金额、`CommittedBurn` 或 `AvailableCash`**。项目级未用预留只经既有交付/取消释放，`releaseUnspentProjectReservations`（`src/application/mediators/game-world.ts:2516-2524`）不因本命令调用。返工、重开、延期继续走上游路径，不改变可选基线、来源、计划和截止，不允许靠通用变更或 ref 重建复活工项。 |

**没有第五道门。** 所有真实 READY 入口（含日推进、返工完成/撤销、恢复后的日推进）统一按 §8.4.1 的必修来源执行既有阈值与检查，再写首次截止。`src/domain/value-objects/project-execution-daily.ts:189-192`、`src/domain/value-objects/project-execution-engine.ts:381-425,905-907` 是已见入口，交接还须列完整调用清单。旧项目不接分流/截止。四道门、D-02 和 Build 不改，也不让主动停留 READY 换可选工时。

**C 的证据与范围（S6-C 前置）。** 在经营模拟里，T 是题材团队交付的具名**题材记录**，X 是团队交付的具名**交叉对照记录**；例 `puzzle × horror` 的「超自然规则卡」与「灯态规则复验记录」是两份记录，不共用 WP、工时、日志或交易。真实模拟操作可审计的是各自任务身份、交付物种类和标题、最后完成日与实际投入/账本链接；不模拟或宣称产品真的跑过两次解谜、生成玩法结果、经真人验证或通过 QA。§2.3.1–2 作者文案和静态键保留作创作意图/示例，不是运行时已证实的承诺结果。运行项目和复盘用已冻结的双语「交付〈具名交叉对照记录〉／Deliver the “〈named crossover check〉” record」或「完成题材任务〈任务标题〉／Complete the setting task “〈task title〉”」，标签旁标「已交付设计记录／Design record delivered」；不要把静态玩法承诺原句作为已验证效果展示。S6a 冻结运行正文，不回写 S1 模板。若仍要求 C 声称实际玩法效果，现阶段无该可观察输入，退独立裁定，不用合成试玩结果替代。

### 8.5 S6a：立项承诺与发售对账的两个快照

**立项一次固化。** 唯一原始快照是 `Project.promises?`，并在同一成功立项写独立资格标记 `Project.promiseProtocol=1`（旧档缺省；不从题材、日期或市场口径推断）。固定 A/B/C 顺序，实例身份为持久化 `Project.id`＋槽位，头部含规则版本 `1` 和确认 `dayIndex`。每条保存槽位、模板 ID、冻结的中英运行正文和绑定；A/B 用已锁定的 `dimension / preferredOption / alternateOption`；C 绑定 §8.2 已选的稳定 `contentTaskId`，正文采用 §8.4.3 的具名模拟交付口径并用对应语言标题插值。确认原子提交标记、快照、冻结组合、WP、原财务承诺及索引；失败、只预览与请求重试不给项目补签或重复建档。改模板/译文、档位权重、返工或售价均不重绑。项目页只显示准备态和截止，玩家可在生产期操作 §8.4.2 的分配控件，READY 后不能再改变 C。

**上市一次对账。** 唯一历史结算是 `Product.promiseSettlement?`，由真实玩家发售成功命令在原发布提交点同批写入；成功 `Build`、按钮预览、销售日评估、后续产品版本和读档不触发结算。以原 `Product.sourceProjectId` 作为一次上市归属，以 `(sourceProjectId, slot)` 对上立项实例，不增产品 ID/排序键生成器。结算候选从同一已校验的发布输入读两路：A/B 读取 P2-003 S5 用于上市评分的**同一生效合法六维定稿**，偏好档 `1.0`（`earnedHalfUnits=2`），另一合法档 `0.5`（`1`）。C 读取 S4a 对指定 WP 的首次截止终局投影，`DONE` 且有具名交付的真实完成凭证得 `1.0`（`2`）；`player_cut` 或 `unfinished_at_handoff` 得 `0`（`0`）。已进入合规发售路径却仍存在未冻结的活动可选包是状态完整性错误，不伪装成正常未完成。错选的合法档不归零；六维不合法由原上游门处理，不新增承诺分支让它通过。缺/错引用的已标记新数据是保存完整性错误，不拿来当 0 分或免费通过，也不把正常未完视为坏数据。

`Product.promiseSettlement` 头部保存 `version=1`、项目 ID、产品的 `launchDay`（模拟日）；逐条保存立项实例、模板 ID、两份原文、原绑定、半条整数值及原因。A/B 原因由实际档位 ID 表示；C 原因枚举为 `completed` / `cut` / `unfinished`，并保存原工包 ID、已投入点及适用的完成/停用日。仅出版已完成未砍的交叉任务标签，保存到本结算的独立只读 `crossoverSellingPoints`，零或一项，含规则级 `labelId` 及立项冻结的双语标签；不回写 `ProductBlueprint.positioning.sellingPoints`，不从当前目录补标签。母数固定 6 个半条：对账服务只保存 3 条半条值，`fulfilled = Σ halfUnits / 2`、`ratio = Σ halfUnits / 6` 由已保存数精确派生，不再持久化第二个总分。界面可显示 `2.5/3` 和两位小数 `0.83`；原四象限、双评分、定价体检沿用 P2-003 S6 的实时口径并同屏分开，无综合指标。

#### 8.5.1 真正的首发入口与分段提交（S6-A）

当前 `src/ui/state/game-store.ts:321-362` 先上市，才写首次价格和三渠道营销，后置命令即使失败也可能清计划、提示成功；该链不符合本稿。P2-003 S5 持有并须先交接以下首发契约，S6 的复盘只读，S6a 仅在同一事务附加对账。`src/ui/pages/deliver.tsx:110,135-140` 选择的价格/营销计划沿单一持久化来源按 canonical `Project.id` 管理；S5 对接当前 `deliveryLaunchPlans` 时交接旧键的权威 alias 归一与实际保存，不能同时在 Store 与 GameWorld 保存两份独立计划。

1. **先成功交付，后独立发售。** 交付沿旧 D-02 沿用授权：成功后 `Build`、交付记录/既有预算释放是已提交事实。首发方案是待消费的项目级草案，方案先经应用层保存为待用草案，交付命令通过同一 canonical 项目读取；仅修改方案不重作或撤销 Build。没有方案的在制旧档，可在真实首发页重新明确选择，原兼容缺省只对上游认可的旧入口在预检中解析成合法参考价＋零营销；禁止先发出无价 Product 再在 UI 补默认。
2. **发售预检只读。** 唯一命令读取项目、已提交 Build、唯一来源、交付/日期/平台/公司等上游守卫、生效合法六维和任务截止；从唯一方案确定首发价（同 POP 已存有序锚、S5 合法档、正安全整数美分），同时按现有营销语义预检 `social→expo→ads` 三渠道同档的逐渠道整数美分范围（`src/simulation/services/marketing-service.ts:72-98`），以及适用的发行全控限制（`src/application/mediators/game-world.ts:3398-3409`）；`0` 不建活动。三路合计只展示，不设合计上限或首发营销现金守卫，不预扣投放费用；日常投放支付和失败仍只在原营销 `tick` 发生。UI 只送项目身份与已确认方案身份，不生成产品、事务或旁路调用后置 `setProductPrice` / `setMarketingBudget`。预检失败不触碰计划或项目。
3. **单次发布。** 在同一未发布草案内依序准备 Project 转态、真 Product 及最终首发价/双评分；构建营销活动（原 `setMarketingBudget` 守卫/领域事件语义复用，按三渠道原序），附加承诺快照与标签，再按模式处理上市认知/品牌和涉及的现有财务变更，最后校验并消费同一计划，统一发布 Product、计划消费、现金/承诺/索引及事件。营销活动在首发命令登记，不把未来日常营销 `tick` 的花费提前扣；正常后续改价、营销变更仍走已有独立命令。UI 在整个命令成功后才刷新成功，错误保留原可编辑方案和已成功 Build。玩家独立上市在两模式下均使用自己的命令事务；若已在全日暂存内执行，只更新外层暂存、直至整日成功才对外发布。`budget` 的 D+0 仅准备原上市认知及 `brandImpact` 等既有结转输入，不提前改公司品牌或入账；奖励仍依 R3 在 D+1 购买分配后结转。`intent` 的公司品牌仍按既有上市时序处理，不动生产旧 `intent`/旧入口或 AI。S5 若不能提供这条边界，S6a 不派发。
4. **失败与幂等。** 预检、任何渠道、已暂存结算/品牌后的异常或提交校验失败，放弃本次发售全部变更，不回滚先前成功的 Build、预算释放或研发。计划仍可改、可从存档重提；已成功发售后，按 `sourceProjectId` 检查唯一 Product，不论同参数、换方案或冷读都沿上游重复拒绝且不再次扣费/改档/发事件。失败日不占未发布业务位次、不重复记账；已有身份按原字段核验，`caliberVersion`、POP 首评/摘要、原销售/退款不作为幂等锚或承诺版本。

#### 8.5.2 存档成对不变量（S6-B）

| 读到的权威数据 | 唯一行为 |
|---|---|
| 原项目无 `promiseProtocol`、无承诺；关联产品也无 `promiseSettlement` | 与无来源但无任何承诺数据的合法旧/开档产品同样显示「未记录」，不是 `0/3`。S4a 启用前项目不补 WP、偏移或完成态；S4a 已运行但 S6a 前立项的项目不追签，后来发售不补结算；不使用版本号、合法题材、日期、评分或新 ID 的外观猜资格。 |
| `promiseProtocol=1`、合法三条，项目尚未发布且无任何产品 | 合法在制／交付后待发售，允许原路续玩；没有历史结算。取消不能凭空生成 Product。 |
| `promiseProtocol=1`、合法三条且项目已发布 | 必须存在**一款** `sourceProjectId=Project.id` 的产品且有 V1 完整对账。校验项目/产品/结算 ID、发售日、槽位、实例、模板、冻结正文、绑定和 C 的证据 WP 一致；原执行态仍可核对时逐键比终态及日志引用。比对保存值，不从现版本评分、译文或目录重算。 |
| 缺错误字段、单侧或两侧被删 | 有 marker 但三条缺或非法、源有承诺但标记缺、只保存一侧、已发布却无产品、仅产品结算却无合法来源、多款指同一承诺项目、标签不匹配 C 结果，都报存档一致性错误，加载/发布不合成数据。**两侧快照都缺但独立 marker 还在也拒绝**；若所有三个识别信息都被一起擦掉，又没有其他承诺数据，仅按旧档读取（不可辨识的外部篡改，不用题材或市场口径猜回）。 |

**内核/legacy 双索引。** 写档维持一份权威执行状态；如存储格式保留双键切片，发布/冷读要校验两键唯一指同一内核项目与合法 legacy 归属、WP/计划/截止/证据/费用引用逐项一致，再组装共用内存对象。新承诺项目只剩一键、内容不一致、同一内核 ID 多归属或别名挤占其他项目均拒绝，不采用「先读哪边」或让 `Map` 覆盖；旧档无 P2-004 结构仍保留原读法（不为它伪造别名或结算）。若归档策略可能删来源/凭证，S5/S6 须先交接可冷读的保留方式；发布时有凭证不等于可在旧档推测重建。

仍建议在 P2-003 上游 v4 可选内嵌存储，不额外升 `SAVE_SCHEMA_VERSION` 或 `caliberVersion`。上游若不能安全保留 marker/双索引、计划及可选形状，先另审版本策略而非借 POP v3；不承诺旧二进制可读写新字段。

**体验核对（未验证）。** 同组合、同团队各走「设 25% 完成具名记录」及「维持必修优先或提前砍除」；看玩家能否从预览预判任务截止、可能延迟及沉没成本，能否实际操作并说出放弃后的资金不会立刻返还。售后让玩家区分「档位走另一路」「砍除」「截止未完成」，指出下一作可做的选档、产能或计划决策，并说明「设计记录交付」不是试玩结论。未组织真人验证不能作体验通过。

---

## 9. 验收口径

| # | 步 | 断言与拟测试用例名（不是现有用例） |
|---|---|---|
| A1 | S1a | `校验目录覆盖与双语作者锚点`。穷举 12 品类、20 题材，逐项比对 72 品类命名、120 题材修饰、20 专属任务、12 A、20 B、1 默认 C。任务 ID 唯一且工时为 4–6 整数。独立于实现表硬编码作者锚点：`racing × slice_of_life` 的 T=4、A=`loop=pressure`、B=`soundtrack=loop`，匹配 §2 双语文案和 §6.1 首作／解锁夹具所示相同绑定与上限；`puzzle × horror` 的 T=5、A=`loop=pressure`、B=`art=pixel`；`historical` 的 T=6、B=`music=pulse`；`extreme_sports` 的 T=5、B=`effects=clean`。逐字断言锚点双语 A/B 与题材证据，交换两个合法工时、将同维文案装给另一题材或把赛车 A 改回 `bespoke` 都应使对应锚点失败。 |
| A2 | S1a | `六维基值与五学科偏移`。逐值断言基值及 §5.2 的有符号偏移，数值误差 ≤ `1e−6` 点。对已知中性 `costBias={}` 分别传 `false/true`，再对 ID 缺省及未知分别传 `true`。四个用例均逐键断言六维、五学科的期望，确认合法中性开启为 `(0,0,0,0,5.75,0)` 和 `(0,4.50,0,1.25,0)`，缺省或未知各键显式为零。把未知记录改成 `{}` 进入公式的反证应使零值断言失败。 |
| A3 | S1a | `上游验收证据及目录复用`。登记 §8.1 要求的正式版本、验收记录和真实路径用例。定向测试比对同 ID 的向量、年代、原始偏向、亲和与获准目录，包含有效题材的正例，缺省或未知 ID 均无内容，读取前后存档逐位相同。年代、拒绝路径、真实发售投影与冷读验收引用上游用例。 |
| B1 | S1b | `240 格静态拼装与优先级`。断言导出稳定、58 次规则命中、54 个交叉格、4 个重叠、186 个无交叉，胜出数 `15/12/13/14`。每格六维、一条专属任务、A/B/C 各一。交叉工时依胜出规则为 `5/7/6/8`，`T+X` 为 4–14 点。断言四个重叠格依 §2.3.2 胜出。独立断言 `puzzle × horror` 只保留交叉 C、`T+X=10`，反证恢复默认 C 与交叉 C 并存时模板计数或 C 绑定失败，倒置首条优先级时重叠锚点失败。`racing × slice_of_life` 只留 `c:theme` 且绑定 `theme:slice_of_life`，中文完整呈现 `完成题材任务「日常可信度」`，英文完整呈现 `Complete the setting task “Everyday consistency”`。 |
| B2 | S1b | `规则级标签、任务证据与只读性`。每格断言交叉任务和标签为零或一。54 个交叉任务实例 ID 各不相同，全表 `labelId` 去重后恰为 4 个声明值。`puzzle × horror` 和 `simulation × crime` 共享 `cross-label:verify_rules`，交叉任务实例 ID 各自含组合键，反证把组合键拼入标签 ID 时精确键与去重数断言失败。任务输出分别解析题材及交叉证据，`puzzle × horror` 精确比对规则卡与两次运行对照的不同证据键及双语说明，换成同一证据应失败。结合 §2.3.2 的四类样例核对玩法消费，调用前后逐位比对项目、存档、蓝图 USP、上游模块和题材 ID，输出只含候选模板而无任何完成状态。 |
| D1 | S4a | `p2-content-workload.test.ts`「六维基准与题材生产偏移各归一处」。同品类/模块/平台/档位改题材或文案，不改变 `B`、档位公式、进度、重开不退款及专属市场项（运行 P2-003 §7#8/#9/#10/#17）；全保守/全进取另比。关闭/开启 §5.2 时必修实际 WP 与预估的五学科差逐键对齐 §5.2（同组合、含增量、负值、中性、无/未知题材），误差 ≤ `1e−6` 点，不许逐维舍入或失掉无来源学科正量。反证二次叠加、截负、浪费乘整学科、重加 `conceptWork().design`。 |
| D2 | S4a | `p2-content-workload.test.ts`「240 格两种支援上限的 WP 守恒」。每格 0/2 支援共 480 行，比预估、确认和按来源求和的实际 WP；无交叉 `X=0` 且无对应 WP；逐个比较 T/X 自身绝对值而非只看总和，`puzzle × horror` 为 `5+5`，`racing × slice_of_life` 为 `4+0`。复核 §5.1 的 `T+X=4–14`、`B+T+X=64–207`（人日＝点），外加五学科运行包络另报。反证将任务送入 synergy 按比例摊薄、写回 B、再建一个任务包。 |
| D3 | S4a | `p2-content-task-lifecycle.test.ts`「S4-A：真实选择破除饥饿」。经真实 `puzzle × horror` 立项，使必修设计尾段 60 点、日产能 4 点而别科不拖尾，走分配控件预览/确认、真实推进和已有 READY；不开计划第 15 日 READY、T/X 均零，开 25% 第 5/10 日各完成一份具名记录、第 18 日 READY，两包共加 $10（1,000 美分）的可选实支。逐日核产能不超 4、必修内部序不变、锁资格前必修前置/同日解锁可继续被消费；无设计产能及切回默认分别不生新产出/不预留。反证移除计划实际分流、从其他学科借产能、把阻塞必修错当可产出、规划预览写账；并用已就绪但未完成 X 分支走真 Build/上市证明非第五门。 |
| D4 | S4a | `p2-content-task-finance.test.ts`「S4-B：生产窗、停项与实账边界」。真实 T 的 5 点（5 人日）分别在未做、实做 2 点、全做后砍除，减未来工作 5/3/0 点；比之前实际费用、交易序与引用、现金、既有承诺、`CommittedBurn`、`AvailableCash`，砍除瞬间均不变；现有交付/取消释放点仍触发。拒绝非所有者、非 PRODUCTION、暂停、活动返工、READY（包括返工后来回 ACTIVE）、终态；成功后保存/冷读不复活。隔离构造一天实际设计产能 2 点、必修可消费 1 点、T 尚 ≥1 点且保留 25%：T 两段各 0.5 点，设单位成本 $1.01（101 美分），合计仅一条 1 点日志及一笔 $1.01（101 美分）账，分段取整为 102 美分的错误应红。无故障、实账写入后再失败、内存/冷读重试及已成功日重提，逐笔比费用/引用/余额及产出；`intent` 与 `budget` 均按本表下方「D4 日结恢复」从真实推进验整日回滚，不能只比较期末汇总。 |
| D5 | S4a | `p2-content-task-lifecycle.test.ts`「S4-C：单一选择器隔离必修证据」。真生产推进形成未完、部分、完成、已砍可选包，固定必修和冻结蓝图逐项比旧进度/分母、QA 诊断、D-02 必修资格/阻塞项、Build 内容档位、原返工 affected/baseTotal 与保留交付点；实际成本仍含已入账的可选支出，D-02 `iqVector.deliveryAdherence` 按原实际成本公式可变（`src/domain/value-objects/product-completeness-gate.ts:221-242,269-287`、`src/domain/value-objects/product-completeness-quality.ts:128-135`），不比较整份归档。真实返工成功/撤销、六维重开和读档保留可选状态、计划、截止、ID 与日志/费用成对；注入未分流的普通可选包应改变这些必修断言，故须在返工计算和重建前截断，不能仅在最末回写 WP 时补还。另校准备交付当天恰完成应留 DONE、不走未完分支；已过截止后所有可达 READY 入口无复活。旧含/缺/未知题材项目不补行为。 |
| D6 | S4a | `p2-content-first-launch.test.ts`「首作真实路径工作量/现金配对」。按 §5.2、seed 42、`$120,000 = 12_000_000 cents`、旧金山/动作/街机/推荐范围，同题材正常分支依次与「仅抑制整组 Δ」「仅不装配 T/X」的隔离夹具比较。动作×末世应为 `art +6.00/qa +1.60` 且 `T+X=12` 人日（5+7）；动作×恐怖为 `art +4.50/audio +8.40/qa +1.25` 且 `T+X=5` 人日（5+0）。仅关 Δ 时作者任务相同，实际完成状态由相同命令与产能自然产生，不强固定而隐藏进度差。报告必修量与可选量/实际投入、瓶颈、预算承诺和逐笔费用、READY/交付/发售日、最低实际现金（美元＋美分）；真实招聘、推进、交付、发售，禁止提高资金/改工资/手置状态。无偏移基线不通报告上游阻塞，新增负荷致破产或无法自然发售则不通过。 |
| F1 | S6a | `p2-promise-launch.test.ts`「S6-C：真实具名模拟交付和逐条计分」。`puzzle × horror` 用 D3 真实计划使 X 完成而未砍，核 WP、唯一产出日志与交易、最后完成日、冻结的交叉记录标题；A/B 同进取、同保守、混合依次 `[2,1,2]`、`[1,2,2]`、`[2,2,2]`，比值 `5/6,5/6,1`。真未完与真砍除为 `[2,2,0]` 但原因不同、无标签；只做 T、只命中模板或手置 DONE 当不了 X，砍掉已完成 X 不兑现；运行文案无「已实际验证玩法」的宣称。另验 `racing × slice_of_life` 真 T 完成、无交叉标签，按 §6.1 首作与解锁达 `3/3`，高级档锁仍在；改目录/译文再冷读，历史结算和标签仍为原值。 |
| F2 | S6a | `p2-promise-launch.test.tsx`「S6-A：真正前端发售与两次写后故障」。从玩家交付/项目页走 Store→唯一发售命令而非直接调用域函数。合法首发价、三渠道计划、分数、结算、既有事件一次成功；缺 Build、早发售、无效价或方案中任一渠道金额不合现行范围均前置拒绝（如非法档值 $9.99＝999 美分，低于最低 $10.00＝1,000 美分；不把坏值做成 UI 可选项）。正常最高合法同档三路须通过：以现有高档单路 $1,500/日＝150,000 美分/模拟日、三路 $4,500/日＝450,000 美分/模拟日作基线（`src/content/p1-ui-tuning.ts:42-47`）；S5 若独立批准调档则用其最高合法档。其他上市守卫满足、仅未来营销现金不足时，不因三路合计或该现金不足拒绝；既有发行全控若在上市入口适用按原语义拒绝。两次独立后序注入须先通过预检：① 确认暂存 Product 已有价且 `social` 已实际登记活动/事件后，使 `expo` 登记阶段返回失败，不用预检本应拦下的非法金额冒充；② 确认三路活动、结算及上市认知已在暂存域后才于最终校验前注错；`intent` 查看已暂存的既有公司品牌写入，`budget` 查看已落草案的结转输入，断言 D+0 无公司品牌结转/营销扣款，不伪造当日交易。不能进入后序即抛。两次均保留此前真实成功 Build/交付时释放、计划和世界/索引/现金，无暂存产物或 UI 成功提示；无故障、失败后内存重试、失败后冷读重试逐项比较，新 ID 按上游行为核对，已存业务 ID 不改。成功后重复/改参/冷读不再写，只有一次计划消费与每类既有事件；另从成功 `budget` 首发保存态推进 D+1，核购买分配后才真实结转，写后故障整日回滚，冷读重试仅结转一次；`intent` 旧入口回归不变。反证恢复后置 `setProductPrice` / `setMarketingBudget` 会留下未定价产品、半套活动或被清空的计划，测试必须报对应差异。 |
| F3 | S6a | `p2-promise-save-review.test.tsx`「S6-B：成对完整性与最近历史展示」。正对照：v3→v4 老档、v4 真空/空、无源的合法开档品、S4a 已有任务但无牌记项目续玩发售；均「未记录」。新在制/已有 Build 未发布只有 marker 与 promises 合法，合法发布则全套并且两索引复用同一状态。逐个反证：已发布有源承诺无 settlement、仅产品有 settlement、marker 还在但两边均删、已发布缺 Product、重复 `sourceProjectId`、缺别名/别名内容不一致、悬空 C/WP、快照日/绑定/正文或标签不合法；在上游解析后应用发布前拒绝，不能改为零分或挑一份入内存。显式记录 marker 与两套均丢失的不可区分边界。产品详情与复盘两入口只显示实际原因/文本和标签、保持原轴与 POP 约束，不补写。 |
| F4 | S6a | `p2-promise-market-isolation.test.ts`「对账与标签不回流经济」。在同一已提交存档固定产品业务身份/市场输入/日期/团队/评分输入，单独扰动对账及标签（不再推进生产以免引入合法时间/支出差）；对照已批准的真实上市和市场路径，媒体/玩家分、`playerSentiment`、`f/g`、认知日增量、需求分配、实际成交、费用/品牌与逐笔退款不变。对不可被该夹具覆盖的立项/WP 正成本沿 §9 D3/D6 实测，不以隔离结果宣称工期无差。反证把标签写蓝图 USP 或把兑现度乘入评分/购买概率。 |

**D4 日结恢复（S4-C，`p2-content-task-finance.test.ts`「真实双轨推进失败后重跑同一日」）。** 对 `intent`、隔离 `budget` 分别用同一可保存起点做各故障与无故障对照：已有一款在目标日 `D` 正成交的产品；用玩家真实立项和计划命令建立其唯一在制 S4a 执行项目，同时用正常 AI 日结/月度决策建立另一公司有在职分配人员的 legacy 在研项目（`src/application/mediators/game-world.ts:2793-2829,3031-3045,3183-3206`）。选两项目自然有正产出的**月末**作 `D`：AI 走真实 legacy 研发和月末工资兑现/项目分摊（`src/simulation/phase/daily-scheduler.ts:121-132,205-233,344-435`），不为它造执行索引或日 WP 费用。令真实 `GameWorld.advanceSimulation(2)` 的首日 `D−1` 成功；在 `D` 两个独立分支注错：① 确认正销售、AI 实际学科产能已消耗并减少剩余工作，按原产能口径的预计剩余工期缩短（或实际跨过研发阶段），月薪交易及对应分摊使 AI 项目 `budgetSpentCents` 增加，玩家 S4a 正费用已由真实账本接口写进同一日草案，再于玩家 WP/投影发布前抛错；② 也确认前述写入，且玩家 WP/日志、`lastTaskDispatchDay`、legacy 投影、执行双索引（两键同一状态）与费用都已写进**同一日草案**，待后序真实调度完成、整日最终校验通过前抛错。以真实暂存写入为判据，不依赖项目列表顺序。故障钩子只附加在生产推进链，不替换流程，不造第二个玩家在制项目、不手拼 WP/日志/分摊、不预写 `DONE` 或直接调用测试专用推进函数。

两种故障均须保留与独立单日对照一致的 `D−1`：检查运行态及失败后保存态的日历/世界日、RNG、销售、交易序和每笔余额、承诺/索引与事件；分别比 AI 项目的剩余工作、工期或阶段、版本、分摊及关联薪资交易，玩家项目的 WP、日志、实支、截止、`lastTaskDispatchDay`、legacy 投影和执行双索引。`D` 的任何变化均不得留在发布态或存档。分别移除故障在原实例重试、及把失败后所存状态冷读后重试，皆只调用 `advanceSimulation(1)`；必须重进 `D`，上述两项目及整日结果均与同起点同输入无故障世界逐项一致，交易/分摊及执行幂等键只发布一次，也不重新执行 `D−1`。再推进一天应为 `D+1`，不能补跑或重写 `D`。随机审计 ID 比较仅用 R3 §6.2 允许的非业务别名，禁止忽略业务身份、顺序或余额。另锁 `intent` 无故障对照：固定世界/市场输入、日期、种子，隔离可选工包的合法产能与费用差，原市场公式、销售份数/金额、反馈、退款和既有阶段顺序不变。反证恢复「只回卷日期／只撤玩家项目」应留下同日 AI 研发、分摊或销售/财务差异，或导致重试跳过 `D`。

V0.3 作者静态复算覆盖 72 个品类命名、120 个题材修饰、20 个专属任务、12 个 `loop=pressure` 的 A、20 个 B。240 格合计命中 58 次，首条胜出数为 `15/12/13/14`，其余 186 格保留默认 C。交叉任务实例 54 个、去重后标签 4 个。`T+X` 频数为 `4→66、5→72、6→48、10→18、11→5、12→17、13→10、14→4`，0/2 支援下全保守 `B+T+X` 为 64–207 点（64–207 人日）。§5.2 的六维与五学科对照和 §6.2 的逐条加总已复算。实现、正式依赖验收和实机验证仍待执行。

编码交付按 `CODEBUDDY.md` §13.2 回填上表 ID→测试文件:用例名、数据/240 格导出、反证与对应差异、存档兼容说明及真实退出码；不得用全量绿代替上述新增覆盖。

---

## 10. 待决与不在范围

| # | 未决内容 | 所属门禁 |
|---|---|---|
| N1 | §2.3 规则全展开有 54 个候选格，不等于内容有效：检查 4 个重叠的优先级、未命中格是否仍有可感知区分；不能按数字补格。 | S1b 设计审查及导出 |
| N2 | §2 已给全量双语作者表、逐项工时及交付证据；GDR 须核对语义、独立性和完成边界。S1a/S1b 不写完成状态，工时的真实影响与可追溯任务状态仍由 S4a 审核后重放验证。 | S1a/S1b 内容审查、S4a 数值与状态 |
| N3 | `baseThemeCost` 六基值、四→六→五映射、叙事子量位置已给候选，未获独立 GDR。若量级不可感知或首作无法完成，退回重标定，不让实现代裁。 | **P1，阻 S1a 派发（基值/静态契约）及 S4a（运行接线）** |
| N4 | 卖点只有独立展示投影；不新增传播、销量、出圈或品牌数值通道。 | 非范围 |
| N5 | S1a/S1b 复审 A/B 选档语义、C 替换及本地化。S6a 另审半条显示、结算快照字段和版本。 | S1a/S1b 模板，S6a 契约 |
| N6 | 单列工时的完工、砍除状态源、扣费与剩余工时预估尚未审定。`designUnitsTotal` 仍为 60–195 点。单列工时已静态复算，实际工期与资金待重放。 | S4a 独立变更审查 |
| N7 | 以 §8.1 登记 P2-003 S1 的正式验收版本、记录与用例。 | S1a 派发前置 |

不扩品类/题材数量、不增加六维档位、不改变单题材或单平台、不补 12 个核心模块、不扩品牌、不改 P2-002 / P2-003 和 `spec/`。

---

## 11. 与另一方案的差异（记录，供后续追溯）

看过一版外部方案（单页原型，实现 1 个组合：灵异×益智）。采纳 3 条，否决 2 条：

| 对方的做法 | 我的处理 | 理由 |
|---|---|---|
| 类型模块 / 主题模块 / 交叉模块 三层拼装 | **采纳**，落 §2 | 240 组合不能靠手写；按 §3 分开核算可复用的源记录和组合产物 |
| 「画像不是分数，是承诺」 | **采纳**，落 §6 | 这是我原设计缺的第三根轴；但要可对账，不能只是文案 |
| 可发售底线 + 可选打磨空间 | **已有**（P2-003 六维全定稿=底线，进取档=打磨） | 两版收敛到同一处，说明这条是对的 |
| 目标玩家由玩家手选（4 选 1） | **否决** | 手选 = 玩家直接挑收益最高的客群，变成纯优化题；且绕过 P2-002 的需求池分群。受众必须派生（P2-003 §3） |
| 开发任务是 5 条固定项 | **否决** | 不能体现组合差异。静态组合为六条品类维度任务、一条专属任务，可再有一条交叉任务；新增任务如何占产能须过 S4a。 |
| 评价只用文案，无数字 | **否决** | 没数字就进不了销量，「叫好不叫座」不可达。双评分已在 P2-003 §4.4 定完 |

**对方最值得学的一点**：它把「中途设计」做成了内容级选择（选超自然现象、选推理方式），而不是六维开关。本批 §4 就是把这个形状**生成化** —— 让 240 个组合各自有自己的取舍台名字，但底下还是那六个维度。
