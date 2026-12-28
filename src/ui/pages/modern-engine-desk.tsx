import {score} from '@ui/state/schedule'
import {Signature} from './signature'
import {Glyph} from './atelier-art'
import {projectHistory} from '@content/innovation'
import {CashWindow} from './cash-window'
import {paths,planFor,toolkitEffect} from '@content/house'
import {Destination} from './business-signals'
import React from 'react'
import {useGameStore,formatDay,formatMoney} from '@ui/state/game-store'
import {deviceTargets,defaultDevice,capabilities,capability,capabilityEvidence,deviceAccessLabel,versionSnapshot,supportedCapabilities} from '@content/platform-tech'
import {engineering,labTotals,newLab,suggestedOffer,term,marketRate,engineStrategies,engineStrategy,engineResearchStaff} from '@content/engine-business'
import {studioWork} from '@content/studio-work'
import {monthlyRent} from '@content/rent'
import {activeDepartments,activeProjectPeople,canOperate,staffForBusiness,taskBonus} from '@content/organization'

export function ModernEngineDesk({go,marketOnly=false,forDevice}:{forDevice?:string;go:(route:string,id?:string)=>void;marketOnly?:boolean}){
 const store=useGameStore()
 const {game,company:c,dayIndex:day,employees}=store
 const landing=React.useContext(Destination)
 const [tab,setTab]=React.useState<'build'|'market'|'history'>(landing.page===2?'history':'build')
 const [deviceId,setDevice]=React.useState(forDevice??landing.device??'')
 const [focus,setFocus]=React.useState(landing.part??'collision_physics')
 const [name,setName]=React.useState('')
 const [error,setError]=React.useState('')
 React.useEffect(()=>setError(''),[day,store.loadRevision])
 const [includeDiscounts,setDiscounts]=React.useState(true)
 const [prices,setPrices]=React.useState<Record<string,string>>({})
 const [packages,setPackages]=React.useState<Record<string,boolean>>({})
 if(!game||!c)return null
 const lab=c.engineLab??newLab(c.name)
 const commercial=canOperate(c,'engine')
 const internal=commercial||activeDepartments(c).some(d=>d.type==='engine_research')
 const view=marketOnly?'market':internal?tab:tab==='history'?tab:'market'
 const devices=deviceTargets(day,c.startingMarketId,c)
 const target=devices.find(d=>d.id===(lab.build?.deviceId??deviceId))??defaultDevice('arcade_classic',day,c.startingMarketId)
 if(!target)return <p>当前没有可适配的目标设备。</p>
 const possible=supportedCapabilities(target)
 const selected=capability(lab.build?.module??focus)
 const part=selected&&possible.some(x=>x.id===selected.id)?selected:possible[0]!
 const staff=employees.filter(e=>e.companyId===c.id&&e.status==='hired')
 const team=studioWork(c,employees,game.world.products,day)
 const projectPeople=activeProjectPeople(game.world.projects,c.id)
 const researchers=staffForBusiness(c,employees,'engine').filter(e=>!projectPeople.has(e.id)).length
 const quote=engineering(c,part.id,engineResearchStaff(lab,researchers,day),target.id)
 quote.cost=Math.round(quote.cost*taskBonus(c,'engine',day))
 const matches=(p:ReturnType<typeof game.engineProspects>[number])=>p.device?.id===target.id&&p.needs.includes(part.id)
 const priority=(p:ReturnType<typeof game.engineProspects>[number])=>Number(p.id===landing.id)*16+Number(!p.live&&p.cap>=100)*8+Number(matches(p))*4+Number(p.device?.id===target.id)*2+Number(!p.live)
 const prospects=game.engineProspects().sort((a,b)=>priority(b)-priority(a))
 const style=planFor(c,'engine')
 const independent=(id:string)=>game.world.companies.find(t=>t.id===id)?.persona==='indie'
 const gaps=style===undefined?[]:prospects.flatMap(p=>{
   if(!p.device||style===0&&!independent(p.id)||style===2&&p.needs.length<2)return []
   const id=style===1?p.focus??p.needs[0]:p.needs.find(t=>!p.fit.includes(t))
   if(!id||style===1&&p.level>=2||style===2&&p.fit.length>=2||style===0&&p.fit.length)return []
   return [{id,p,count:p.fit.length,device:p.device}]
 }).sort((a,b)=>Number(!!a.p.live)-Number(!!b.p.live)||b.count-a.count)
 const gap=gaps[0]
 const offers=prospects.filter(p=>!p.live&&p.focus&&p.cap>=100&&(includeDiscounts||!p.cautious)).map(p=>{
   const integrate=!!packages[p.id]&&p.integration>0
   const fee=Math.round(Number(prices[p.id]??suggestedOffer(p.cap+(integrate?p.integration:0)))*100)
   return {id:p.id,fee,integrate}
 })
 const leads=prospects.filter(p=>!p.live&&matches(p))
 const badPrice=offers.some(o=>!Number.isSafeInteger(o.fee)||o.fee<100)
 const upgrades=offers.filter(o=>{
   const client=prospects.find(p=>p.id===o.id)
   const before=client?.previous?.snapshot,after=client?.release
   return before&&after&&before.deviceId===after.deviceId&&client.needs.some(id=>(after.levels[id]??0)>(before.levels[id]??0))
 })
 const send=(batch=offers)=>{
   store.setSpeed('paused')
   const signed=new Set<string>()
   let amount=0,reason=''
   for(const offer of batch){
     const outcome=game.engineAction({kind:'offer',...offer})
     if(outcome.success){signed.add(offer.id);amount+=offer.fee}
     else reason=outcome.message??'客户未接受报价。'
   }
   setPrices(old=>Object.fromEntries(Object.entries(old).filter(([id])=>!signed.has(id))))
   setPackages(old=>Object.fromEntries(Object.entries(old).filter(([id])=>!signed.has(id))))
   store.refresh()
   setError(reason)
   store.toast('本轮签下 '+signed.size+' 份合同，到账 '+formatMoney(amount)+(reason?' · '+reason:''),signed.size?'success':'info')
 }
 const ready=lab.build&&lab.build.finish<=day
 const snapshot=versionSnapshot(c,target.id)
 const totals=labTotals(lab)
 const vendors=prospects.flatMap(p=>p.marketReleases.filter(v=>!forDevice||v.deviceId===forDevice).map(v=>({p,v})))
 const active=lab.deals.filter(x=>x.until>day&&game.world.companies.some(other=>other.id===x.buyer&&other.status==='active'))
 const adopted=projectHistory(game.world).filter(p=>p.companyId!==c.id&&p.technicalPlan?.engine.seller===c.id&&p.technicalPlan.engine.origin==='license'&&p.phase!=='CANCELLED')
 const released=game.world.products.filter(p=>p.companyId!==c.id&&p.technicalPlan?.engine.seller===c.id&&p.technicalPlan.engine.origin==='license')
 const renewals=lab.deals.length-new Set(lab.deals.map(d=>d.buyer)).size
 const tutorial=lab.founder?game.getOpeningTutorialProgress():null
 const overhead=monthlyRent(c)+staff.reduce((s,e)=>s+e.salaryMonthlyCents,0)
 const advance=(days:number)=>{store.setSpeed('paused');store.advanceDays(days);setError('')}
 function act(cmd:Parameters<NonNullable<typeof game>['engineAction']>[0]){
  store.setSpeed('paused');const result=game!.engineAction(cmd);setError(result.success?'':result.message??'操作失败');store.refresh()
  if(result.success&&result.message)store.toast(result.message,'success')
  if(result.success&&cmd.kind==='offer')setPrices(old=>Object.fromEntries(Object.entries(old).filter(([id])=>id!==cmd.id)))
 }
 function choose(device:string,id:string){setDevice(device);setFocus(id);setTab('build')}
 const capNames=(ids:string[])=>ids.map(id=>capability(id)?.tech??id).join('、')
 return <div className="eng industry-engine" data-testid="engine-desk">
  {!marketOnly&&<><header className="eng-head"><span className="role-stamp"><Glyph kind="engine"/></span><div className="eng-title"><Signature kind="engine" target={target.id+'|'+part.id}/><small>{c.name}　/　开发工具与引擎</small><h2>{lab.releases.length?lab.name+' · '+(snapshot?'v'+snapshot.version:'当前设备未发布'):'研发首个可复用工具'}</h2><p>{snapshot?target.label+' · '+capNames(snapshot.capabilities):'选择目标设备，研发并集成一项能力，形成可授权版本。'}</p></div>
    <div className="eng-metrics"><span>有效客户<b>{new Set(active.map(d=>d.buyer)).size}</b></span><span>实际采用<b>{adopted.length} 项</b></span><span>授权收入<b>{formatMoney(totals.earned)}</b></span><span>研发投入<b>{formatMoney(totals.spent)}</b></span></div></header>
  <div className="eng-tabs"><button disabled={!internal} aria-pressed={view==='build'} onClick={()=>setTab('build')}>{commercial?'研发与客户':'内部引擎研发'}</button><button onClick={()=>go('engineMarket')}>采购同行工具</button><button aria-pressed={view==='history'} onClick={()=>setTab('history')}>版本与合同</button><button onClick={()=>go('industry')}>技术史料</button><button onClick={()=>go('finance')}>财务</button>{game.canEstablishStudio()&&<button onClick={store.establishStudio}>成立工作室</button>}{c.studioEstablished&&<button onClick={()=>go('hire')}>招聘员工</button>}</div>
  {!commercial&&<p className="eng-status">引擎授权业务待开放。{internal?'内部版本须用自家上市作品验证。':'进入扩张期后成立引擎研发部。'} <button className="btn btn-secondary" onClick={()=>go('organization')}>查看企业发展条件</button></p>}
  {tutorial&&!tutorial.completed&&<div className="eng-goal">创业目标　{tutorial.scenario==='competition'?'签约两家工作室':tutorial.scenario==='rescue'?'签约并恢复现金储备':'授权收入超过研发投入 · '+(totals.net>0?'已达成':'待达成')+'　客户采用 · '+(adopted.length?'已达成':'待立项')} {tutorial.scenario==='founder'&&!adopted.length&&active.length>0&&<button className="btn btn-small" onClick={()=>advance(Math.min(30,...active.map(d=>d.until-day)))}>跟进客户 · 最多 30 天</button>} {tutorial.ready&&<button className="btn" onClick={()=>store.completeOpeningTutorial()}>完成教程</button>}</div>}
  <p className="eng-status">{lab.deals.length>0?'授权净收益 '+formatMoney(totals.net)+'　·　':''}每月固定开支 {formatMoney(overhead)}　·　接入服务空位 {team.free}/{team.capacity}　·　授权期 {term} 天　·　已续签 {renewals} 次　·　客户已上市 {released.length} 款{error?'　·　'+error:''}</p></>}
  {marketOnly&&error&&<p role="status" className="eng-status">{error}</p>}
  {marketOnly&&lab.purchased.length>0&&<details className="panel"><summary>采购授权记录 · {lab.purchased.length} 笔</summary>{lab.purchased.map(d=><p key={d.seller+d.start}>{d.snapshot?.label??d.name} · {formatMoney(d.fee)} · {formatDay(d.until)} {d.until>day?'到期':'已失效'}</p>)}</details>}
  {view==='build'&&<div className="stack-engine-columns">
   <section className="panel stack-engine-rd" key={lab.build?'building':target.id}><h2>设备与能力研发</h2>
    {lab.build?<><h3>{capability(lab.build.module)?.tech} · {target.label}</h3><progress max={lab.build.finish-lab.build.started} value={Math.max(0,day-lab.build.started)}/><p>{formatMoney(lab.build.cost)} · {ready?'已完成验证':formatDay(lab.build.finish)+' 完成'}</p>{ready?<button className="btn" data-testid="publish-engine" onClick={()=>act({kind:'publish',id:lab.build!.module})}>发布版本 v{lab.releases.length+1}</button>:<button className="btn" onClick={()=>advance(lab.build!.finish-day)}>推进至研发完成</button>}</>:<>
     <div className="engine-options">{!lab.releases.length&&<label>工具 / 引擎名称<input aria-label="引擎名称" value={name} placeholder={lab.name} onChange={e=>setName(e.target.value)}/></label>}
     <label>经营策略<select value={engineStrategy(lab).id} onChange={e=>{game.setEngineStrategy(e.target.value as typeof engineStrategies[number]['id']);store.refresh()}}>{engineStrategies.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>

     <label>目标设备<select value={target.id} onChange={e=>setDevice(e.target.value)}>{devices.map(d=><option key={d.id} value={d.id}>{d.label} · {deviceAccessLabel(d)}</option>)}</select></label>
     </div><small>{engineStrategy(lab).description}</small>
      {style!==undefined&&<div className="house-guide"><b>{paths.engine[style]![0]}</b>
 {gap?<button onClick={()=>choose(gap.device.id,gap.id)}>为{gap.p.name}选研{capability(gap.id)?.tech} · {gap.device.label}</button>:'目前没有可补齐的客户需求。'}</div>}
 <div className="stack-capabilities">{capabilities.map(cap=>{
       const allowed=possible.some(x=>x.id===cap.id)
       const level=snapshot?.levels[cap.id]??0
       return <button key={cap.id} disabled={!allowed} aria-pressed={part.id===cap.id} onClick={()=>setFocus(cap.id)}>{cap.tech}<small>{!allowed?'设备不支持':level?'已发布 '+level+' 级':'可研发'}</small></button>
     })}</div>
     <p title={capabilityEvidence(part.id)??'模拟研发课题'}>{part.feature} · {leads.length?leads.slice(0,2).map(p=>p.name).join('、')+(leads.length>2?'等 '+leads.length+' 家':'')+' 有需求':'当前无匹配客户，可换设备或能力'}</p>
     <CashWindow go={go} quiet cost={quote.cost} days={quote.days}/>
     <button className="btn" data-testid="build-engine" disabled={quote.level>6||!!c.research} onClick={()=>act({kind:'build',id:part.id,deviceId:target.id,name:name.trim()||lab.name})}>{quote.level>6?'此能力已达上限':'研究并集成 · '+quote.days+' 天 · '+formatMoney(quote.cost)}</button>
     {snapshot&&canOperate(c,'game')&&<button className="btn btn-secondary" onClick={()=>go('newProject',[part.genres[0]??'action',target.bucket,target.bucket.startsWith('arcade')?'arcade_enthusiasts':target.bucket.startsWith('home_console')?'home_players':'pc_gamers',0,'robots',target.id,snapshot.id].join('|'))}>用自有版本做游戏</button>}
    </>}
   </section>
   {commercial&&<section className="panel stack-engine-clients"><h2>开发商需求 · {prospects.length} 家</h2><small>{offers.length?'批量报价采用下方各家填入的价格和服务。签约后，旧版授权不会自动升级。':'客户会根据设备和玩法选用已签版本。'}</small>
    {lab.releases.length>0&&<details className="decision-note"><summary>v{lab.releases.length} · 签约 {new Set(lab.deals.filter(d=>d.version===lab.releases.length).map(d=>d.buyer)).size} 家 → 采用 {new Set(adopted.filter(p=>p.technicalPlan?.engine.version===lab.releases.length).map(p=>p.companyId)).size} 家 → 上市 {released.filter(p=>p.technicalPlan?.engine.version===lab.releases.length).length} 款</summary>
     <p>同设备旧客户中，合同到期且所需能力有提升的可报价客户共 {upgrades.length} 家。{upgrades.slice(0,3).map(o=>prospects.find(p=>p.id===o.id)?.name).join('、')}</p>
     {upgrades.length>0?<button className="btn" disabled={upgrades.some(o=>!Number.isSafeInteger(o.fee)||o.fee<100)} onClick={()=>send(upgrades)}>仅向这些老客户报价 · {formatMoney(upgrades.reduce((n,o)=>n+o.fee,0))}</button>:<small>有效合同保留旧版。可先针对客户需求升级，待授权到期后报价。</small>}
    </details>}
    {prospects.some(p=>p.cautious&&p.cap>0&&p.focus)&&<label><input type="checkbox" checked={includeDiscounts} onChange={e=>setDiscounts(e.target.checked)}/>批量报价包含上期未采用的折价客户</label>}
   {offers.length>0?<button className="btn" disabled={badPrice} onClick={()=>send()} aria-label="向兼容客户批量报价">{badPrice?'请填入有效报价':'向兼容客户批量报价 · '+offers.length+' 家 · 合计 '+formatMoney(offers.reduce((s,o)=>s+o.fee,0))}</button>:<p className="engine-tip">{active.length?'已签约 '+active.length+' 家，实际采用 '+adopted.length+' 项。签约后要等客户立项。':'先选客户需要的能力，研发完成后发布并报价。'}{active.length>0&&<button className="folio-link" onClick={()=>setTab('history')}>追踪客户作品 →</button>}</p>}
    <div className="stack-client-list" key={target.id+part.id+lab.releases.length+lab.deals.length}>{prospects.map(p=>{
     const withService=!!packages[p.id]&&p.integration>0
     const rate=suggestedOffer(p.cap+(withService?p.integration:0))
     return <article key={p.id}><h3>{p.name}{!p.live&&p.focus&&toolkitEffect(c,independent(p.id),p.level,p.fit.length)>1?' · 契合特色':''}{matches(p)&&!p.live?' · 需要此能力':''}</h3><small>{p.device?.label??'暂无目标设备'}</small>
      <p>需求 · {capNames(p.needs.slice(0,4))}{p.upgrade&&!p.live?'　·　含「'+p.upgrade.name+'」':''}</p>
      <small>{p.cautious?'上期未采用，短期只接受折价续约。可等下一轮采购。':''}{p.alternative?'自有工具已满足 '+p.alternative+' 项需求。':''}{p.competitor?' 同行替代方案 '+p.competitor+'。':''}{p.previous&&!p.live?' 上一份合同已到期。':''}</small>
      {p.live?<><b>已签约 · {formatMoney(p.live.fee)} · v{p.live.version}</b><small>{formatDay(p.live.until)} 到期 · {p.applied?'已采用《'+p.applied+'》':'等待下一作'}</small><button className="btn btn-secondary" onClick={()=>advance(p.live!.until-day)}>推进至到期</button></>:p.focus&&p.cap>0?<><p>兼容版本 · {capNames(p.fit)}</p>{p.integration>0&&<label><input type="checkbox" checked={withService} onChange={e=>{setPackages({...packages,[p.id]:e.target.checked});setPrices(old=>Object.fromEntries(Object.entries(old).filter(([id])=>id!==p.id)))}}/>附加接入服务</label>}
      {p.cautious&&<small>常规参考价 ${suggestedOffer(p.normalCap+(withService?p.integration:0))} · {formatDay(p.previous!.until+term)} 重新评估</small>}<label>报价（美元）<input type="number" min="1" step="0.01" value={prices[p.id]??rate} onChange={e=>setPrices({...prices,[p.id]:e.target.value})}/></label><button data-testid="offer-engine" className="btn" onClick={()=>act({kind:'offer',id:p.id,fee:Math.round(Number(prices[p.id]??rate)*100),integrate:withService})}>{p.previous?'洽谈续签':'提交报价'}</button></>:p.device?<button className="btn btn-secondary" disabled={!!lab.build} onClick={()=>choose(p.device!.id,p.target)}>选研匹配能力</button>:<p>暂未有可兼容设备</p>}
     </article>
    })}</div>
   </section>}
  </div>}
  {view==='market'&&<section className="panel stack-market"><h2>同行已发布工具</h2><p>购买的是具体设备的版本使用权。授权期内可立项，既有项目保留原始许可。</p><div className="eng-grid">{vendors.map(({p,v})=>{const already=lab.purchased.some(x=>x.seller===p.id&&x.until>day&&x.snapshot?.deviceId===v.deviceId);return <article key={p.id+v.deviceId}><small>{p.name}</small><h3>{v.label}</h3><p>{devices.find(d=>d.id===v.deviceId)?.label??v.deviceId} · {capNames(v.capabilities)}</p><button className="btn" disabled={already} onClick={()=>act({kind:'buy',id:p.id,deviceId:v.deviceId})}>{already?'已授权':'购买 '+formatMoney(marketRate(v.capabilities[0]!))}</button></article>})}</div>{!vendors.length&&<p>暂时没有已发布的工具，可以使用项目内基础方案或自研。</p>}{(canOperate(c,'game')||activeDepartments(c).some(d=>d.type==='game_production'))&&<button className="btn btn-secondary" onClick={()=>go('newProject')}>前往立项</button>}</section>}
  {view==='history'&&<div className="stack-engine-columns"><section className="panel"><h2>发布记录</h2>{lab.releases.map((r,i)=><p key={i}>v{i+1} · {capability(r.module)?.tech??r.module} · {devices.find(d=>d.id===r.deviceId)?.label??r.deviceId} · {formatDay(r.published)} · {formatMoney(r.cost)}</p>)}{!lab.releases.length&&<p>还没有发布版本。</p>}</section><section className="panel"><h2>合同记录</h2>{[...lab.deals].reverse().sort((a,b)=>Number(b.buyer===landing.id)-Number(a.buyer===landing.id)).map(d=>{
     const use=adopted.filter(p=>p.companyId===d.buyer&&p.createdAt>=d.start&&p.createdAt<d.until&&p.technicalPlan?.engine.id===d.snapshot?.id)
     const works=released.filter(g=>use.some(p=>p.id===g.sourceProjectId))
     const next=prospects.find(p=>p.id===d.buyer)
     const renewed=lab.deals.some(x=>x.buyer===d.buyer&&x.start>d.start)
     return <div key={d.buyer+d.start} className="decision-note"><b>{d.name} · v{d.version} · {formatMoney(d.fee)}</b>　{renewed?'已续签':d.until>day?'有效至 '+formatDay(d.until):'已到期'}
      <p>{capNames(d.snapshot?.capabilities??[d.focus])}　·　采用 {use.length} 项 · 上市 {works.length} 款</p>
      {works.length?'代表作《'+works[0]!.name+'》 · 评分 '+(score(works[0]!.reviewScore)):use.length?'客户在研《'+use[0]!.name+'》':!next?'客户已退出或暂无记录':next.device?.id!==d.snapshot?.deviceId?'当前目标设备不同。可准备移植版本。':'未见匹配立项，签约不代表立即采用。'}
      {!renewed&&next?.device&&<p><button className="folio-link" onClick={()=>{choose(next.device!.id,next.target);setTab('build')}}>{next.live?'查看下一项需求':'准备续约'} → {next.device.label}</button></p>}</div>
    })}{lab.purchased.map(d=><p key={d.seller+d.start}>{d.snapshot?.label??d.name} · 采购 {formatMoney(d.fee)} · {formatDay(d.until)} 到期</p>)}</section></div>}
 </div>
}
