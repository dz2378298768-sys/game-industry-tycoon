import React from 'react'
import {useGameStore,formatDay,formatMoney as money} from '@ui/state/game-store'
import {content} from '@infrastructure/loading/content-loader'
import {trend,activeIssue,activePlan,command,createLaunch,fee,lift,pending,respond,themes,units} from '@content/season'
import {sectorName,ventures} from '@content/industry-network'
import {targetDevice,versionSnapshot} from '@content/platform-tech'
import {canOperate,type Business} from '@content/organization'
import {tradeUnit} from '@content/audience-economy'
import './premiere.css'

const date=(n:number)=>formatDay(n).split(' ')[0]
const choices=['game','engine','hardware','platform','publishing'] as const
type Props={go:(r:string,id?:string)=>void;blocked:boolean;note:(s:string)=>void}
export function Events({go,blocked,note}:Props){
 const {game:g,company:c,dayIndex:d,refresh}=useGameStore()
 if(!g||!c)return null
 const hot=trend(c,d)??(c.season?.pulse?.day===d?c.season.pulse:undefined)
 const x=pending(c,d)??activeIssue(c,d)??c.season?.issues.find(a=>a.signed===d),past=c.season?.issues.filter(t=>t!==x)??[]
 const take=(a:'rush'|'steady'|'pass')=>{
  if(!x)return
  const error=respond(g,c,x.day,a)
  note(error||(a==='pass'?'已婉拒，没有费用。':'活动已确认，明天开始。'))
  refresh()
 }
 const title=x&&themes[x.kind][Number(x.theme)]!
 return <div className="premiere">
 {hot&&<div className="hot-genre"><strong>本土热潮 · {content.genres.find(t=>t.id===hot.genre)?.displayNameZh??hot.genre}　至 {date(hot.day+60)}</strong>
 <p>《{hot.name}》本土首周成交 {hot.sales.toLocaleString()} {hot.arcade?'局':'份'}。同类游戏本土触达增加 16%，有同类作品的机型需求和相关本土客户的引擎报价上限增加 9%。</p></div>}
 {x&&title?<><div className="event-cover"><small>{sectorName[x.kind]}　 /　{date(x.day)} 来函</small>
 <h2>{title[0]}</h2><p>{title[1]}重点推荐{title[2]}。</p></div>
 <p>{x.detail}</p>
 {x.signed===undefined?<><strong>还有 {x.day+22-d} 天可答复（含今天） · 逾期自动放弃</strong>
 <div className="event-offers">
 <button disabled={blocked} onClick={()=>take('rush')}>主推专场 · {money(fee(x.kind))}<small>30 天内，符合主题的{effect(x.kind)}增加 35%，其他同业产品减少 10%。</small></button>
 <button disabled={blocked} onClick={()=>take('steady')}>联合参展 · 免费<small>60 天内，该业务全部产品的{effect(x.kind)}增加 5.5%。</small></button></div>
 <button disabled={blocked} onClick={()=>take('pass')}>婉拒邀请</button></>:<p>{x.signed===d?'已报名，明天开始 · ':''}{x.choice==='rush'?'主推专场':'联合参展'} · 至 {date(x.end!)} · {units[x.kind]} {x.units.toLocaleString()}</p>}
 <button disabled={blocked} onClick={()=>go(x.kind==='game'?'projects':x.kind)}>前往{sectorName[x.kind]} →</button></>:<div className="event-cover"><small>产业来函</small><h2>等待下一次行业邀约</h2><p>每约四个月会有一场活动。日程会提示，无需停下经营。</p></div>}
 <h3>往期活动</h3>
 <small>显示活动期间该业务的实际数量，含原本就会发生的成交。游戏和渠道按交易计，街机一局计一次。</small>
 {past.map(t=><p className="season-log" key={t.day}>{date(t.day)} · {themes[t.kind][Number(t.theme)]![0]}　{!t.choice?'已过期':t.choice==='pass'?'已婉拒':(t.choice==='rush'?'专场':'联展')+' · 支出 '+money(t.paid)+' · '+units[t.kind]+' '+t.units.toLocaleString()}</p>)}
 </div>
}
function effect(k:Business){return k==='hardware'?'周需求':k==='engine'?'授权报价上限':'市场触达'}

export function Premiere({go,blocked,note}:Props){
 const {game:g,company:c,dayIndex:d,refresh}=useGameStore()
 const [batch,changeBatch]=React.useState(100)
 const [device,pick]=React.useState(''),[days,time]=React.useState(365),[stop,confirm]=React.useState(false)
 const [shopId,select]=React.useState('')
 if(!c||!g)return null
 const all=ventures(c),list=all.filter(v=>v.console&&!v.closed).reverse()
 const x=activePlan(c),v=list.find(t=>t.id===(x?.device??device))??list[0]
 const deviceInfo=v&&targetDevice(v.id,d,c.startingMarketId,c)
 const tech=v&&versionSnapshot(c,v.id)
 const stores=all.filter(t=>t.kind==='platform'&&!t.closed&&t.ready<=d)
 const store=stores.find(t=>t.id===shopId)??stores.find(t=>t.devices.includes(v?.id??''))??stores[0]
 const ported=!!v&&store?.devices.includes(v.id)
 const project=g.world.projects.find(t=>t.companyId===c.id&&t.phase!=='LAUNCHED'&&t.phase!=='CANCELLED')
 const running=project?.technicalPlan?.deviceId===v?.id
 const missing=choices.filter(k=>!canOperate(c,k))
 const done=(message:string)=>{note(message);refresh()}
 const visit=(k:Business,opts:object={})=>go('opportunity',JSON.stringify({k,...opts}))
 const locked=blocked||c.status!=='active'||c.archivedDay!==undefined
 const step=(label:string,text:string,action:string,click:()=>void,disabled=false)=><div className="prem-step"><b>{label}</b><span>{text}</span><button disabled={locked||disabled} onClick={click}>{action}</button></div>
 const history=c.season?.launches??[]
 return <div className="premiere">
 <div className="event-cover"><small>集团企划　/　五业联合首发</small>
 <h2>{x?x.title+' · '+(x.released!==undefined?'上市首月':date(x.due)):'让主机和首发作品一起上市'}</h2>
 <p>{x?x.released!==undefined?'按实际参与业务结算，跟踪首月销量与流水。':'剩余 '+(x.due-d)+' 天。下一款在这台主机发售的自研游戏将成为首发作品。':'从样机通过验证起可提前适配引擎和平台。发售前需先生产主机。'}</p></div>
 {!x?missing.length||c.organization?.stage!==4?<><p>需要达到集团化并开放五项业务。{missing.length?'尚缺 '+missing.map(k=>sectorName[k]).join('、'):''}</p><button onClick={()=>go('organization')}>企业管理</button></>:!v?<button onClick={()=>go('hardware')}>先研发原创主机 →</button>:<>
 <label>目标主机　<select aria-label="联合首发主机" value={v.id} onChange={e=>pick(e.target.value)}>{list.map(t=><option key={t.id} value={t.id}>{t.name} · {t.console?.released!==undefined?'已上市':t.ready>d?'研发中':'样机就绪'}</option>)}</select></label>
 <p>目标档期　{[180,365,730].map(n=><button key={n} aria-pressed={n===days} onClick={()=>time(n)}>{n} 天</button>)}</p>
 <p>引擎、平台和发行分别贡献首月触达，五业齐备额外增加 8%。不自动代付，错过档期仍可继续开发。</p>
 <button className="prem-main" disabled={locked} onClick={()=>done(createLaunch(g,c,v.id,days)||'计划已建立，没有预扣费用。')}>建立联合首发计划 · {date(d+days)}</button></>:null}
 {x&&v&&x.released===undefined&&<>
 {deviceInfo&&v.console?.released===undefined&&<label>首批产量　<select aria-label="联合首发产量" value={batch} onChange={e=>changeBatch(+e.target.value)}>{[10,50,100,200].map(n=><option key={n} value={n}>{n} 台</option>)}</select>　每周结算售出后才有装机用户</label>}
 {step('硬件',v.console!.released!==undefined?'已上市 · 库存 '+v.stock+' 台':deviceInfo?'样机就绪，游戏上市前再投产':'验证至 '+date(v.ready),deviceInfo&&v.console!.released===undefined?'生产 '+batch+' 台 · '+money(v.console!.cost*batch):'管理主机',()=>deviceInfo&&v.console!.released===undefined?done(g.industryOrder({kind:'hardware',action:'produce',id:v.id,batch}).message):visit('hardware',{id:v.id}))}
 {step('引擎',tech?.label??(c.engineLab?.build?'研发中，完成后需发布':'尚未适配本机，建议先做'),tech?'查看版本':'适配引擎',()=>visit('engine',{device:v.id}),!deviceInfo)}
 {stores.length>1&&<label>选择平台 <select value={store?.id} onChange={e=>select(e.target.value)}>{stores.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label>}
 {step('平台',store?store.name+(ported?' · 已兼容':' · 尚未兼容'):'需先搭建平台',store&&!ported?'接入 · $550':'查看平台',()=>store&&!ported?done(g.industryOrder({kind:'platform',action:'port',id:store.id,target:v.id}).message):visit('platform',{id:store?.id,device:v.id}),!deviceInfo)}
 {step('发行',x.promo===undefined?'内部预热满 30 天效果最佳，发售时保留自发行':'已预热 '+(d-x.promo)+' 天',x.promo===undefined?'预热 · $600':'已投入',()=>done(command(g,c,'promo')||'发行部已开始预热。'),x.promo!==undefined)}
 {step('游戏',project?project.name+(running?' · 同机型':' · 结束后才能立项'):'带入本机、自研引擎和自营平台',project?'继续开发':'筹备首发游戏',()=>project?go('projectDetail',project.id):deviceInfo&&go('newProject',['',deviceInfo.bucket,'home_players','','',v.id,tech?.id,store?.id].join('|')),!project&&(!deviceInfo||!tech||!ported))}
 {project&&running&&<small>本作实际配置 · {project.technicalPlan?.engine.origin==='own'?'自研引擎':'未使用自研引擎'} / {project.technicalPlan?.store?'自营平台':'未接入自营平台'}。立项后不会自动替换。</small>}
 <p><button disabled={locked||x.delay} onClick={()=>done(command(g,c,'delay')||'已改期，不能再次顺延。')}>顺延 60 天</button>
 <button disabled={locked} onClick={()=>stop?done(command(g,c,'cancel')||'计划撤回，已发生的费用不退。'):confirm(true)}>{stop?'确认撤回，投入不退':'撤回计划'}</button></p>
 </>}
 {history.filter(t=>t.product||t.closed!==undefined).map(t=>{
 const game=g.world.products.find(p=>p.id===t.product)
 return <div key={t.start} className="season-log"><strong>{t.title} · {t.reason??'首月跟踪'}　{date(t.released??t.closed!)}</strong>
 {game&&<><p>《{game.name}》 · {t.roles.map(k=>sectorName[k]).join(' / ')}</p>
 <p>首月触达 +{Math.round((lift(t)-1)*100)}% · {t.sales.toLocaleString()} {tradeUnit(game.supportedPlatformIds[0]??'')} · 流水 {money(t.gross)}</p></>}
 {game&&t.sales===0&&<p>尚未有成交。主机投产后需等每周销售结算，首批玩家才能购买游戏。可检查装机量、售价和目标受众。</p>}
 <small>额外预热投入 {money(t.cost)}，不含研发、生产和平台接入。</small></div>})}
 </div>
}