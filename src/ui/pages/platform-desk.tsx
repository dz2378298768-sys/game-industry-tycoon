import {Signature} from './signature'
import {Glyph} from './atelier-art'
import {objective} from '../state/period'
import {CashWindow} from './cash-window'
import {paths,workOf} from '@content/house'
import {Destination} from './business-signals'
import React from 'react'
import {useGameStore,formatDay,formatMoney as money} from '@ui/state/game-store'
import {ventures,deviceOf,investment,launchDays,plans,type Order,goal} from '@content/industry-network'
import {deviceTargets} from '@content/platform-tech'
import {capacity,communityCost,enrollment,online,openCommunity,serviceCost,totals,upkeep,uptime} from '@content/platform-ecosystem'
import {taskBonus} from '@content/organization'
import regions from '@content/market_regions.json'
import {Jacket} from './game-jacket'
import './platform.css'

const num=(n:number)=>n.toLocaleString('zh-CN')
const market=(id:string)=>regions.find(r=>r.id===id)?.displayNameZh??id
const label=['招商与独占','用户与会员','社区与服务','活动与促销','经营月报']
function Trend({values}:{values:number[]}){
 const top=Math.max(1,...values)
 const points=values.map((x,i)=>[6+246*i/Math.max(1,values.length-1),63-55*x/top].join(',')).join(' ')
 return <svg viewBox="0 0 258 74" aria-label="最近十二期活跃用户走势">
 {[10,28,46,64].map(y=><path key={y} d={'M5 '+y+'H253'} stroke="#ffffff33"/>)}
 <polygon points={'6,64 '+points+' 252,64'} fill="#55b4a233"/><polyline fill="none" points={points} stroke="#82d4bd" strokeWidth="3"/>
 <circle cx="252" cy={63-55*values.at(-1)!/top} r="4" fill="#fadc96"/>
 </svg>
}
export function PlatformDesk({go}:{go:(r:string)=>void}){
 const s=useGameStore()
 const {game:g,company:c,dayIndex:day}=s
 const landing=React.useContext(Destination)
 const [page,tab]=React.useState(0)
 const [chosen,select]=React.useState(landing.id??'')
 const [building,build]=React.useState(false)
 const [name,title]=React.useState('')
 const [device,target]=React.useState(landing.device??'')
 const [tier,level]=React.useState(0)
 const [pick,choose]=React.useState(landing.product??'')
 const [cut,rate]=React.useState('')
 const [fee,plan]=React.useState('')
 const [notice,note]=React.useState('')
 React.useEffect(()=>note(''),[day,s.loadRevision])
 const [shelf,show]=React.useState(landing.page===1)
 if(!g||!c?.organization)return null
 const rows=ventures(c).filter(r=>r.kind==='platform').reverse()
 const active=rows.filter(r=>!r.closed)
 const v=rows.find(r=>r.id===chosen)??active[0]??rows[0]
 const direction=workOf(c,'platform',v?.id)?.choice
 const e=v?.community??(v?openCommunity(v,day):undefined)
 const designing=!v||building
 const ready=v&&day>=v.ready
 const web=online(day)
 const list=g.world.products.filter(p=>p.status==='active').sort((a,b)=>b.launchDay-a.launchDay)
 const candidates=list.filter(p=>p.companyId!==c.id&&(!p.storefront||p.storefront.until<day))
 const devices=deviceTargets(day,c.startingMarketId,c)
 const count=(id:string)=>candidates.filter(p=>deviceOf(p)===id).length
 const available=devices.filter(d=>designing||!v?.devices.includes(d.id)).sort((a,b)=>count(b.id)-count(a.id))
 const dev=available.find(d=>d.id===device)??available[0]
 const productName=name.trim()||c.name+' '+(rows.length+1)
 const inventory=v?list.filter(p=>p.technicalPlan?.store===v.id||p.storefront?.venture===v.id&&p.storefront.until>=day):[]
 const offers=v?candidates.filter(p=>v.devices.includes(deviceOf(p))).sort((a,b)=>Number(e!.applications.includes(b.id))-Number(e!.applications.includes(a.id))):[]
 const selection=shelf?inventory:offers
 const p=selection.find(t=>t.id===pick)??selection[0]
 const deal=v&&p?enrollment(v,p,day):null
 const inbound=p&&e?.applications.includes(p.id)
 const firm=g.world.companies.find(x=>x.id===p?.companyId)
 const orders=p?.salesByPeriod.filter(r=>r.channel?.id===v?.id&&r.channel)??[]
 const users=e&&totals(e)
 const ending=inventory.filter(t=>t.storefront?.venture===v?.id&&t.storefront&&t.storefront.until-day<=30).sort((a,b)=>a.storefront!.until-b.storefront!.until)
 const exposed=new Set(ending.map(t=>t.launchMarketId??v!.region).filter(id=>inventory.filter(t=>(t.launchMarketId??v!.region)===id).every(t=>ending.includes(t))))
 const emptyShelf=!designing&&ready&&!v.closed&&!inventory.length
 const atRisk=e?[...exposed].reduce((n,id)=>n+(e.regions[id]?.active??0),0):0
 const exposedPaid=e?[...exposed].reduce((s,id)=>s+(e.regions[id]?.paid??0),0):0
 const tutorial=c.organization.founder==='platform'?g.getOpeningTutorialProgress():null
 const reset=()=>{note('');target('');choose('');rate('');plan('');show(false);tab(0)}
 const action=(o:Omit<Order,'kind'>)=>{
  s.setSpeed('paused')
  const r=g.industryOrder({kind:'platform',...(v&&o.action!=='start'?{id:v.id}:{}),...o})
  if(r.success){
   if(o.action==='start'){build(false);select('');title('');reset()}
   if(o.action==='port')target('')
   if(o.action==='price')rate('')
   if(o.action==='invite'||o.action==='exclusive')choose('')
   s.refresh()
  }
  note(r.message)
 }
 const advance=(n:number)=>{s.setSpeed('paused');s.advanceDays(n);note('')}
 const slots=2+c.organization.stage*2
 const block=active.some(r=>r.ready>day)||active.length>=slots
 const first=devices.find(d=>v?.devices.includes(d.id))
 const activity=e?.current
 const message=emptyShelf&&!notice?(offers.length?'在售作品已清空，请补签游戏以留住玩家。':'当前没有兼容作品可签，请扩展设备或等待新作。'):notice||(designing?'选择有游戏可签的设备，接入更多设备后可共享同一批用户。':!ready?'开业后可以签约作品和经营社区。':v.closed?'已结束经营，历史账目保留。':uptime(e!)<.85?'服务过载，用户正在流失。请到「社区与服务」扩容。':!inventory.length?'平台缺少在售作品，请签下新游戏。':s.period[v.id]??v.last)
 const preview=(offer:typeof p)=>offer?.themeId??(['space','street','ruins','robots','animals'][(offer?.name.length??0)%5]!)
 return <article className="platform-desk" data-testid="platform-desk">
 <header>
 {rows.length>0&&<select aria-label="经营平台" value={building?'':v?.id} onChange={a=>{select(a.target.value);build(false);reset()}}>{building&&<option value="">选择已有平台</option>}{rows.map(r=><option key={r.id} value={r.id}>{r.name}{r.closed?' · 已停业':''}</option>)}</select>}
 {designing?<h2>筹办{web?'数字游戏平台':'玩家俱乐部'}</h2>:ready&&label.map((t,i)=><button key={t} aria-pressed={page===i} onClick={()=>{tab(i);note('')}}>{t}</button>)}
 {!designing&&<button disabled={block} onClick={()=>{reset();build(true)}}>新平台 ＋</button>}
 {emptyShelf?<button onClick={()=>{tab(0);show(false);choose('');note('')}}>缺少在售作品 · {offers.length?'补签游戏':'扩展兼容'} →</button>:null}
 {tutorial?.ready&&!tutorial.completed?<button onClick={()=>s.completeOpeningTutorial()}>完成教程 · 继续经营</button>:emptyShelf?null:<button onClick={()=>go('organization')}>{g.canEstablishStudio()?'可成立工作室':'企业成长 →'}</button>}
 </header>
 <div className="platform-grid">
 <aside><span className="role-stamp"><Glyph kind="platform"/></span>
 <small>{market(v&&!designing?v.region:c.startingMarketId??'north_america')}　/　{web?'网络商店':'玩家俱乐部'}　·　{active.length} / {slots}</small>
 {designing||!ready?<><h2>{designing?productName:v.name}</h2>
 <div className="store-art">{(designing?candidates.filter(t=>deviceOf(t)===dev?.id):offers).slice(0,3).map(t=><Jacket key={t.id} id={preview(t)} title={t.name}/>)}{!(designing?dev&&count(dev.id):offers.length)&&<Jacket id="space" title="等待签约"/>}</div>
 <p>{tutorial&&!tutorial.completed?goal('platform',tutorial.scenario):'经营长期用户关系。签约好作品、吸引会员并控制服务成本。'}</p>
 <p>{web?'通过下载服务和好友社区拓展市场。':'先以实体分销、会员通讯和玩家活动积累用户，之后转入网络经营。'}</p>
 </>:e&&users&&<>
 <Signature kind="platform" target={v.id}/><small>当前活跃用户</small><h1>{num(users.active)}</h1>
 <Trend values={[...e.history.slice(0,11).reverse().map(t=>t.active),users.active].length>1?[...e.history.slice(0,11).reverse().map(t=>t.active),users.active]:[0,users.active]}/>
 <div>累计注册 <b>{num(users.accounts)}</b></div>
 <div>付费会员 <b>{num(users.paid)}</b></div>
 <div>在售游戏 <b>{inventory.length} 款</b></div>
 <div>本站成交 <b>{num(v.units)} 笔</b></div>
 <div>平台直接净收益 <b>{money(v.income-v.cost)}</b></div>
 {ending.length>0&&<p><button onClick={()=>{tab(0);show(true);choose(ending[0]!.id)}}>30 天内到期 {ending.length} 款 →</button>　在售 {inventory.length} 款 · 断档风险涉及 {atRisk} 名活跃用户，含 {exposedPaid} 名会员</p>}
 <p>{tutorial&&!tutorial.completed?(tutorial.scenario==='founder'||tutorial.ready?objective(v,tutorial.ready):goal('platform',tutorial.scenario)):'盈利结算期 '+e.profitable+' · 每 30 天结算'}</p>
 </>}
 </aside>
 {designing?<section><h2>选择首批设备</h2><p>平台不生产硬件。选择接入标准后，可邀请该设备上的开发商上架游戏。</p>
 <div className="platform-line"><label>平台名称 <input aria-label="平台名称" value={name} placeholder={productName} onChange={a=>title(a.target.value)} maxLength={28}/></label>
 <select aria-label="首个兼容设备" value={dev?.id} onChange={a=>target(a.target.value)}>{available.map(d=><option key={d.id} value={d.id}>{d.label} · 可签 {count(d.id)} 款</option>)}</select></div>
 <h3>选择开业规模</h3>
 <div className="service-plans">{plans.map((t,i)=><button key={t} aria-pressed={tier===i} onClick={()=>level(i)}><b>{t} · {money(Math.round(investment('platform',i)*taskBonus(c,'platform',day)))}</b><br/>{num(1200*2**i)} 人容量<br/>新签抽成 {12+i*3}% · {launchDays('platform',i)} 天</button>)}</div>
 <p>大平台初始曝光更高，能接待更多用户。每期基础维护费 {money(2500+1500*2**tier)}，按 30 天结算。</p>
 <CashWindow go={go} days={launchDays('platform',tier)+1} cost={Math.round(investment('platform',tier)*taskBonus(c,'platform',day))+10000} extra="含首次主动邀请，" />
 <button className="btn" disabled={!dev||block} onClick={()=>action({action:'start',target:dev!.id,name:productName,tier,price:12+tier*3})}>开始搭建 · {money(Math.round(investment('platform',tier)*taskBonus(c,'platform',day)))}</button>
 </section>:!ready?<section><h2>筹备开业</h2><p>{first?.label}　·　{plans[v.tier]}服务　·　{formatDay(v.ready)} 开业</p><progress max={v.ready-v.start} value={day-v.start}/><button className="btn" onClick={()=>advance(v.ready-day)}>推进至上线 · {v.ready-day} 天</button></section>:e&&activity&&users&&<section>
 {page===0&&<>
 <div className="platform-line"><button aria-pressed={!shelf} onClick={()=>{show(false);choose('')}}>可签作品 {offers.length}</button><button aria-pressed={shelf} onClick={()=>{show(true);choose('')}}>在售 {inventory.length}</button>
 <select aria-label="平台作品" value={p?.id??''} onChange={a=>choose(a.target.value)}>{selection.map(t=><option key={t.id} value={t.id}>{!shelf&&e.applications.includes(t.id)?'申请入驻 · ':''}{t.name}</option>)}</select></div>
 {inventory.length>0&&!shelf&&<button className="folio-link" onClick={()=>{show(true);choose(inventory.at(-1)!.id)}}>查看《{inventory.at(-1)!.name}》实际成交 →</button>}
 {p&&deal?<div className="platform-book"><Jacket id={preview(p)} title={p.name}/><div><h3>{p.name}</h3>
 {direction!==undefined&&<div className="house-guide"><b>{paths.platform[direction]![0]}</b>{direction===0?((p.storefront?.exclusiveUntil??-1)>=day?'独占期内':'只有独占期内计入'):direction===1?((p.reviewScore??0)>=70?'评分达标':'未达到 7 分'):day-p.launchDay>=90?'已满 90 天':'还需 '+(90-day+p.launchDay)+' 天'}</div>}
 <p>{firm?.name}　·　{market(p.launchMarketId??v.region)}　·　{devices.find(d=>d.id===deviceOf(p))?.label??p.technicalPlan?.deviceLabel}</p>
 {shelf?<><p>本站成交 {num(orders.reduce((n,r)=>n+r.channel!.units,0))} / 全渠道 {num(p.salesByPeriod.reduce((n,r)=>n+r.grossUnits,0))}　·　累计佣金 {money(orders.reduce((n,r)=>n+r.channel!.fee,0))}</p>
 <p>{p.storefront?(p.storefront.exclusiveUntil&&p.storefront.exclusiveUntil>=day?'独占剩余 '+(p.storefront.exclusiveUntil-day)+' 天 · ':'')+'抽成 '+Math.round(100*p.storefront.rate)+'% · 还剩 '+(p.storefront.until-day)+' 天':'自家作品 · 免内部佣金'}</p></>:<>
 <p>近 14 天全渠道流水 {money(deal.turnover)} · 可接受抽成 ≤ {deal.limit}%</p>
 {v.price>deal.limit?<p role="alert">当前抽成过高。<button onClick={()=>action({action:'price',price:deal.limit})}>调至 {deal.limit}% 再签</button></p>:<small>按 {v.price}% 抽成，本站需成交 {money(Math.ceil((inbound?0:10000)*100/v.price))} 才能抵消普通邀请费。</small>}
 <CashWindow quiet go={go} days={30} cost={deal.bid} extra="按独占方案，"/>
 <button className="btn" disabled={!!v.closed||v.price>deal.limit} onClick={()=>action({action:'invite',target:p.id})}>{inbound?'接受入驻申请 · 免费':'邀请入驻 · $100'}</button> <button disabled={!!v.closed||v.price>deal.limit} onClick={()=>action({action:'exclusive',target:p.id,price:deal.bid})}>签独占 · 保底 {money(deal.bid)}</button>
 </>}</div></div>:<p>{shelf?'还没有在售作品。':'暂无兼容游戏可签。请接入更多设备，或等待新作上市。'}</p>}
 {!shelf&&<small>合作 180 天。独占前 90 天仅本站销售，保底一次付清，提前停售不退。普通合作只对本站订单抽成。</small>}
 <div className="platform-line"><label>新签抽成 % <input type="number" min="5" max="25" aria-label="新签抽成" value={cut} placeholder={String(v.price)} onChange={a=>rate(a.target.value)}/></label><button disabled={!!v.closed} onClick={()=>action({action:'price',price:Number(cut||v.price)})}>应用费率</button><span>当前 {v.price}% · 旧约不变</span></div>
 <div className="platform-line"><b>已接入 {v.devices.length} 种</b>{dev&&<><select aria-label="扩展设备" value={dev.id} onChange={a=>target(a.target.value)}>{available.map(d=><option key={d.id} value={d.id}>{d.label} · 可签 {count(d.id)} 款</option>)}</select><button disabled={!!v.closed} onClick={()=>action({action:'port',target:dev.id})}>扩展兼容 · $550</button></>}</div>
 </>}
 {page===1&&<><h2>用户与会员</h2>
 <div className="platform-line"><button onClick={()=>tab(2)}>付费会员 {num(users.paid)} · 查看服务</button>
 <button onClick={()=>tab(0)}>普通活跃 {num(users.active-users.paid)} · 补充游戏</button>
 <button onClick={()=>tab(3)}>沉默 {num(users.accounts-users.active)} · 查看活动</button></div>
 <p>本期活跃净变化 {activity.joined+activity.returned-activity.lost}。{!inventory.length?'先招募作品，空货架会加快流失。':atRisk?'合约到期后，涉及 '+num(atRisk)+' 名活跃用户的地区可能没有游戏。优先续约。':activity.lost>activity.returned?'流失多于回访，检查服务容量和游戏类型。':'游戏类型越丰富，用户越容易留下。'}</p><p>本期新增 {activity.joined}　·　回访 {activity.returned}　·　转为沉默 {activity.lost}</p>
 <div className="platform-scroll"><table><thead><tr><th>地区</th><th>注册</th><th>活跃</th><th>沉默</th><th>会员</th></tr></thead><tbody>{Object.entries(e.regions).map(([id,r])=><tr key={id}><td>{market(id)}</td><td>{num(r.accounts)}</td><td>{num(r.active)}</td><td>{num(r.accounts-r.active)}</td><td>{num(r.paid)}</td></tr>)}</tbody></table></div>
 <div className="platform-line"><label>每 30 天收取 <select aria-label="会员价格" value={fee||String(e.monthly)} onChange={a=>plan(a.target.value)}>{[0,199,499,999].map(n=><option key={n} value={n}>{n?'$'+(n/100).toFixed(2):'暂停订阅'}</option>)}</select></label><button className="btn" disabled={!!v.closed||Number(fee||e.monthly)===e.monthly} onClick={()=>action({action:'membership',price:Number(fee)})}>调整会员计划</button></div>
 <p>当前在售 {inventory.length} 款、{new Set(inventory.map(p=>p.genreId)).size} 类。当地阵容丰富、评价好，更容易留住会员。每位会员每期服务成本 $0.75，无本地作品时不续费。下一次扣费在 {formatDay(e.start+29+30*Math.ceil((day-e.start-28)/30))}。</p></>}
 {page===2&&<><h2>{web?'服务器与下载服务':'服务网点与配送能力'}</h2>
 <p>服务容量 {num(capacity(e))} 人 · 可正常服务 {Math.floor(uptime(e)*100)}% · 按当前会员估算每期维护 {money(upkeep(e))}</p>
 <progress value={Math.min(users.active,capacity(e))} max={capacity(e)}/>
 <div className="platform-line"><button disabled={!!v.closed||e.servers>=7} onClick={()=>action({action:'capacity'})}>容量翻倍 · {money(serviceCost(e))}</button><span>过载会减少订单并导致用户流失。</span></div>
 <div className="platform-line"><button disabled={!!v.closed||e.forum>=3} onClick={()=>action({action:'community'})}>{e.forum>=3?'社区已满级':'升级社区 · '+money(communityCost(e))}</button> {web?'讨论区':'玩家通讯'} {e.forum} 级 · 降低流失，提升开发商入驻意愿</div>
 <div className="platform-line"><button disabled={!!v.closed||!e.forum||e.friends} onClick={()=>action({action:'friends'})}>{e.friends?'好友邀请已开放':'开放好友邀请 · $450'}</button>社区 1 级后，老玩家可带来新用户</div>
 <div className="platform-line"><button disabled={!!v.closed||e.badges} onClick={()=>action({action:'badges'})}>{e.badges?'成就已开放':'开放成就收藏 · $380'}</button>{web?'成就徽章':'集章活动'}提高回访率和游戏曝光</div></>}
 {page===3&&<><h2>招募与促销</h2>
 <h3>{web?'新用户招募季':'本地玩家招募'}</h3><p>持续 30 天。吸引起始市场新用户注册，缺少好作品时新增用户容易流失。</p>
 <button disabled={!!v.closed||day<=e.recruitedUntil} onClick={()=>action({action:'outreach'})}>{day<=e.recruitedUntil?'招募中 · 剩余 '+(e.recruitedUntil-day)+' 天':'开始招募 · $250'}</button>
 <h3>全站游戏节</h3><p>持续 14 天，本站订单最高补贴 20%。共 $750，含宣传费 $150，补贴用完后恢复原价，未用部分退回。开发商按原价分账。</p>
 <button className="btn" disabled={!!v.closed||day<=e.campaignUntil||!inventory.length} onClick={()=>action({action:'festival'})}>{day<=e.campaignUntil?'剩余补贴 '+money(e.campaignBudget):'举办游戏节 · $750'}</button>　累计补贴 {money(e.rebates)}</>}
 {page===4&&<><h2>经营月报</h2>
 {e.history[0]&&<div className="decision-note">上期新增 {e.history[0].joined} · 回流 {e.history[0].returned} · 流失 {e.history[0].lost}　{uptime(e)<1?'服务已过载，扩容可以减少流失。':ending.length?'先补齐即将到期的游戏。':!inventory.length?'目录已空，先签下新作。':'可用游戏节检验用户购买意愿。'} <button className="folio-link" onClick={()=>{tab(uptime(e)<1?2:ending.length||!inventory.length?0:3);show(false)}}>前往处理 →</button></div>}<p>累计佣金 {money(e.fees)}　·　订阅 {money(e.subscriptions)}　·　总投入 {money(v.cost)}　·　盈利结算期 {e.profitable}</p>
 <div className="platform-scroll"><table><thead><tr><th>结算日</th><th>活跃</th><th>付费</th><th>成交</th><th>佣金</th><th>订阅</th><th>支出</th></tr></thead><tbody>{e.history.map(h=><tr key={h.day}><td>{formatDay(h.day).split(' ')[0]}</td><td>{num(h.active)}</td><td>{h.paid}</td><td>{num(h.orders)}</td><td>{money(h.fees)}</td><td>{money(h.subscriptions)}</td><td>{money(h.expenses)}</td></tr>)}</tbody></table>
 {!e.history.length&&<p>开业满 30 天后生成首份报告。</p>}
 {e.notifications.map((n,i)=><div key={i}>{n}</div>)}</div>
 <button disabled={!!v.closed} onClick={()=>{if(window.confirm('确认关闭平台？历史账目保留，不能恢复经营。'))action({action:'close'})}}>结束经营</button></>}
 </section>}
 </div>
 <footer><span role="status">{message}</span>{!designing&&ready&&!v.closed&&[7,30,90].map(n=><button key={n} onClick={()=>advance(n)}>推进 {n} 天</button>)}</footer>
 </article>
}
