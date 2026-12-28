import {CashWindow} from './cash-window'
import {Destination} from './business-signals'
import React from 'react'
import {useGameStore,formatMoney as money,formatDay} from '@ui/state/game-store'
import {activeDepartments,canOperate,stageNames,taskBonus} from '@content/organization'
import {deviceTargets} from '@content/platform-tech'
import {availableDeal,commission,completedTeam,deviceOf,goal,investment,launchDays,plans,sectorName,teamName,unitCost,ventures,type Sector,type Order} from '@content/industry-network'
import './network.css'

export function NetworkDesk({kind:k,go}:{kind:Sector;go:(r:string)=>void}){
 const store=useGameStore()
 const {game,company:c,dayIndex:day}=store
 const [tier,level]=React.useState(0)
 const [name,title]=React.useState('')
 const [target,pick]=React.useState(React.useContext(Destination).device??'')
 const [selected,show]=React.useState('')
 const [quote,price]=React.useState('')
 const [notice,note]=React.useState('')
 const [choice,choose]=React.useState('')
 const [port,setPort]=React.useState('')
 if(!game||!c)return null
 const org=c.organization
 const advance=(n:number)=>{store.setSpeed('paused');store.advanceDays(n);note('')}
 if(!canOperate(c,k)){
  const stage=!!org&&org.stage>=2,team=activeDepartments(c).some(d=>d.type===k+'_ops'),verified=completedTeam(c,k)
  return <article className="folio" data-testid="business-development"><header className="issue-head"><div><small>待解锁 · {org?stageNames[org.stage]:'旧版企业'}</small><h1>{sectorName[k]}</h1><p>{goal(k,'free')}</p></div></header>
  <section className="panel"><h2>商业开放条件</h2><ul className="opening-goals"><li data-done={stage}>企业进入扩张期</li><li data-done={team}>成立{teamName[k]} · {k==='hardware'?'程序或测试':k==='platform'?'程序、管理或测试':'管理或制作'}人员</li><li data-done={verified}>由该部门完成一次业务验证任务</li></ul>
  {!org?<p>请从新版开局建立企业组织。</p>:<div className="flex-gap"><button className="btn btn-secondary" onClick={()=>go('organization')}>进入企业管理</button><button className="btn" disabled={!stage||!verified} onClick={()=>{if(game.unlockBusiness(k))store.refresh()}}>开放{sectorName[k]}</button></div>}</section></article>
 }
 const hw=k==='hardware',pub=k==='publishing',shop=k==='platform'
 const rows=ventures(c).filter(x=>x.kind===k&&!x.console).reverse()
 const active=rows.filter(v=>!v.closed)
 const v=rows.find(x=>x.id===selected)??active[0]??rows[0]
 const games=game.world.products.filter(p=>p.status==='active'&&p.companyId!==c.id).sort((a,b)=>b.launchDay-a.launchDay)
 const offers=games.filter(p=>!p.publisher||p.publisher.until<day&&p.publisher.owner!==c.id)
 const devices=deviceTargets(day,c.startingMarketId,c).filter(d=>!hw||!d.maker).sort((a,b)=>games.filter(p=>deviceOf(p)===b.id).length-games.filter(p=>deviceOf(p)===a.id).length)
 const device=devices.find(d=>d.id===target)??devices[0]
 const work=offers.find(p=>p.id===target)??offers[0]
 const label=(id:string)=>devices.find(d=>d.id===id)?.label??game.world.products.find(p=>deviceOf(p)===id)?.technicalPlan?.deviceLabel??'已退市'
 const ticket=hw?[99,155,229][tier]!:12+tier*3
 const cost=Math.round(investment(k,tier)*taskBonus(c,k,day))
 const tutorial=org?.founder===k?game.getOpeningTutorialProgress():null
 const order=(cmd:Omit<Order,'kind'>)=>{
  const r=game.industryOrder({...cmd,kind:k})
  note(r.message);store.setSpeed('paused')
  if(r.success){if(cmd.action==='start'){title('');show('');price('');pick('')}choose('');store.refresh()}
 }
 const possible=v?games.filter(p=>v.devices.includes(deviceOf(p))&&!availableDeal(p.storefront,day)):[]
 const add=devices.filter(d=>!v?.devices.includes(d.id))
 const item=possible.find(p=>p.id===choice)??possible[0]
 const attached=v?game.world.products.filter(p=>v.games.includes(p.id)):[]
 const next=active.find(x=>x.ready>day)
 const amount=Number(quote||(v?hw?v.price/100:v.price:0))
 const signal=work?.salesByPeriod.filter(r=>r.dayIndex>day-7).reduce((a,r)=>a+r.grossRevenueCents,0)??0
 const suffix=hw?' 台':' 笔'
 return <article className="folio network" data-testid="network">
  <header className="issue-head"><div><small>{c.name}　/　{stageNames[org?.stage??0]}　·　运营中 {hw?ventures(c).filter(x=>x.kind===k&&!x.closed).length:active.length} / {2+2*(org?.stage??0)}</small><h1>{sectorName[k]}</h1>
  <p>{tutorial&&!tutorial.completed?goal(k,tutorial.scenario):hw?'选择兼容标准，按周销售。作品越丰富，设备越容易卖出。':pub?'关注近期流水和上市时间。作品停售时合约也会结束。':'扩展兼容设备，邀请开发商入驻。过高的抽成会吓跑合作方。'}</p></div>
  <div><small>累计直接净收益</small><h2>{money(rows.reduce((n,x)=>n+x.income-x.cost,0))}</h2>
  {tutorial?.ready&&!tutorial.completed?<button className="btn" onClick={()=>store.completeOpeningTutorial()}>完成教程 · 继续经营</button>:game.canEstablishStudio()?<button className="btn" onClick={()=>go('organization')}>已回本 · 成立工作室</button>:<button className="btn btn-secondary" onClick={()=>go('organization')}>企业成长 →</button>}</div></header>
  <div className="network-grid">
   <section className="panel"><h2>{pub?'签约作品':hw?'研制新机':'搭建新平台'}</h2>
    {pub?<><label>在售作品<select value={work?.id??''} onChange={e=>pick(e.target.value)}>{offers.map(p=><option key={p.id} value={p.id}>{p.name} · 上市 {day-p.launchDay} 天</option>)}</select></label>
    {work?<p>{game.world.companies.find(x=>x.id===work.companyId)?.name} · {label(deviceOf(work))}<br/>近七天流水 {money(signal)} · {work.launchMarketId==='japan'?'日本':work.launchMarketId==='north_america'?'北美':'其他地区'}</p>:<p>暂时没有可签作品，请等待同行上新。</p>}</>:<>
    <label>产品名<input value={name} maxLength={28} placeholder={c.name+(hw?" 兼容 ":" ")+(rows.length+1)} onChange={e=>title(e.target.value)}/></label>
    <label>兼容设备<select value={device?.id} onChange={e=>pick(e.target.value)}>{devices.map(d=><option key={d.id} value={d.id}>{d.label} · {games.filter(p=>deviceOf(p)===d.id).length} 款在售</option>)}</select></label></>}
    <label>{pub?'推广力度':hw?'硬件配置':'接入服务'}<select value={tier} onChange={e=>level(+e.target.value)}>{plans.map((x,i)=><option key={i} value={i}>{x} · {hw?'成本 '+money(unitCost(i))+'/台':pub?'分成 '+Math.round(100*commission(i))+'%':'初始抽成 '+(12+i*3)+'%'}</option>)}</select></label>
    <p>{hw?'建议售价 '+money(ticket*100)+'。研发完成后选择产量。准备扩招时，可比较中档机与入门机的单台毛利。':pub?'宣传上线后按实际流水分成，最长 180 天。':'服务越强，自家适配越快，作品曝光越高，可接受的抽成也越高。'} </p>
    <CashWindow quiet go={go} days={launchDays(k,tier)+7} cost={cost+(hw?unitCost(tier)*10:0)}/>
    <button className="btn" disabled={!!next||(pub?!work:!device)} onClick={()=>order({action:'start',target:(pub?work?.id:device?.id)??'',tier,name:name.trim()||c.name+(hw?' 兼容 ':' ')+(rows.length+1),price:hw?ticket*100:ticket})}>{pub?'签约并推广':hw?'开始研发':'开始搭建'} · {money(cost)} / {launchDays(k,tier)} 天</button>
   </section>
   <section className="panel"><div className="flex-gap"><h2>{hw?'生产与销售':pub?'发行跟踪':'平台运营'}</h2>
    {rows.length>0&&<select aria-label="经营项目" value={v?.id} onChange={e=>{show(e.target.value);price('');choose('')}}>{rows.map(x=><option key={x.id} value={x.id}>{x.closed?'已结束 · ':''}{x.name}</option>)}</select>}</div>
    {v?<><p>{v.devices.map(label).join(' / ')}　·　{plans[v.tier]}{pub?'推广 · '+Math.round(v.price)+'% 分成':''}</p>
    <div className="network-numbers"><span>累计成交<b>{v.units.toLocaleString()}{suffix}</b></span><span>已投入<b>{money(v.cost)}</b></span><span>已收款<b>{money(v.income)}</b></span><span>直接净收益<b>{money(v.income-v.cost)}</b></span></div>
    <p className="network-log">{formatDay(v.lastDay)}　{v.last}</p>
    {!v.closed&&v.ready<=day&&<>
     {hw&&<>{Math.round(amount*100)>=2.3*unitCost(v.tier)?<p role="alert">按这个售价，兼容机不会有订单。先降低报价，再决定是否补货。</p>:amount*100<=unitCost(v.tier)?<p>这个报价无法赚取硬件毛利。可调整价格，或为其他业务保留装机量。</p>:v.stock<25&&day-v.ready<=145?<p>库存不足 25 台。若近期仍有销量，可提前小批补货，避免下周缺货。</p>:null}<p>装机 {v.users} 台　·　{v.stock?'库存 '+v.stock+' 台':'缺货，请补充库存'}　·　每台毛利 {money(v.price-unitCost(v.tier))} · 库存上限 500 台</p><div className="flex-gap">{[10,50,200].map(batch=><button className="btn btn-secondary" key={batch} onClick={()=>order({id:v.id,action:'produce',batch})}>生产 {batch} 台 · {money(unitCost(v.tier)*batch)}</button>)}</div></>}
     {pub&&<><p>履约剩余 {v.ready+180-day} 天 · 停售后自动结算</p><button className="btn btn-secondary" onClick={()=>order({id:v.id,action:'promote'})}>追加宣传 · $240</button></>}
     {shop&&<><p>活跃用户估算 {v.users.toLocaleString()} · 已接入 {attached.length} 款 · 每次签约 180 天</p>
      {item?<div className="flex-gap"><select aria-label="邀请作品" value={item.id} onChange={e=>choose(e.target.value)}>{possible.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select><button className="btn" onClick={()=>order({id:v.id,action:'invite',target:item.id})}>邀请入驻 · $100</button></div>:<p>暂无可邀请的兼容作品，尝试扩展设备。</p>}
      {!!add.length&&<div className="flex-gap"><select aria-label="新增兼容" value={add.find(d=>d.id===port)?.id??add[0]?.id} onChange={e=>setPort(e.target.value)}>{add.map(d=><option key={d.id} value={d.id}>{d.label} · {games.filter(p=>deviceOf(p)===d.id).length} 款</option>)}</select><button className="btn btn-secondary" onClick={()=>order({id:v.id,action:'port',target:add.find(d=>d.id===port)?.id??add[0]!.id})}>扩展兼容 · $550</button></div>}</>}
     {!pub&&<div className="flex-gap"><label>{hw?'每台售价 $':'新签抽成 %'}<input type="number" aria-label="报价" value={quote||(hw?v.price/100:v.price)} onChange={e=>price(e.target.value)}/></label><button className="btn btn-secondary" onClick={()=>order({id:v.id,action:'price',price:hw?Math.round(amount*100):amount})}>应用报价</button><button className="folio-link" onClick={()=>{if(window.confirm('确认停止经营？剩余库存将核销，历史业绩保留。'))order({id:v.id,action:'close'})}}>结束经营</button></div>}
    </>}
    {shop&&<details><summary>作品与合作状态</summary>{attached.map(p=><p key={p.id}>{p.name} · {p.companyId===c.id?'自有作品':p.status==='active'&&availableDeal(p.storefront,day)?.venture===v.id?'履约中':'已结束'}</p>)}</details>}
    </>:<p>{goal(k,'free')} 首次盈利后可组建团队。</p>}
   </section>
  </div>
  <div className="network-actions"><span role="status">{notice||'经营收支已计入财务，直接净收益未扣除公司固定开支。'}</span>
  {next&&<button className="btn" onClick={()=>advance(next.ready-day)}>推进至{pub?'推广':hw?'投产':'上线'} · {next.ready-day} 天</button>}
  <button className="btn btn-secondary" onClick={()=>advance(7)}>推进一周</button><button className="btn btn-secondary" onClick={()=>advance(30)}>推进 30 天</button></div>
 </article>
}
