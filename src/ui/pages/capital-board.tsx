import {deviceTargets,versionSnapshot} from '@content/platform-tech'
import {deviceOf,supply} from '@content/industry-network'
import React from 'react'
import {formatDay,formatMoney as money,useGameStore} from '@ui/state/game-store'
import {sectorName,ventures,unitCost} from '@content/industry-network'
import {linked} from '@content/circuit'
import {facility,capacity,buildCenter,buildCost,serviceCost,invest,audit,flows,terms,room,titles,type Policy,type Capital} from '@content/capital'
import type {Business} from '@content/organization'
import './capital.css'

const date=(d:number)=>formatDay(d).split(' ')[0]
const detail={game:'至少两项进阶玩法',engine:'非独立客户',hardware:'售价超过成本的 1.6 倍',platform:'发售不足 30 天的游戏',publishing:'发售不足 30 天的游戏'}
const target={game:'游戏触达',hardware:'主机需求',engine:'客户报价上限',platform:'平台作品触达',publishing:'代理作品触达'}
const title=(x:Capital)=>sectorName[x.kind]+(x.peer?' × '+sectorName[x.peer]:'')+' · '+titles[x.mode]
const diff=(v:number)=>(v>0?'+':'')+money(v)
export function CapitalBoard({initial,go}:{initial:Business;go:(r:string,id?:string)=>void}){
 const {game:g,company:c,dayIndex:d,refresh}=useGameStore()
 const [building,expand]=React.useState(false),[approved,ask]=React.useState<Business>()
 const [k,choose]=React.useState(initial),[plan,set]=React.useState<Policy>('scale')
 const [other,pair]=React.useState<Business>(),[stop,confirm]=React.useState(false),[msg,note]=React.useState('')
 if(!g||!c?.organization)return null
 const rows=c.capital??[],x=rows[0],running=x&&!x.reason
 const businesses=c.organization.businesses,partners=businesses.filter(t=>t!==k)
 const peer=plan==='chain'?(other&&partners.includes(other)?other:partners[0]):undefined
 const sum=flows(g,c,d-359,d),available=room(g,c)
 const base=sum[k]+(peer?sum[peer]:0),fee=terms(base,plan),locked=c.status!=='active'||c.archivedDay!==undefined
 const modes:Policy[]=c.organization.stage===4&&partners.length?['scale','focus','chain']:['scale','focus']
 const shared=peer?g.world.products.filter(p=>p.status==='active'&&[k,peer].every(b=>linked(c,p,b,d)||b==='engine'&&p.companyId===c.id&&p.technicalPlan?.engine.origin==='own')):[]
 const conflict=plan==='chain'&&[k,peer].includes('game')&&[k,peer].includes('publishing')
 function opportunity(a:Business,b:Business){
  if(!g||!c)return null
  const pair=[a,b],has=(key:Business)=>pair.includes(key)
  const jump=(k:Business,opts:object={})=>go('opportunity',JSON.stringify({k,...opts}))
  if(has('game')&&has('publishing'))return <p>发行部只签外部作品，无法代理自家游戏。请改选游戏平台或其他业务。</p>
  if(c.organization?.businesses.includes('game')&&!has('publishing')){
   const busy=g.world.projects.find(p=>p.companyId===c.id&&!['CANCELLED','LAUNCHED'].includes(p.phase))
   const targets=deviceTargets(d,c.startingMarketId,c)
   for(const t of targets){
    const own=versionSnapshot(c,t.id),shop=supply(c,'platform',t.id,d)[0]
    if(has('engine')&&!own||has('platform')&&!shop||has('hardware')&&t.maker!==c.id)continue
    if(busy)return <button onClick={()=>go('projectDetail',busy.id)}>先完成《{busy.name}》</button>
    const args=['',t.bucket,'','','',t.id,has('engine')?own?.id:'',has('platform')?shop?.id:'']
    return <button className="joint-start" onClick={()=>go('newProject',args.join('|'))}>筹备联合作品 · {[t.label,has('engine')&&own?.label,has('platform')&&shop?.name].filter(Boolean).join(' / ')}</button>
   }
  }
  const games=g.world.products.filter(p=>p.status==='active'&&p.companyId!==c.id).sort((x,y)=>y.launchDay-x.launchDay)
  for(const p of games){
   if(has('publishing')&&linked(c,p,a==='publishing'?b:a,d)&&(!p.publisher||p.publisher.until<d&&p.publisher.owner!==c.id))
    return <button className="joint-start" onClick={()=>jump('publishing',{page:2,product:p.id})}>洽谈代理《{p.name}》</button>
   if(has('platform')&&linked(c,p,a==='platform'?b:a,d)&&(!p.storefront||p.storefront.until<d)){
    const shop=supply(c,'platform',deviceOf(p),d)[0]
    if(shop)return <button className="joint-start" onClick={()=>jump('platform',{id:shop.id,product:p.id})}>邀请《{p.name}》入驻 {shop.name}</button>
   }
  }
  const next=has('platform')?'platform':has('publishing')?'publishing':has('engine')?'engine':'hardware'
  return <button onClick={()=>jump(next)}>{next==='platform'?'检查平台兼容设备':next==='publishing'?'暂无可代理的关联游戏，查看项目':next==='engine'?'适配目标设备的引擎':'检查原创主机是否上市'} →</button>
 }
 const line=c.centers?.lines.find(y=>y.kind===k)
 const level=line?.level??0,cost=buildCost(k,level),volume=line?.volume??0
 const saving=serviceCost(k,level,volume)-serviceCost(k,level+1,volume)
 const until=(c.centers?.since??d)+30*(1+Math.floor((d-(c.centers?.since??d))/30))
 const ledger=g.finance.getTransactionsByCompany(c.id,{fromDay:d-359,toDay:d})
 const categories={收入:0,人员与租金:0,投资与扩建:0,业务外包:0,其他支出:0,借还款:0}
 let net=0
 for(const t of ledger){
  const v=t.amountCents
  net+=v
  if(t.category==='loan_repayment'||t.category==='loan_proceeds')categories.借还款+=v
  else if(v>0)categories.收入+=v
  else if(t.idempotencyKey.startsWith('service:'))categories.业务外包+=v
  else if(/^(capital|facility):/.test(t.idempotencyKey))categories.投资与扩建+=v
  else if(['severance','salary','office_rent'].includes(t.category))categories.人员与租金+=v
  else categories.其他支出+=v
 }
 const products=g.world.products.filter(p=>p.status==='active'&&linked(c,p,k,d))
 const hardware=ventures(c).filter(v=>v.kind==='hardware'&&v.closed===undefined&&v.ready<=d)
 const customers=k==='engine'?g.engineProspects():[]
 const count=k==='hardware'?hardware.length:k==='engine'?customers.length:products.length
 const premium=k==='hardware'?hardware.filter(v=>v.price>1.6*(v.console?.cost??unitCost(v.tier))).length:
 k==='engine'?customers.filter(t=>g.world.companies.some(a=>a.id===t.id&&a.persona!=='indie')).length:
 products.filter(p=>k==='game'?(p.designOptionIds?.filter(id=>id.endsWith('-advanced')).length??0)>=2:d-p.launchDay<30).length
 const results=(t:Capital)=>{
  const change=t.amount-Math.round(t.base*(t.through-t.start)/360)
  return <div className="capital-result" key={t.start}>
  <b>{title(t)}</b>　{t.reason??'进行中'} · {date(t.start)} 至 {date(t.through)}
  <small>业务回款 {money(t.amount)}　相对基准 {diff(change)}　已付 {money(t.paid)}　公司现金变化 {diff(t.delta)}</small>
  <strong>回款增量扣除战略费用　{diff(change-t.paid)}</strong></div>
 }
 return <main className="capital-board"><aside><button aria-pressed={building} onClick={()=>{expand(!building);ask(undefined);note('')}}>{building?'返回年度投资':'设施与外包'}</button><b>近 360 天业务回款</b>
 {businesses.map(b=><button disabled={!!running&&!building} key={b} aria-pressed={b===(running&&!building?x.kind:k)} onClick={()=>{choose(b);ask(undefined);note('')}}>{sectorName[b]}<small>{money(sum[b])}</small></button>)}
 <small>游戏扣渠道费及退款，引擎计授权收入，硬件计销售及授权，平台计分成及社区收支，发行计分成。未扣开发、制造、人力等成本。</small></aside>
 <section><div className="capital-head"><b>{building?facility[k]:running?'执行第 '+x.rounds+' 期 / 4':'年度投资决策'}</b><span>可投资 {money(available)}</span>
 <small>保留未用部门额度和托管现金底线。全公司同时执行一项计划。</small></div>
 <details className="capital-cash"><summary>近 360 天现金净流入 {diff(net)}　·　查看收支</summary>
 <div>{Object.entries(categories).map(([name,v])=><small key={name}>{name}　{diff(v)}</small>)}</div>
 <small>按公司实际入账汇总，含借还款。现金净流入不等于利润。</small></details>
 {building?<><p>每 30 天结算，超出内部处理能力的回款部分收取 16% 外包费。下次结算 {date(until)}，扩建在结算后生效。</p>
 <div className="capital-result">
 <b>{level} 级 · 每期可处理 {money(capacity(k,level))}</b>
 <small>上期业务回款 {money(volume)}　外包费 {money(line?.lastPaid??0)}</small>
 <small>累计建设 {money(line?.paid??0)}　累计节省 {money(line?.saved??0)}</small>
 <strong>节省扣建设费　{diff((line?.saved??0)-(line?.paid??0))}</strong>
 </div>
 {line?.pending?<b>已支付扩建费用，下次结算后升至 {line.pending} 级。</b>:level===3?<b>已达到最大规模。</b>:<>
 <p>扩建后每期可处理 {money(capacity(k,level+1))}。{saving?'若维持上期规模，每期可省 '+money(saving)+'，约 '+Math.ceil(cost/saving)+' 期收回投入。':'按上期规模无需扩建，暂时保留现金更合适。'}</p>
 <button className="capital-buy" disabled={locked||available<cost} onClick={()=>{
 if(approved!==k){ask(k);return}
 note(buildCenter(g,c,k)?'扩建已付款。':'投资资金不足或业务受限。');ask(undefined);refresh()
 }}>{available<cost?'还差 '+money(cost):approved===k?'确认扩建 · '+money(cost):'扩建设施 · '+money(cost)}</button>
 </>}
 <h3>上期外包支出</h3>{businesses.map(b=><small key={b}>{sectorName[b]}　{money(c.centers?.lines.find(t=>t.kind===b)?.lastPaid??0)}</small>)}
 </>:running?<>{results(x)}{x.peer&&opportunity(x.kind,x.peer)}
 <p>{x.rounds<4?date(x.start+90*x.rounds)+' 续投 '+money(x.fee)+'，资金不足自动停止。':date(x.end)+' 结束，不再扣款。'} 每 30 天更新一次，基准为投入前 360 天回款按天折算。差额不代表利润。</p>
 <button disabled={locked} onClick={()=>{
  if(!stop){confirm(true);return}
  audit(g,c,d,true);confirm(false);refresh();note('已停止。已付费用不退，明天可另选计划。')
 }}>{stop?'确认停止，不退已付款':'停止后续投入'}</button>
 {stop&&<button onClick={()=>confirm(false)}>继续执行</button>}</>:<>
 <div className="capital-plans">{modes.map(b=><button key={b} aria-pressed={plan===b} onClick={()=>{set(b);note('')}}>{titles[b]}</button>)}</div>
 {peer?<><label>联动业务　<select aria-label="联动业务" value={peer} onChange={e=>pair(e.target.value as Business)}>{partners.map(b=><option value={b} key={b}>{sectorName[b]}</option>)}</select></label>
 <p>共同游戏触达 +72%，只关联一方的游戏 −14%。入选的硬件需求、引擎报价上限另增 13%。</p>
 <b>{shared.length?'共同在售 '+shared.length+' 款 · '+shared.slice(0,2).map(p=>p.name).join('、'):'目前没有共同在售游戏，单业作品可能受损。'}</b>{opportunity(k,peer)}</>:<p>{sectorName[k]} · {target[k]}{plan==='scale'?'提高 22%。适合有稳定供给的业务。':'按定位调整。符合「'+detail[k]+'」提高 48%，其余降低 18%。'}</p>}
 {!peer&&<small>当前{k==='engine'?'客户名单':k==='hardware'?'已就绪机型':'关联在售游戏'} {count} {plan==='focus'?' · 高端匹配 '+premium+'，错配 '+(count-premium):''}。{!count?'建议先准备产品或客户。':plan==='focus'&&premium*2<count?'多数不匹配，建议保留现金。':''}</small>}
 <div className="capital-result"><b>今天支付 {money(fee)}　全年四期 {money(fee*4)}</b>
 <small>首付后可投资 {money(Math.max(0,available-fee))}。次日起生效 360 天，每 90 天续付。资金不足自动停止，主动停止不退款。费用按过去回款确定。</small>
 <small>过去 360 天回款 {money(base)}　覆盖投入需达到 {money(base+fee*4)}，未计其他成本。</small></div>
 <button className="capital-buy" disabled={conflict||locked||available<fee||x?.through===d&&x.reason==='主动止损'} onClick={()=>{
 if(invest(g,c,k,plan,peer)){refresh();note('已支付首期，明天开始执行。')}else note('未能扣款，请检查可投资资金和业务状态。')
 }}>{available<fee?'还差 '+money(fee-available):'确认投资 · '+money(fee)}</button>
 </>}
 <span role="status">{msg}</span>
 {!building&&<><h3>历年决策</h3>{rows.filter(t=>t.reason).map(results)}
 {!rows.length&&<small>尚无记录。可以继续经营，等产品有稳定收入后再投入。</small>}</>}
 </section></main>
}
