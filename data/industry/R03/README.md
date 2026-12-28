# Game Industry Tycoon · 产业资料库 R03

2026-12-15　｜　研究版　｜　候选时点 1980-01-01

打开 [1980 年开局档案](1980.html)。可以先从「设备与渠道」选择 TRS-80，查看同期报价和竞争作品，再试「路线推演」里的移植方案。无需联网，外部文献链接除外。若只需当时的信息，请单独取 [元旦快照](opening_1980.json)。网页另含研究者可查看的年内事件。

## 开局能支持哪些选择

| 场景 | 证据 | 能支持的设计判断 |
|---|---|---|
| 电脑软件 | [SoftSide 1979 年 5 月](https://www.atarimania.com/mags/pdf/SoftSide_Vol_1_No_08.pdf#page=3)列出一次刊载、买断与录制磁带版税 | 允许试投和协商；能否签约、费率与回款时间未知 |
| 引擎与工具 | [Scott Adams 访谈](https://www.gamedeveloper.com/business/dev-interview-scott-adams)谈到将内容放入数据库、用解释器读取；[BYTE 1979 年 8 月](https://www.worldradiohistory.com/Archive-Byte/70s/Byte-1979-08.pdf#page=186)刊有多机型策略游戏 | 可研究自用工具如何发展为移植业务。工具可复用不代表已有付费的通用引擎客户 |
| 家用机 | [Intellivision 试销资料](https://www.intellivision.us/intvlibrary/Intellivision_Book.pdf#page=135)指向加州弗雷斯诺局部试销 | 地区覆盖与第三方准入各自核实 |
| 街机 | [Cash Box 经销商报道](https://retrocdn.net/images/5/5d/CashBox_US_1979-12-01.pdf#page=50)和[机台要价](https://retrocdn.net/images/5/5d/CashBox_US_1979-12-01.pdf#page=51) | 可观察试放反响、机位竞争和设备报价。没有据此生成实际订单或单机流水 |

### 数字边界

30 个参与者包含公司前身、个人、刊物和渠道。16 类设备或市场包含两种地域街机分类、开发套件、固定内容硬件及局部试销机型。70 条作品与机台有地区版、机型版、合辑和已经公布的产品。31 条为 Atari VCS、11 条为 Odyssey²、11 条日本街机、5 条美国视频街机、2 条弹珠台、10 条电脑版本。目录样本偏向美日，不提供全球份额或元旦实际库存。16 条商业证据含非金额观察和不同币种。10 种技术是实现方法和能力实例，不授予玩家使用权。

**仍缺的数据**　地区活跃设备、人口购买力、软件销量随时间的变化、失败与滞销样本、合同签约金额、零售抽成、成本和客户验收周期。尚不能证明两种身份都可靠首年收入维持现金流。未把 1980 年改为正式起点。

## 文件分工

| 文件 | 使用方式 |
|---|---|
| industry_R03.sqlite | 研究主库。只需开局事实时读取 opening_firms、opening_systems、opening_works、opening_tech、opening_evidence 五张表 |
| opening_1980.json 与 opening_*.csv | 五组当期事实。JSON 内嵌本层来源。refs 为空格分隔的来源键，CSV 关联 sources.csv。date_ref 是证据所指的时间，意义见 evidence，未定月日保留为空或低精度 |
| opening_crosswalk.csv、boundary_decisions.csv | 将开局对象关联历史主体，并记录早期主体的取舍。works 使用作品名称作为系列索引，不把多个地区版合并销量 |
| events_1980.* | 13 组年内研究事件，独立于元旦资料。日期精度保留年、月或日。年度记录不补到元旦，场测不算正式发售 |
| design_examples.* | 两条路线各三个未确认案例。contacts 是参照对象，不代表洽谈或签约。refs 仅支持其历史背景 |
| lineage.csv、observation_alias.csv | 每条 R02 内容的处理去向、跨来源观测复用关系。分组记录用维度和源行键定位，原始 ZIP 单独保留 |
| regional_links.csv、vcs_review.csv、review_queue.csv | 目录间候选、12 条 VCS 疑点及修订、待核事项。573 条排查提示可重叠，未覆盖所有史实疑点 |
| validation.json | 主要输入指纹、表行数和自动检查摘要。input.zip 为用户 R02 原包本地别名，vg.csv 为完整 Zenodo 文件 |

## 研究主库的口径

- **销售。** sales_reference 为 [VGChartz 历史样本的 Zenodo 版本](https://doi.org/10.5281/zenodo.5898311)，16,598 行，source_rank 保留排名。原始单位百万份转为整数万份。缺失年份和未知发行商不补值。cohort_reference 是按源发行年或发行商汇总，同一批 16,327 行分三种方式复算，共 1,207 组。不能相加或视为逐年卖出量。publisher 的 release_year 为 NULL，first_year 和 last_year 是观测范围。第 50 行按原表欧洲 337、日本 308 万份。vcs_review 独立保留美国月份，未覆盖源发行年。qualified_reference 是过滤已知冲突后的研究子集，保留样本偏差。
- **地区。** regional_catalog 来自 [GameDB](https://github.com/jasonsperske/game-db) 的美国区，2,749 行。原生 ID 与日期精度保留，排序字段已移除。仅 Genesis 与 GEN 作平台代码对应。regional_links 中 196 对同名同平台候选，106 对年份有异，未认定为同一发行版本。platform_map 仅供平台家族查找。
- **历史。** history_entities 载入 R01 的实体和事件，observations 为 61 个观察值，保留范围、单位、日期和大于等限定词。22 条官方观察与 1 条年鉴重复观测保留来源关系。annual_evidence 汇总 1970—2026 年两卷年鉴，1985 年重叠处采用后卷。前卷只取史实、目录及财务，不导入推演。原表有「≈0」、空值和不同财年，raw_value 保留原文。annual_actual_reference 排除已标明的预测、估算、未完年及争议项，仍需按地区、统计窗与指标分开。1990 任天堂财年仅七个月。
- **候选。** candidates 的企业、规格、技术、评分、日历、奖项 495 行只供核查。不能把公司成立年当作经营游戏的年份，把评分样本当作玩家偏好，把日历当作已发售。2026 年 TGA 名单不完整，保留警示。不同来源尚未逐条完成实体消歧。
- **引用与使用。** 本包供项目内部研究，保留来源及原声明。销量源见 [Zenodo](https://zenodo.org/records/5898311) 与 [GregorUT 抓取说明](https://github.com/GregorUT/vgchartzScrape)，按原记录的 CC BY 4.0 标注，变更见上文。[GameDB](https://jasonsperske.github.io/game-db/data/v1/games.json) 声明 CC0。部分候选来源再分发条件待核，不建议将整包随游戏发布。真实名称为研究索引，游戏内命名仍以权威设计文档为准。
