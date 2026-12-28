import {StudioLab} from './studio-lab'
import type {Product} from '@domain/entities/product'
import { useGameStore, t } from '@ui/state/game-store'
import { Jacket,brief,revised } from './game-jacket'
import { Reactions } from './studio-shelf'
import { themeOf } from '@content/theme-market'
import { developmentBaselineCents,quoteDevelopment } from '@simulation/systems/development-plan'
import { resolveReleaseDesign, getReleaseDesignLabels, DESIGN_SLOTS } from '@content/release-design'

const cash=(c:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(c/100)
type Go=(route:string,id?:string)=>void
export function SalesStory({game:g,go,platform,region,cost}:{game:Product;go:Go;platform:string;region:string;cost:number}) {
  const store=useGameStore()
  const age=store.dayIndex-g.launchDay
  const rows=g.salesByPeriod
  const first=rows.filter(r=>r.dayIndex===g.launchDay+1).reduce((a,r)=>a+r.grossUnits,0)
  const units=rows.reduce((a,r)=>a+r.grossUnits,0)
  const gross=rows.reduce((a,r)=>a+r.grossRevenueCents,0)
  const fees=rows.reduce((a,r)=>a+r.platformFeeCents,0)
  const refunds=-store.transactions.filter(x=>(x.category==='customer_refund'||(x.category==='platform_fee'&&x.amountCents>0))&&x.referenceId===g.id).reduce((a,x)=>a+x.amountCents,0)
  const net=gross-fees-refunds
  const profit=net-cost
  const days=Array.from({length:Math.min(14,age)},(_,i)=>{
    const day=store.dayIndex-Math.min(14,age)+1+i
    return {day:day-g.launchDay,units:rows.filter(r=>r.dayIndex===day).reduce((a,r)=>a+r.grossUnits,0)}
  })
  const peak=Math.max(1,...days.map(d=>d.units))
  const recent=days.slice(-7).reduce((sum,d)=>sum+d.units,0)
  const prior=days.slice(0,7).reduce((sum,d)=>sum+d.units,0)
  const estimate=g.openingForecast
  const weeklyNet=rows.filter(r=>r.dayIndex>store.dayIndex-7).reduce((a,r)=>a+r.netSalesRevenueCents,0)+store.transactions.filter(x=>(x.category==='customer_refund'||(x.category==='platform_fee'&&x.amountCents>0))&&x.referenceId===g.id&&x.day>store.dayIndex-7).reduce((a,x)=>a+x.amountCents,0)
  const milestone=[1000000,100000,10000,1000].find(m=>units>=m)
  const earned=profit>=0 && profit<weeklyNet
  const news=earned?'开发费已收回！这款游戏开始为你赚钱了。':milestone && units-recent<milestone?'销量突破 '+milestone.toLocaleString()+' 份！':age>=14 && recent<prior?'销量开始回落，旧作仍在销售。':age===7?'首周结束，看看离回本还有多远。':''
  const verdict=!estimate?'':first<estimate.low?'低于预期':first>estimate.high?'超出预期':'符合预期'
  const newOptions=revised(g.genreId,g.designOptionIds)
  const labels=getReleaseDesignLabels(g.genreId,'zh-CN')
  const changed=DESIGN_SLOTS.flatMap((key,i)=>newOptions[i]===g.designOptionIds?.[i]?[]:[labels?.[key][newOptions[i]?.endsWith('advanced')?1:0]]).filter(x=>x && x!=='无')
  const next=resolveReleaseDesign(g.genreId,newOptions)
  const idea=brief(g.genreId,g.themeId??'robots',newOptions)
  const plan=next && quoteDevelopment(next.workloadMultiplier)
  const active=store.projects.find(p=>!['LAUNCHED','CANCELLED'].includes(p.phase))
  const parent=store.products.find(p=>p.id===g.predecessorProductId)
  const parentFirst=parent?.salesByPeriod.filter(r=>r.dayIndex===parent.launchDay+1).reduce((s,r)=>s+r.grossUnits,0)
  const advance=(n:number)=>{store.setSpeed('paused');store.advanceDays(n)}
  return <article className="play-page folio" data-testid="launch-report">
    <div className="headline">
      <Jacket id={g.themeId} title={g.name}/>
      <section aria-live="polite">
        <small>{age===1?'发售成功　/　首日快报':'发售第 '+age+' 天'}　·　{region}　·　{platform}　·　{cash(g.launchPriceCents??0)}</small>
        <h2>《{g.name}》{age===1?'首日卖出':'累计卖出'} {units.toLocaleString()} 份</h2>
        <div>首日销量 {first.toLocaleString()} 份{estimate && '，预计 '+estimate.low+'–'+estimate.high+' 份，'+verdict+'。'}</div>
        {parentFirst!==undefined && <b>比《{parent?.name}》首日{first===parentFirst?'持平':(first>parentFirst?'多卖':'少卖')+Math.abs(first-parentFirst).toLocaleString()+' 份'}</b>}
        <p>{units===0?'暂时没有成交。':estimate && estimate.competitors>0?'同期有 '+estimate.competitors+' 款竞品在争夺这群玩家。':''}
        {g.reception?.fit?'这群玩家喜欢'+themeOf(g.themeId)?.name+'和'+idea.label.split(' · ')[1]+'的搭配。':''}
        {g.reception?.repeat?'续作照搬了上一款的玩法，削弱了购买意愿。':g.reception?.wave && g.reception.wave<0?'当地对这个题材的兴趣正在降温。':''}</p>
      </section>
    </div>
    <StudioLab release={g} go={go}/>
    <div className="workbench">
      <section>
        {news && <div className="headline-news">{news}</div>}
        <h3>{age===1?'首日收回了多少开发费？':'卖到今天，回本了吗？'}</h3>
        <div className="big-figure">{profit>=0?'已赚 '+cash(profit):'还差 '+cash(-profit)+' 回本'}</div>
        <progress value={Math.min(cost,Math.max(0,net))} max={cost||1}/>
        <p>到手 {cash(net)}　/　开发费 {cash(cost)}</p>
        {age>1 && <><div className="sales-bars">{days.map(d=><div key={d.day} title={'第'+d.day+'天售出'+d.units+'份'}><i style={{height:Math.round(d.units/peak*58)+'px'}}/>{d.day}</div>)}</div>
        <small>横轴为发售后的天数。近 {Math.min(7,age)} 天卖出 {recent.toLocaleString()} 份{age>=14?'，前一周卖出 '+prior.toLocaleString()+' 份。':''}</small></>}
        <br/><button className="btn" onClick={()=>advance(age<7?7-age:7)}>{age<7?'看首周成绩（推进 '+(7-age)+' 天）':'再看一周（推进 7 天）'}</button>
        <details><summary>查看分成、退款和作品评分</summary>
          <p>销售额 {cash(gross)}，平台收取 {cash(fees)}，已退款 {cash(refunds)}。工资和租金在公司财务中单独计算。</p>
          {g.qualityProfile && (['gameplay','technical','content','art','innovation'] as const).map(key=><span key={key}>{t('project.quality.'+key)} {Math.round(g.qualityProfile[key])}　</span>)}
          <p><button className="folio-link" onClick={()=>go('finance')}>查看公司财务 →</button></p>
        </details>
      </section>
      <aside>
        {units>0 && <Reactions game={g}/>}
        {active?<button className="btn" onClick={()=>go('projectDetail',active.id)}>回到《{active.name}》</button>:<>
          {store.company?.studioEstablished===false && profit>0 && store.game?.canEstablishStudio() && <div><h3>你可以成立工作室了</h3><button className="btn" onClick={()=>go('overview')}>回工作室看看 →</button></div>}
          <h3>下一款，想换个什么玩法？</h3>
          {plan && <><p>续作能继承前作的知名度。{changed.length?'试试加入「'+changed.join('」和「')+'」。':'试试把玩法改得更简单。'}</p>
          <button className="btn" onClick={()=>go('sequel',g.id)}>看看续作方案 · {cash(developmentBaselineCents(plan))}</button></>}
          <button className="folio-link" onClick={()=>go('newProject')}>换个题材，挑一个新点子 →</button>
          <small>打开方案不会扣钱。旧作会继续销售。</small>
        </>}
      </aside>
    </div>
  </article>
}
