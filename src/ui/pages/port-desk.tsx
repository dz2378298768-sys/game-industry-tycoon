import {recovery,portHistory} from '@content/business-review'
import {tradeUnit} from '@content/audience-economy'
import {buildDemandScopesForDay,platformAvailability} from '@content/c1-content'
import {audienceProfile} from '@content/audience-economy'
import {productMarketIds} from '@content/distribution'
import {portBase,portQuote,portTargets,portedPlatformsOf} from '@content/ports'
import {deviceTargets} from '@content/platform-tech'
import {content} from '@infrastructure/loading/content-loader'
import {formatDay,formatMoney,useGameStore} from '@ui/state/game-store'
import type {Product} from '@domain/entities/product'

/** 3.14 多平台发行：把已上市作品付费移植到其他仍在运营的设备，到期后同一作品在新平台继续销售。 */
export function PortDesk({product}:{product:Product}){
 const store=useGameStore()
 const {company,dayIndex,projects}=store
 if(!company)return null
 const platformName=(id:string)=>content.platforms.find(p=>p.id===id)?.displayNameZh??id
 const versions=portedPlatformsOf(product)
 const pending=(company.ports??[]).filter(job=>job.productId===product.id)
 const project=projects.find(p=>p.id===product.sourceProjectId&&p.companyId===product.companyId)
 const base=portBase(product,project)
 const cash=store.financial?.availableCashCents??0
 const devices=deviceTargets(dayIndex,company.startingMarketId,company)
 const targets=portTargets(product,devices,dayIndex)
 const markets=productMarketIds(product)??Object.keys(product.awarenessByMarket??{})
 const fallbackMarkets=markets.length?markets:[company.startingMarketId??'north_america']
 const audienceOf=(bucket:string)=>{
   const scopes=buildDemandScopesForDay({dayIndex,platformIds:[bucket],marketIds:fallbackMarkets,segmentIds:product.audienceSegmentIds})
   return Math.round(scopes.reduce((sum,scope)=>sum+audienceProfile(scope,dayIndex).active,0))
 }
 const retired=product.status!=='active'||product.lifecycleStage==='retired'
 return <section className="panel port-desk" data-testid="port-desk">
  <h3>移植到其他平台</h3>
  <p className="muted">原版继续销售。新版本独立定价，商店须支持目标设备。只列可直接发行且未覆盖的平台，同平台机型合并。</p>
  {(versions.length>1||versions.some(v=>v.ported))&&<div data-testid="platform-versions">
   <b>已上市平台</b>
   {versions.map(v=><p key={v.platformId} data-testid={'platform-version-'+v.platformId}>
    {v.ported?'移植版 · ':'首发 · '}{v.deviceLabel||platformName(v.platformId)}　{v.ported?'移植上线':'上市'} {formatDay(v.launchDay)}{v.ported&&v.costCents?` · 适配费 ${formatMoney(v.costCents)}`:''}
    {v.ported&&<small>　{(()=>{const a=recovery(product,v.platformId,v.costCents);return '到账 '+formatMoney(a.net)+' · '+(a.gap>=0?'已覆盖适配费，结余 ':a.reason==='尚无成交'?'尚无成交，待回收 ':a.reason+' ')+formatMoney(Math.abs(a.gap))})()}</small>}
   </p>)}
  </div>}
  {pending.map(job=><p key={job.id} data-testid="port-pending">
   <b>正在移植到 {job.deviceLabel}</b> · 已付 {formatMoney(job.costCents)} · 预计 {formatDay(job.readyDay)} 上线（还剩 {Math.max(0,job.readyDay-dayIndex)} 天）
  </p>)}
  {retired?<p>已停售的作品不再移植。</p>
   :product.technicalPlan?.consoleOwner?<p>自有主机独占作品只在本机销售，不移植到其他设备。</p>
   :targets.length===0?<p>当前没有可适配的其他平台。</p>
   :<div className="port-rows">{targets.map(target=>{
     const quote=portQuote({product,target,day:dayIndex,baseCostCents:base.costCents,baseDays:base.days})
     const past=portHistory(store.products,product,target.bucket,dayIndex)
     const raw=portQuote({product:{genreId:product.genreId,audienceSegmentIds:product.audienceSegmentIds},target,day:dayIndex,baseCostCents:base.costCents,baseDays:base.days})
     const retiring=platformAvailability(target.bucket,quote.readyDay)<=0
     const busy=pending.length>0
     const poor=cash<quote.costCents
     const audience=audienceOf(target.bucket)
     const label=busy?'先完成当前移植':retiring?'完工前退市':poor?'可用现金不足':'移植 · '+formatMoney(quote.costCents)
     return <div className="port-row" key={target.bucket} data-testid={'port-target-'+target.bucket}>
       <div>
         <b>{target.label}</b><small> · {platformName(target.bucket)} · 约 {audience.toLocaleString()} 名活跃玩家</small>
         <p>{quote.days} 天 · 适配费 {formatMoney(quote.costCents)} · 预计 {formatDay(quote.readyDay)} 上线 · 新平台默认定价 {formatMoney(quote.priceCents)}{quote.efficient?' · 工具链实际节省 '+formatMoney(raw.costCents-quote.costCents)+' / '+(raw.days-quote.days)+' 天':''}{retiring?' · 这台设备会在完工前退市':''}</p>
         {quote.priceCents>0&&<small>按标价至少需 {Math.ceil(quote.costCents/quote.priceCents).toLocaleString()} {tradeUnit(target.bucket)} 才能覆盖适配费，分成和退款会提高门槛。</small>}
         {past.last&&<p className="port-history" data-testid={'port-history-'+target.bucket}>同类型移植到该平台，最近 {past.total} 款中 {past.paid} 款靠首月订单收回适配费。上次《{past.last.name}》{past.last.margin>=0?'结余 ':'还差 '}{formatMoney(Math.abs(past.last.margin))}（扣已退订单）。</p>}
       </div>
       <button className="btn btn-small" data-testid={'port-start-'+target.bucket} disabled={busy||poor||retiring} onClick={()=>store.portProduct(product.id,target.bucket)}>{label}</button>
     </div>
   })}</div>}
 </section>
}
