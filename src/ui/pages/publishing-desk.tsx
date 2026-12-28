import {launchWindow} from '@content/publishing'
import {paths,planFor} from '@content/house'
import {score} from '@ui/state/schedule'
import {Signature} from './signature'
import {Glyph} from './atelier-art'
import {objective} from '../state/period'
import {CashWindow} from './cash-window'
import {Destination} from './business-signals'
import React from 'react'
import {useGameStore,formatDay,formatMoney as money} from '@ui/state/game-store'
import {ventures,investment,commission,launchDays,plans,goal,type Order,type Venture} from '@content/industry-network'
import {standing,scouting,phaseLabel,channelNames,channelCosts,offer,rightsFee} from '@content/publishing'
import {taskBonus} from '@content/organization'
import {MARKET_PROFILE,isMarketOpen} from '@content/market-inputs'
import regions from '@content/market_regions.json'
import {content} from '@infrastructure/loading/content-loader'
import {Jacket} from './game-jacket'
import './platform.css'
import './publishing.css'

const date=(day:number)=>formatDay(day).split(' ')[0]
const market=(id:string)=>regions.find(r=>r.id===id)?.displayNameZh??id
const genre=(id:string)=>content.genres.find(g=>g.id===id)?.displayNameZh??'其他类型'
const tabs=['发掘项目','发行计划','在售代理','工作室与系列','发行账本']
const status=(v:Venture,day:number)=>v.closed?v.mandate?.reason??'已结算':v.mandate&&!v.games.length?(day>=v.ready?'已延期':'待发售'):day<v.ready?'筹备中':'发行中'
export function PublishingDesk({go}:{go:(route:string)=>void}){
 const s=useGameStore()
 const {game:g,company:c,dayIndex:day}=s
 const landing=React.useContext(Destination)
 const [page,tab]=React.useState(landing.page??0)
 const [tier,level]=React.useState(landing.product&&landing.page===0?0:1)
 const [pick,select]=React.useState(landing.product??'')
 const [contract,choose]=React.useState(landing.id??'')
 const [notice,note]=React.useState('')
 React.useEffect(()=>note(''),[day,s.loadRevision])
 const [rate,quote]=React.useState('')
 const [origin,series]=React.useState('')
 const [region,area]=React.useState('')
 const [slot,delay]=React.useState(0)
 const [channel,route]=React.useState(-1)
 if(!g||!c)return null
 const {products,projects,companies}=g.world
 const firm=(id:string)=>companies.find(x=>x.id===id)?.name??'未知工作室'
 const all=ventures(c).filter(v=>v.kind==='publishing').reverse()
 const active=all.filter(v=>!v.closed)
 const slots=2+2*(c.organization?.stage??0)
 const pipeline=scouting(all,projects,companies)
 const games=products.filter(p=>p.status==='active'&&p.companyId!==c.id&&(!p.publisher||p.publisher.until<day&&p.publisher.owner!==c.id)).sort((a,b)=>b.launchDay-a.launchDay)
 const p=pipeline.find(x=>x.id===pick)??pipeline[0]
 const game=games.find(x=>x.id===pick)??games[0]
 const terms=p?offer(all,p,tier,day):null
 const share=rate?Number(rate):terms?.limit??0
 const mine=all.filter(v=>v.mandate?.launched!==undefined)
 const list=page===3?mine:page===4?all:[...active,...all.filter(v=>v.closed)]
 const v=list.find(x=>x.id===contract)??list[0]
 const m=v?.mandate
 const src=projects.find(x=>x.id===m?.project)
 const product=products.find(x=>x.id===v?.games[0])
 const trust=standing(all,m?.studio??'',day)
 const prior=p?mine.filter(x=>x.mandate!.studio===p.companyId&&x.mandate!.rights&&x.mandate!.genre===p.genreId):[]
 const direction=planFor(c,'publishing')
 const q=page===2?game:p
 const markets=Object.keys(MARKET_PROFILE).filter(id=>isMarketOpen(id,day))
 const costs=Math.round(investment('publishing',tier)*taskBonus(c,'publishing',day))
 const intro=c.organization?.founder==='publishing'?g.getOpeningTutorialProgress():null
 const reset=()=>{area('');delay(0);route(-1);note('');select('');quote('');series('')}
 const open=(i:number,id='')=>{reset();tab(i);choose(id)}
 const advance=(n:number)=>{
  s.setSpeed('paused')
  const previous=day
  s.advanceDays(n);reset()
  const changed=ventures(g.getPlayerCompany()).filter(x=>x.kind==='publishing'&&((x.closed??0)>previous||(x.mandate?.launched??0)>previous))
  if(changed.length){
   const last=changed.find(x=>x.id===contract)??changed.at(-1)!
   open(1,last.id)
   note(changed.map(x=>'《'+x.name+'》'+(x.closed?x.last:'已上市，分成到账 '+money(x.income))).join('　'))
  }
 }
 const order=(cmd:Omit<Order,'kind'>)=>{
  s.setSpeed('paused')
  const result=g.industryOrder({...cmd,kind:'publishing'})
  if(result.success){
   if(cmd.action==='start'||cmd.action==='invest')open(1,ventures(c).at(-1)!.id)
   else {area('');delay(0);route(-1)}
   s.refresh()
  }
  note(result.message)
 }
 const selected=page===0||page===2?q:product??src
 const name=page===0||page===2?q?.name:v?.name
 const windowPlan=m&&src&&v?launchWindow(v.start,src.plannedLaunchDay,day,m):undefined
 const dates=windowPlan?.choices??[]
 const target=dates.includes(slot)?slot:dates.find(d=>d===m?.slot)??dates[0]
 const distribution=channel<0?m?.channel??0:channel
 const local=region||v?.region
 const pending=!!(page===1&&m&&!m.launched&&!v?.closed&&(region&&region!==v?.region||slot&&slot!==m.slot||channel>=0&&channel!==m.channel))
 const rivals=products.filter(t=>t.status==='active'&&t.genreId===m?.genre&&t.launchMarketId===local&&t.launchDay>=day-28)
 const other=active.find(x=>x.id!==v?.id&&x.mandate&&!x.games.length&&x.region===local&&Math.abs(x.ready-(target??day))<14)
 const released=v&&(m?m.launched!==undefined:v.games.length>0&&v.ready<=day)
 const full=active.length>=slots
 const net=all.reduce((sum,b)=>sum+b.income-b.cost,0)
 const studio=p?standing(all,p.companyId,day):null
 const selector=list.length>0&&<select aria-label="选择合约" value={v?.id} onChange={e=>open(page,e.target.value)}>{list.map(x=><option key={x.id} value={x.id}>{status(x,day)} · {x.name}</option>)}</select>
 const stats=all.filter(x=>x.income>x.cost).length
 return <article className="platform-desk pubdesk">
 <header>{tabs.map((label,i)=><button key={label} aria-pressed={page===i} onClick={()=>open(i,contract)}>{label}</button>)}
 {intro?.ready&&!intro.completed?<button onClick={()=>s.completeOpeningTutorial()}>完成教程 · 继续经营</button>:<button onClick={()=>go('organization')}>{g.canEstablishStudio()?'可成立工作室':'企业成长 →'}</button>}</header>
 <div className="platform-grid"><aside><span className="role-stamp"><Glyph kind="publishing"/></span>
 <Signature kind="publishing" target={v?.id}/><small>{c.name}　 /　发行部　 ·　在约 {active.length} / {slots}</small>
 <div className="store-art">{selected?<Jacket id={selected.themeId??['space','street','ruins','robots','animals'][selected.name.length%5]} title={name??''}/>:['robots','space','ruins'].map((id,i)=><Jacket key={id} id={id} title={['回旋','远星','迷城'][i]!}/>)}</div>
 <h3>{name??'寻找下一款代表作'}</h3>
 <div>已回本作品<b>{stats} / {all.length}</b></div>
 <div>待发售投资<b>{active.filter(x=>x.mandate&&!x.games.length).length} 项</b></div>
 <div>累计直接净收益<b>{money(net)}</b></div>
 <p>{intro&&!intro.completed?(intro.ready?'目标达成！可继续经营。':page===1&&v&&intro.scenario==='founder'?objective(v,false):goal('publishing',intro.scenario)):'发行收入按作品各渠道流水分账，合约最长 180 天。'}</p>
 </aside>
 <section>
 {(page===0||page===2)&&<>
 <div className="platform-line"><h2>{page===0?'在研项目':'在售作品'} · {page===0?pipeline.length:games.length}</h2>
 {q&&<select aria-label="选择作品" value={q.id} onChange={e=>{reset();select(e.target.value)}}>{(page===0?pipeline:games).map(t=><option key={t.id} value={t.id}>{t.name} · {genre(t.genreId)}</option>)}</select>}</div>
 {!q?<div className="pub-empty"><h2>{page===0?'等待工作室提交新项目':'暂无可代理的游戏'}</h2>
 <p>工作室每月决定是否立项。你可以先代理已上市的游戏，也可以推进一个月寻找新机会。</p>
 <CashWindow go={go} days={31} cost={0} extra="等待期间没有预付款，"/>
 {c.openingScenario==='rescue'&&<p>新项目需另付研发预付款。现金紧张时，可以先代理一款在售作品取得分成。</p>}
 <button className="btn" onClick={()=>advance(31)}>寻找新项目 · 推进 31 天</button> <button onClick={()=>open(page===0?2:0)}>{page===0?'先看在售作品':'查看在研项目'}</button></div>:
 <><h3> {firm(q.companyId)}　·　{genre(q.genreId)}　·　{q.technicalPlan?.deviceLabel??'通用设备'}</h3>
 {direction!==undefined&&<div className="house-guide"><b>{paths.publishing[direction]![0]}</b>
 {direction===0?(companies.find(t=>t.id===q.companyId)?.persona==='indie'?'独立团队，符合定位':'这家工作室并非独立团队'):direction===1?(page===0?'签约后记得组织试玩':'需要投资在研项目'):(page!==2?'请到在售代理寻找长销作品':game&&day-game.launchDay>=30?'发售已满 30 天，适合代理':'尚未满 30 天')}</div>}
 {page===0&&p&&terms&&studio?<><p>{phaseLabel[p.phase]??'在研'}{p.isPaused?'（暂停）':''}　·　{p.plannedLaunchDay<day?'已过原档期 '+(day-p.plannedLaunchDay)+' 天':'预计完工 '+date(p.plannedLaunchDay)}　·　合作信任 {studio.trust}/5 {studio.partner?' · 长期伙伴':''}</p>
 <div className="service-plans">{['小额支持','联合投资','重点发行'].map((x,i)=>{
 const t=offer(all,p,i,day)
 return <button key={x} aria-pressed={tier===i} onClick={()=>{level(i);quote('')}}><b>{x}　{money(t.advance)}</b><br/>最高分成 {t.limit}%</button>})}</div>
 <div className="platform-line"><label>要求分成 <input type="number" min="10" max={terms.limit} value={rate||terms.limit} onChange={e=>quote(e.target.value)}/>%</label> 回本所需流水 <b>{share>0?money(Math.ceil(terms.advance*100/share)):'—'}</b>
 {prior.length>0&&<select aria-label="使用系列" value={origin} onChange={e=>series(e.target.value)}><option value="">原创</option>{prior.map(t=><option key={t.id} value={t.id}>{t.name} · 续篇</option>)}</select>}</div>
 <p>少要 3 个百分点，上市后额外增加信任。{terms.late?'已进入后期，工作室报价更高。':'开发可能延期或取消，预付款不退。'}</p>
 <CashWindow quiet go={go} days={Math.max(1,p.plannedLaunchDay-day)} cost={terms.advance} extra="如期发售时，"/>
 <button className="btn" disabled={full} onClick={()=>order({action:'invest',target:p.id,tier,price:share,origin})}>投资签约 · {money(terms.advance)}</button></>:
 page===2&&game&&<><p>上市 {day-game.launchDay} 天　·　近 7 天流水 {money(game.salesByPeriod.filter(r=>r.dayIndex>day-7).reduce((a,b)=>a+b.grossRevenueCents,0))}　·　评分 {score(game.reviewScore)}</p>
 <div className="service-plans">{plans.map((x,i)=><button key={i} aria-pressed={tier===i} onClick={()=>level(i)}>{x}宣传 · 分成 {Math.round(commission(i)*100)}%<br/>{launchDays('publishing',i)} 天准备</button>)}</div>
 <p>推广上线后代理 180 天，停售提前结束。累计分成达到 {money(costs*4)} 后，次日起比例减半至 {+(commission(tier)*50).toFixed(1)}%。发售前投资不降档。</p>
 <CashWindow quiet go={go} days={launchDays('publishing',tier)+1} cost={costs}/>
 <button className="btn" disabled={full} onClick={()=>order({action:'start',target:game.id,tier})}>签约并推广 · {money(costs)}</button></>}</>}
 {full&&<p>在约名额已满，等待合约结算或晋升企业。</p>}</>}
 {page===1&&<>{!v?<p>先投资一款在研项目或代理在售作品。</p>:<>
 <div className="platform-line">{selector}<b>投入 {money(v.cost)}　分成 {v.price}%　已收 {money(v.income)}{v.agencyThreshold? v.income<v.agencyThreshold?' · 距分成降档还差 '+money(v.agencyThreshold-v.income):' · 已达降档线':''}</b></div>
 {m&&src&&!released&&!v.closed?<><h3>{phaseLabel[src.phase]??'开发中'}　·　{m.slot<=day?(m.slot===day?'今天未赶上档期':'延期 '+(day-m.slot)+' 天')+'，完工后自动发行':'首发 '+date(m.slot)}　·　{market(v.region)}</h3>
 {day>=m.slot&&windowPlan&&<p>发行权至 {date(windowPlan.expiry)}。{dates.length?'保持原计划可尽早回款，或在下方改期一次，留出预热时间。改期不延长发行权。':'没有可用新档期，等待完工。'}{m.campaign?'预热还需 '+Math.max(0,30-day+(m.pressDay??day))+' 天达到完整效果。':''}</p>}
 <div className="platform-line">
 <label>市场 <select disabled={!!(m.demo||m.campaign||m.channel||src.technicalPlan?.consoleOwner)} value={local} onChange={e=>area(e.target.value)}>{markets.map(id=><option key={id} value={id}>{market(id)}</option>)}</select></label>
 <label>档期 <select disabled={!target} value={target??''} onChange={e=>delay(+e.target.value)}>{dates.map(d=><option key={d} value={d}>{date(d)}</option>)}</select></label>
 <label>渠道 <select value={distribution} onChange={e=>route(+e.target.value)}>{channelNames.map((x,i)=><option key={x} disabled={i<m.channel} value={i}>{x} {i>=m.channel?money(channelCosts[i]!-channelCosts[m.channel]!):''}</option>)}</select></label>
 <button className="btn" disabled={!target} onClick={()=>order({action:'schedule',id:v.id,region:local!,slot:target!,channel:distribution})}>{day>=m.slot?'确认改期':'应用计划'}</button></div>
 <p>近四周同类新作 {rivals.length} 款。{other?'与《'+other.name+'》档期接近。':''}近期强作会分走关注。试玩反响好时专业渠道更有效。试玩仅一次，试玩、预热或铺货后锁定地区。</p>
 <div className="platform-line"><button disabled={pending||!!m.demo} onClick={()=>order({action:'demo',id:v.id})}>{m.demo?m.demo===2?'试玩反响热烈':'试玩反响一般':'组织试玩 · $180'}</button>
 <button disabled={pending||m.campaign} onClick={()=>order({action:'press',id:v.id})}>{m.campaign?'预热中':'发售预热 · $420'}</button>
 {m.slot>day&&<button disabled={pending} onClick={()=>advance(m.slot-day)}>推进至档期</button>}</div></>:
 <><h2>{v.closed?v.last:released?'发行中 · 剩余 '+(v.ready+180-day)+' 天':'推广准备中'}</h2>
 {released&&<><p>{m?'上市':'代理生效'} {date(m?.launched??v.ready)}　·　{market(v.region)}　·　评分 {score(product?.reviewScore)}　·　累计成交 {v.units.toLocaleString()} 笔</p>
 <p>{m?'首周成交 '+m.opening+' 笔 · 合约流水 '+money(m.gross)+' · ':''}直接净收益 {money(v.income-v.cost)}</p>
 {!v.closed&&<button disabled={(product?.publisher?.boost??0)>=1} onClick={()=>order({action:'promote',id:v.id})}>追加宣传 · $240</button>} {m&&<button onClick={()=>open(3,v.id)}>工作室与系列 →</button>}</>}
 {!released&&!v.closed&&<button onClick={()=>advance(v.ready-day)}>推进至推广</button>}</>}
 {!m&&released&&!v.closed&&<div className="decision-note">
 {v.closed?'合约已结束。':v.income>v.cost?'本作已经盈利。': '按当前分成，还需约 '+money(Math.ceil((v.cost-v.income)*100/v.price))+' 流水回本。'}
 {!v.closed&&<> 追加宣传需额外带来约 {money(Math.ceil(24000*100/v.price))} 流水才能抵消费用。</>}
 {!full&&<button className="folio-link" onClick={()=>open(0)}>寻找下一款新作 →</button>}</div>}
 {m&&released&&<p>{channelNames[m.channel]}　·　{m.campaign?'预热 '+Math.min(30,v.ready-(m.pressDay??v.start))+' 天':'未预热'}　·　{m.demo===2?'试玩热烈':m.demo?'试玩一般':'未组织试玩'}　·　{m.origin?'系列续作　·　':''}{v.income>=v.cost?'已回本':v.closed?'未回本':'距回本还需流水 '+money(Math.ceil((v.cost-v.income)*100/v.price))}</p>}
 {m&&released&&<p className="decision-note">同档竞争 {m.rivals} 款 · 首发推广触达增幅 {m.buzz}%（不等同销量）。{v.income>=v.cost?'本作已回本，可寻找同工作室下一部作品。':m.rivals?'下次考虑避开同类集中上市的档期。':'回款尚未覆盖投入，下次可比较小额投资和代理。'} <button className="folio-link" onClick={()=>open(0)}>再选项目 →</button></p>}
 {m&&<details className="pub-news"><summary>项目历史 · {m.events.length} 条</summary>{m.events.map((t,i)=><p key={i}>{t}</p>)}</details>}</>}</>}
 {page===3&&<>{v&&m?<><div className="platform-line">{selector}<b>{firm(m.studio)}　·　信任 {trust.trust}/5</b></div>
 <h2>长期合作</h2><p>合作 {trust.prior.length} 款，已回本 {trust.wins} 款。信任提高可争取更多分成。两年协议可再提高 3 个百分点，预付款降低 20%。</p>
 <button disabled={trust.partner||!!v.closed} onClick={()=>order({action:'partnership',id:v.id})}>{trust.partner?'合作至 '+date(Math.max(...trust.prior.map(x=>x.mandate!.partnerUntil))):'签两年合作 · $650'}</button>
 <h2>系列续作权</h2><p>在发行期内购买。原团队有同类型项目时，可在发掘页选择续作，继承系列知名度。</p>
 <button disabled={m.rights||!!v.closed} onClick={()=>order({action:'rights',id:v.id})}>{m.rights?'已获续作权':'购买续作权 · '+money(rightsFee(v))}</button>
 {m.rights&&pipeline.filter(t=>t.companyId===m.studio&&t.genreId===m.genre).map(t=><button key={t.id} onClick={()=>{open(0);select(t.id);series(v.id)}}>洽谈续篇 · {t.name}</button>)}</>:<p>投资的项目发售后，可在这里与工作室签订长期协议和购买系列续作权。</p>}</>}
 {page===4&&<><h2>发行账本 · {all.length} 份合约</h2><div className="pub-table"><table><thead><tr>{['作品','业务','状态','投入','分成收入','净收益'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{all.map(t=><tr key={t.id}><td><button onClick={()=>open(1,t.id)}>{t.name}</button></td><td>{t.mandate?'投资':'代理'}</td><td>{status(t,day)}</td><td>{money(t.cost)}</td><td>{money(t.income)}</td><td>{money(t.income-t.cost)}</td></tr>)}</tbody></table></div><p>净收益包含发行直接费用，未扣除公司日常开支。点击作品可查看详情。</p></>}
 </section></div>
 <footer><span role="status">{pending?'首发方案尚未生效，请先应用计划。':page===1&&v?.closed?'合约已结束 · '+v.last:notice||(page===1&&v?s.period[v.id]??(m&&!released&&day>=m.slot?'已错过档期，等待作品完工。':v.last):active.some(x=>x.mandate&&!x.games.length&&x.ready<=day)?'有作品错过档期，请查看发行计划。':'投资新作承担开发风险，代理老作需留意销量衰退。')}</span>{[7,30,90].map(n=><button key={n} disabled={pending} onClick={()=>advance(n)}>推进 {n} 天</button>)}</footer>
 </article>
}
