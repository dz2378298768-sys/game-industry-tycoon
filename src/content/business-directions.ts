export const futureBusinessDirections=[
 {id:'publishing',name:'游戏发行商',english:'Game publisher',description:'投资在研项目，安排发售与宣传，代理在售游戏',englishDescription:'License games and operate distribution channels',conditions:['具备发行渠道与市场运营能力','能够完成对外签约、发行及收入结算'],englishConditions:['Distribution channels and market operations','External publishing contracts and revenue settlement']},
 {id:'platform',name:'游戏平台运营商',english:'Platform operator',description:'签下游戏、经营社区和会员，靠订单与订阅获利',englishDescription:'Operate a platform and attract games and users',conditions:['具备平台开发、运营与技术维护能力','能够建立开发者、作品和用户的持续经营体系'],englishConditions:['Platform engineering, operations and maintenance','A sustainable ecosystem of developers, games and users']},
 {id:'hardware',name:'游戏硬件开发商',english:'Hardware developer',description:'设计原创主机，吸引开发商，或制造兼容机',englishDescription:'Develop and sell gaming devices',conditions:['具备硬件研发和技术验证能力','能够承担生产、销售渠道及持续支持的投入'],englishConditions:['Hardware development and technical validation','Production, distribution and ongoing support capacity']},
] as const

export type BusinessDirection='game'|'engine'|typeof futureBusinessDirections[number]['id']
export const futureDirection=(id:BusinessDirection)=>futureBusinessDirections.find(d=>d.id===id)
