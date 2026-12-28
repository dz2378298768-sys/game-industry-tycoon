import {signatures,proof,projectHistory} from '@content/innovation'
import React from 'react'
import {createPortal} from 'react-dom'
import {useGameStore,formatDay,formatMoney} from '@ui/state/game-store'
import {assets,directions,type Innovation} from '@content/innovation'
import {sectorName,ventures} from '@content/industry-network'
import {canOperate,type Business} from '@content/organization'
import {tradeUnit} from '@content/audience-economy'
import type {Company} from '@domain/entities/company'
import type {WorldState} from '@simulation/services/world-state'
import './innovation.css'

const requirements={
 game:'先发售一款自己的游戏。这里可以改进在售作品，或把设计分享给同行。',
 engine:'先研发并发布一个适配具体设备的引擎版本。每种设备的每项技术都可以单独打磨。',
 hardware:'先完成一款原创主机的研发，并生产第一批样机。兼容机沿用原设备的生态。',
 platform:'先搭建自己的平台并等到上线。签入作品后，推荐位才能带来成交。',
 publishing:'先投资一款在研作品，或签约代理在售作品。改进只在签约期内生效。'
}
const n=(v:number)=>v.toLocaleString('zh-CN')
function evidence(world:WorldState,c:Company,x:Innovation,day:number){
 const {business:k,target,ready,path}=x
 const venture=ventures(c).find(v=>v.id===target)
 const works=world.products
 const company=(id:string)=>world.companies.find(a=>a.id===id)?.name??'已退出的公司'
 const projects=projectHistory(world).filter(p=>p.createdAt>=ready&&p.phase!=='CANCELLED'&&p.companyId!==c.id)
 const called=(p:typeof projects[number])=>company(p.companyId)+' · 《'+p.name+'》 '+(p.phase==='LAUNCHED'?'已上市':'在研')
 if(k==='game'){
  const g=works.find(p=>p.id===target)
  const sold=g?.salesByPeriod.filter(r=>r.dayIndex>=ready).reduce((s,r)=>s+r.grossUnits,0)??0
  const others=projects.filter(p=>p.inspirationId===target)
  return {headline:'更新后成交 '+n(sold)+' '+tradeUnit(g?.supportedPlatformIds[0]??'')+'　·　同行跟进 '+others.length+' 项',
   rows:others.map(called),note:day-ready>=(path?180:90)?'本次重点推广已结束。':path?'同类工作室可以借鉴核心设计，是否立项取决于它们自己的选择。':'关注更新后的实际成交。受众反响越好，挑战内容传播越广。'}
 }
 if(k==='engine'){
  const deals=c.engineLab?.deals.filter(d=>d.start>=ready&&d.snapshot?.deviceId+'|'+d.focus===target)??[]
  const adopted=projects.filter(p=>deals.some(d=>d.snapshot?.id===p.technicalPlan?.engine.id))
  return {headline:deals.length+' 份新授权　·　'+adopted.length+' 个采用项目　·　'+adopted.filter(p=>p.phase==='LAUNCHED').length+' 款上市',
    rows:[...adopted.map(called),...deals.filter(d=>!adopted.some(p=>p.technicalPlan?.engine.id===d.snapshot?.id)).map(d=>d.name+(d.until>day?' · 已签约，等待立项':' · 到期未采用'))],
    note:'新签收入 '+formatMoney(deals.reduce((a,d)=>a+d.fee,0))+'。改进仅随首要需求匹配的新授权交付，老合同沿用原版本。'}
 }
 if(k==='hardware'){
  const chosen=projects.filter(p=>p.technicalPlan?.deviceId===target)
  return {headline:n(venture?.units??0)+' 台累计装机　·　改进后新增 '+chosen.length+' 个同行项目',rows:chosen.map(called),
   note:venture?.closed?'该主机已停产。':path?(day-ready<180?'展示站需要在售游戏才能吸引买家。':'试玩站活动已结束。'):'样机已向同行开放。分成、同机竞争和装机量仍会影响选机。'}
 }
 if(k==='platform'){
  const rows=works.flatMap(p=>{
   const sales=p.salesByPeriod.reduce((a,r)=>r.dayIndex>=ready&&r.channel?.id===target?a+r.channel.units:a,0)
   return sales?[{sales,text:company(p.companyId)+' · 《'+p.name+'》 '+n(sales)+' 笔'}]:[]
  }).sort((a,b)=>b.sales-a.sales)
  return {headline:'改进后本站成交 '+n(rows.reduce((a,b)=>a+b.sales,0))+' 笔　·　'+rows.length+' 款有成交',rows:rows.map(x=>x.text),note:venture?.closed?'平台已停运。':'按实际商店订单排名。若没有成交，检查在售时间、评分与推荐方向。'}
 }
 const titles=works.filter(p=>venture?.games.includes(p.id))
 const units=titles.reduce((a,p)=>a+p.salesByPeriod.filter(r=>r.dayIndex>=ready&&r.dayIndex<=Math.min(venture?.closed??day,p.publisher?.until??day)).reduce((s,r)=>s+r.grossUnits,0),0)
 return {headline:'改进后合约内成交 '+n(units)+' 笔　·　合约累计回款 '+formatMoney(venture?.income??0),rows:titles.map(p=>company(p.companyId)+' · 《'+p.name+'》'),
  note:venture?.closed?'合同已结束，保留历史表现。':!titles.length?'作品还在制作，首发后开始观察。':path?'上市满四周后开始触达通讯读者。':'巡回活动从完工和上市两者中较晚的一天开始，持续四周。'}
}

export function InnovationDesk({initial}:{initial:Business}){
 const s=useGameStore()
 const [opened,open]=React.useState(false)
 const [kind,change]=React.useState(initial)
 const [pick,choose]=React.useState('')
 const [path,select]=React.useState<0|1>(0)
 const [choice,style]=React.useState<0|1>(0)
 const [label,rename]=React.useState('')
 const [message,note]=React.useState('')
 const ref=React.useRef<HTMLDialogElement>(null)
 React.useEffect(()=>{if(opened)ref.current?.showModal()},[opened])
 const {company:c,game,dayIndex:day}=s
 if(!game||!c?.organization)return null
 const all=c.innovations??[]
 const busy=all.find(x=>x.ready>day)
 const recent=all.filter(x=>x.business===initial&&x.ready<=day&&day-x.ready<30).at(-1)
 const reset=(id:string)=>{choose(id);rename('');note('');select(0);style(0)}
 const button=<button className="lab-trigger" onClick={()=>{s.setSpeed('paused');change(busy?.business??(canOperate(c,initial)?initial:c.organization!.founder));reset(busy?.target??recent?.target??'');open(true)}}>创新工坊{busy?' · '+(busy.ready-day)+'天':recent?.prototype?.passed!==undefined?' · 已突破':recent?.prototype?.retired!==undefined?' · 已结束':recent?.prototype?' · 验证中':recent?' · 已交付':''}</button>
 if(!opened)return button
 const history=all.filter(x=>x.business===kind).reverse()
 const options=assets(game.world,c,kind,day).filter(a=>!history.some(x=>x.target===a.id))
 const target=pick||options[0]?.id||history[0]?.target
 const item=history.find(x=>x.target===target)
 const result=item&&item.ready<=day?evidence(game.world,c,item,day):undefined
 const current=options.find(a=>a.id===target)
 const [goal,criterion,unit]=proof[kind]
 const tech=item?.prototype
 const venture=ventures(c).find(v=>v.id===item?.target)
 const usage=kind==='engine'&&item&&tech?projectHistory(game.world).find(p=>{
  const e=p.technicalPlan?.engine
  return p.companyId!==c.id&&p.phase!=='CANCELLED'&&e?.origin==='license'&&e.seller===c.id&&e.capabilities.some(id=>e.deviceId+'|'+id===item.target)
 }):undefined
 const work=game.world.products.find(p=>p.id===item?.target)
 const tip=tech&&item&&day>=item.ready&&tech.retired===undefined?(
  kind==='engine'&&usage?'采用验证 · 《'+usage.name+'》 · 含改进前的授权项目。下方只统计改进后的新签合同。':
  tech.passed!==undefined?(
   day===tech.passed?'已通过验证，明日起生效。':
   venture?.closed||work&&work.status!=='active'?'产品已退出，保留突破记录。':
   kind==='game'&&tech.choice===0&&work&&day-work.launchDay<30?'长尾效果将在 '+formatDay(work.launchDay+30)+' 开始。':
   kind==='game'&&tech.choice===1?'挑战推广至 '+formatDay(tech.passed+45)+'。':
   kind==='hardware'?'当前库存 '+venture?.stock+' 台 · 选机与销量仍取决于游戏库和定价。':
   kind==='publishing'?'仅在合约有效期内生效，结算后保留记录。':''):
  kind==='hardware'&&!venture?.stock?'库存已空，先到主机经营补货。完工前售出的主机不计入验证。':
  kind==='hardware'?'还需售出 '+(goal-tech.progress)+' 台，留意库存和定价。':
  kind==='engine'?'只有签约还不够，客户需要在实际项目中用到这个模块。':
  kind==='platform'?'当前活跃 '+(venture?.users??0)+' 人。补签在售作品并留意服务容量。':
  kind==='publishing'?'需等正式发行后产生合约成交。到期前可评估追加宣传。':'有成交的日期才计入，未成交不会清零。'
 ):''

 const [title,,price,days]=directions[kind][path]
 const cash=game.getFinancialOverview()?.availableCashCents??0
 return <>{button}{createPortal(<dialog ref={ref} aria-label="创新工坊" className="workshop" onClose={()=>open(false)}>
  <header><strong>创新工坊</strong><span>{formatDay(day)}　·　可用 {formatMoney(cash)}</span><button onClick={()=>ref.current?.close()}>返回经营</button></header>
  <section className="lab-layout">
   <aside><select aria-label="创新业务" value={kind} onChange={e=>{change(e.target.value as Business);reset('')}}>{c.organization.businesses.map(k=><option key={k} value={k}>{sectorName[k]}</option>)}</select>
   <h4>可改进 · {options.length}</h4>
   {options.map(a=><button key={a.id} aria-pressed={target===a.id} onClick={()=>reset(a.id)}>{a.title}</button>)}
   <h4>我的成果 · {history.length}　★ {history.filter(x=>x.prototype?.passed!==undefined).length} 项突破</h4>
   {history.map(x=><button key={x.target} aria-pressed={target===x.target} onClick={()=>reset(x.target)}>{x.name}<small>{x.ready>day?'研制中':x.prototype?.passed!==undefined?'★ 已突破':x.prototype?.retired!==undefined?'验证结束':x.prototype?'验证中':'已交付'} · {x.title}</small></button>)}</aside>
   <article>{current?<><small>产品改进　／　{sectorName[kind]}</small><h2>{current.title}</h2>
    <div className="lab-options">{directions[kind].map(([name,desc,cost,time],i)=><button key={name} aria-pressed={path===i} onClick={()=>{select(i as 0|1);note('')}}><b>{path===i?'✓ ':''}{name}</b><span>{time} 天　·　{formatMoney(cost*100)}</span>{desc}</button>)}</div>
    <div className="prototype-choice"><b>突破方向</b>{signatures[kind].map(([name],i)=><button key={name} aria-pressed={i===choice} onClick={()=>style(i as 0|1)}>{name}</button>)}
    <small>{signatures[kind][choice][1]}</small>
    <small>验证条件 · {criterion} {goal} {unit}。{kind==='engine'?'已采用的项目也计入。':kind==='hardware'||kind==='publishing'?'完工次日起累计。':'自完工日起累计。'}不另收费。</small></div>
    <label>成果名称 <input aria-label="成果名称" value={label} maxLength={24} placeholder={title} onChange={e=>rename(e.target.value)}/></label>
    <p>选定后无法更换。一次付清，其他业务继续经营。预计 {formatDay(day+days).split(' ')[0]} 完工。{kind==='publishing'?'若项目取消或提前停售，投入不退。':''}</p>
    {busy?<p>「{busy.name}」正在占用工坊，{formatDay(busy.ready)} 完成。</p>:<button className="commit" disabled={!!c.archivedDay||cash<price*100} onClick={()=>{
      const r=game.startInnovation(kind,current.id,path,label,choice);choose(current.id);note(r.success?'':r.message);s.refresh()
    }}>{cash<price*100?'现金不足':'确认研制 · '+formatMoney(price*100)}</button>}</>:item?<><small>{item.title}　／　{directions[kind][item.path][0]}</small><h2>{item.name}</h2>
    {tech&&<div className="signature-record" data-testid="signature-record">
      <small>{tech.passed!==undefined?'★ 技术突破 · '+formatDay(tech.passed)+' 通过，次日起生效':tech.retired!==undefined?'验证结束 · 产品已退出':day<item.ready?'原型研制中':'等待实际验证'}</small>
      <b>{signatures[kind][tech.choice][0]}</b>
      <span> · {criterion}　{tech.progress.toLocaleString()} / {goal} {unit}</span>
      <progress max={goal} value={Math.min(goal,tech.progress)}/>
      <small>{signatures[kind][tech.choice][1]}</small>
      {tip&&<small className="validation-hint">{tip}</small>}
      {tech.passed!==undefined&&kind==='game'&&tech.choice===1&&day-tech.passed>45&&<small>挑战活动已结束，保留历史记录。</small>}
    </div>}
    <p>{directions[kind][item.path][1]}</p>
    <p>{formatDay(item.start)} 启动　·　投入 {formatMoney(item.cost)}</p>
    {result?<><h3>产业足迹　·　{formatDay(item.ready)} 起</h3><strong>{result.headline}</strong><p>{result.note}</p>
    {result.rows.map((row,i)=><div key={i} className="lab-entry">{row}</div>)}
    <button className="lab-later" onClick={()=>ref.current?.close()}>继续经营</button><small>同期结果还受售价、档期及竞争影响，不能全部归功于本次改进。</small></>:<>
    <progress max={item.ready-item.start} value={day-item.start}/><p>预计 {formatDay(item.ready)} 完成。推进期间其他业务也会照常结算。</p>
    <button className="commit" onClick={()=>{s.advanceDays(item.ready-day);if(useGameStore.getState().dayIndex<item.ready)ref.current?.close()}}>推进至完工 · {item.ready-day} 天</button></>}</>:<><h2>{sectorName[kind]}</h2><p>{requirements[kind]}</p><p>{directions[kind].map(x=>x[0]).join('　或　')}</p></>}
    {message&&<p role="alert">{message}</p>}</article>
  </section>
 </dialog>,document.body)}</>
}
