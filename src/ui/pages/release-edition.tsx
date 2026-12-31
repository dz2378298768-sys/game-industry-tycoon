import {marketRateFor} from '@content/distribution'
import {tradeText,received,portExpenses} from '@content/edition-ledger'
import {Signature} from './signature'
import {Keepsake,Observation} from './storyboard'
import {openingUnits,weekEnd} from '@content/industry-history'
import regions from '@content/market_regions.json'
import {hybrid} from '@content/industry-history'
import {useEffect,useState,useLayoutEffect,useRef} from 'react'
import type {Product} from '@domain/entities/product'
import {launchView,preference,responseGroups,reviewAxes,wordOfMouth,labelsFor} from '@content/product-critics'
import {tradeUnit} from '@content/audience-economy'
import {useGameStore,formatDay,t} from '@ui/state/game-store'

import {proceeds} from '@content/following'
import {decisionLabel} from '@content/development-decisions'
import {priceAppeal} from '@content/price-appeal'
import {PARTNER_SHARE} from '@content/distribution'
import {portedPlatformsOf} from '@content/ports'
import {PlayJournal} from './play-journal'
import {creativeChoices,compareTrail,sameRelease} from '@content/creative-trail'
import {FollowingDesk} from './following-desk'
import {Jacket} from './game-jacket'
import {Signals} from './studio-shelf'
import {StudioLab} from './studio-lab'
import {paths,workOf,gameFit} from '@content/house'
import {unitsOf} from '@content/theme-market'
import {content} from '@infrastructure/loading/content-loader'
import {Chronicle} from './studio-history'
import './edition.css'

type Go=(route:string,id?:string)=>void
const cash=(n:number)=>(n/100).toLocaleString('en-US',{style:'currency',currency:'USD'})
const print=(n:number)=>n.toLocaleString('en-US')
function Press({g}:{g:Product}){
 const press=g.press
 if(!press||g.reviewScore==null)return <p>这部旧作没有保存上市时的评测。历史销量和收入仍可查看。</p>
 return <section className="press-sheet" data-testid="press">
  <div className="seal"><small>媒体评分</small><strong>{(g.reviewScore/10).toFixed(1)}</strong><span>满分 10 · {press.reviews.length} 家</span></div>
  <div>{press.reviews.map(r=><div key={r.paper} className="press-row"><b>{r.paper}　{(r.score/10).toFixed(1)}</b><span>{r.line}</span></div>)}
  <details><summary>媒体看重什么？</summary><div className="press-axes">{press.values.map((v,i)=><span key={i}>{reviewAxes[i]} {(v/10).toFixed(1)}</span>)}</div>
  <p>各家侧重不同，按各家评分取平均。{press.peerCount?'同期参照了上市前两年内的 '+press.peerCount+' 部同类作品。':'暂无近期同类参照，使用基础水准。'}评测保留上市当天的判断。</p></details></div>
 </section>
}

export function ReleaseEdition({g,go,recap:reviewPage=false}:{g:Product;go:Go;recap?:boolean}){
 const [expandedId,setExpandedId]=useState<string>()
 const [reportView,setReportView]=useState<'sales'|'press'|'plan'|'archive'>(reviewPage?'plan':'sales')
 const planning=useRef<HTMLElement>(null)
 const recap=reviewPage||expandedId===g.id
 useLayoutEffect(()=>{
   if(reviewPage||!recap||!planning.current)return
   const panel=planning.current
   panel.focus({preventScroll:true})
   // The planning tab is visible; focus it without moving the game viewport.
 },[reviewPage,recap,g.id])
 const store=useGameStore()
 const {game,dayIndex,transactions,company}=store
 const age=dayIndex-g.launchDay
 const rows=g.salesByPeriod
 const category=hybrid(g)
 const responses=game?.world.products.filter(x=>x.inspirationId===g.id)??[]
 const imitators=game?.world.projects.filter(x=>x.inspirationId===g.id&&!['LAUNCHED','CANCELLED'].includes(x.phase))??[]
 const candidates=game?.world.companies.filter(x=>x.id!==g.companyId&&x.status==='active'&&g.techId&&x.technologies?.includes(g.techId))??[]
 const unit=!g.press?'笔（旧版）':tradeUnit(g.supportedPlatformIds[0]??'')
 const total=unitsOf(g)
 const project=store.projects.find(x=>x.id===g.sourceProjectId)
 const improvement=company?.innovations?.find(x=>x.business==='game'&&x.target===g.id)?.cost??0
 const ports=portExpenses(g,company?.ports)
 const mixed=new Set(g.supportedPlatformIds.map(tradeUnit)).size>1
 const cost=project?project.budgetSpentCents+improvement+ports:undefined
 const turnover=rows.reduce((s,r)=>s+r.grossRevenueCents,0)
 const fees=rows.reduce((s,r)=>s+r.platformFeeCents,0)
 const refunds=-transactions.filter(x=>(x.category==='customer_refund'||(x.category==='platform_fee'&&x.amountCents>0))&&x.referenceId===g.id).reduce((s,x)=>s+x.amountCents,0)
 const net=turnover-fees-refunds
 const profit=cost==null?undefined:net-cost
 const segments=responseGroups(g)
 const audience=wordOfMouth(g)
 const first=openingUnits(g,1)
 const forecast=g.openingForecast
 const verdict=!forecast?'':first<forecast.low?'低于预期':first>forecast.high?'超出预期':'落在预期内'
 const status=game?.getOpeningTutorialProgress()
 const active=store.projects.find(p=>!['LAUNCHED','CANCELLED'].includes(p.phase))
 const platform=content.platforms.find(p=>p.id===g.supportedPlatformIds[0])
 const recent=Array.from({length:Math.min(14,age)},(_,i)=>{
   const day=Math.max(1,age-13)+i
   return {day,units:rows.reduce((s,r)=>r.dayIndex===g.launchDay+day?s+(mixed?r.grossRevenueCents:r.grossUnits):s,0)}
 })
 const peak=Math.max(1,...recent.map(d=>d.units))
 const parent=store.products.find(x=>x.id===g.predecessorProductId)
 const style=company&&workOf(company,'game',g.id)
 const parentFirst=parent?openingUnits(parent,1):undefined
 const player=company?.openingScenario
 const rank=game?.world.products.filter(p=>(p.id===g.id||p.companyId!==g.companyId)&&p.genreId===g.genreId&&p.technicalPlan?.deviceId===g.technicalPlan?.deviceId&&!!p.press===!!g.press&&p.supportedPlatformIds.includes(g.supportedPlatformIds[0]!)&&p.salesByPeriod.some(r=>r.platformId===g.supportedPlatformIds[0]&&r.marketId===g.launchMarketId&&r.dayIndex>dayIndex-7)).map(p=>({id:p.id,units:p.salesByPeriod.reduce((s,r)=>r.platformId===g.supportedPlatformIds[0]&&r.marketId===g.launchMarketId&&r.dayIndex>dayIndex-7?s+r.grossUnits:s,0)})).filter(p=>p.units>0).sort((a,b)=>b.units-a.units)??[]
 const pos=rank.findIndex(p=>p.id===g.id)+1
 useEffect(()=>{document.querySelector('.content-area')?.scrollTo?.(0,0)},[g.id,age===0])
 const rev=company?.lastReviewId
 useEffect(()=>{
   if(recap && age>0 && game && rev!==g.id){game.readReport(g.id);store.refresh()}
 },[recap,game,age,rev,g.id,store.refresh])
 const advance=(days:number)=>{store.setSpeed('paused');store.advanceDays(days)}
 const labels=labelsFor(g.genreId,g.designOptionIds)
 const sample=launchView(g,dayIndex)
 const reactions=responseGroups(sample).sort((x,y)=>y.count-x.count)
 const lead=reactions[0]
 const ideas=reportView==='plan'?creativeChoices(g,dayIndex,store.products):[]
 const key=age>=7?7:1
 const trail=reportView==='plan'&&g.sceneVersion===2?compareTrail(g,store.products,dayIndex):undefined
 const comparable=!!parent&&sameRelease(g,parent)&&parent.launchPriceCents===g.launchPriceCents
 const previousSample=parent?.launchSamples?.[key]&&parent?launchView(parent,parent.launchDay+key):undefined
 const oldOpinion=previousSample&&wordOfMouth(previousSample)
 const opinion=wordOfMouth(sample)
 const margin=reportView==='plan'&&project?proceeds([g],g.companyId,g.launchDay+key,key).studio-project.budgetSpentCents:undefined
 const stamp=sample!==g?(key===7?'首周':'首日初步'):'累计'
 const recognized=reportView==='plan'&&parent&&comparable&&parent.sceneVersion===2&&g.sceneVersion===2&&parent.genreId===g.genreId&&parent.designOptionIds?.[0]===g.designOptionIds?.[0]&&
    reactions.find(row=>row.count>=30&&preference(g,row.id,0).direction===1&&responseGroups(launchView(parent,parent.launchDay+key)).some(old=>old.key===row.key&&old.count>=30&&preference(parent,old.id,0).direction===1))
 const propose=(options:string[],reason?:string)=>{
   if(!company||active)return
   if(company.nextConcept&&company.nextConcept.options.join()!==options.join()&&!window.confirm('替换上次试选的方案？手动保留的构思不会被改动。'))return
   game?.readReport(g.id)
   const evidence=age<7?'首日构思 · 待首周验证':lead?'首周 '+lead.name+' '+print(lead.count)+' '+unit:'首周缺少反馈'
   if(game?.saveConcept(g.id,options,reason,evidence)){store.refresh();go('sequel',g.id)}
 }
 const rival=game?.world.products.filter(t=>t.genreId===g.genreId&&openingUnits(t)>0&&openingUnits(g)>0&&t.companyId!==g.companyId&&t.launchMarketId===g.launchMarketId&&
  (t.technicalPlan?.deviceId??t.supportedPlatformIds[0])===(g.technicalPlan?.deviceId??g.supportedPlatformIds[0])&&
  Math.abs(t.launchDay-g.launchDay)<=90&&dayIndex>=weekEnd(t)&&tradeUnit(t.supportedPlatformIds[0]??'')===unit)
 .sort((a,b)=>Math.abs(a.launchDay-g.launchDay)-Math.abs(b.launchDay-g.launchDay))[0]
 const payback=cost&&net>0?Math.floor(net/cost*100):0
 const backUnits=!mixed&&profit!==undefined&&profit<0&&net>0?Math.ceil(-profit*total/net):0
 const delay=age<7?7-age:7
 const releaseMarkets=g.releaseMarkets?.length?g.releaseMarkets:(g.launchMarketId?[{marketId:g.launchMarketId,channel:'own' as const,rate:g.partnerRate??0}]:[])
 const marketName=(id:string)=>regions.find(r=>r.id===id)?.displayNameZh??id
 const platformName=(id:string)=>content.platforms.find(p=>p.id===id)?.displayNameZh??id
 const platformVersions=portedPlatformsOf(g)
 const platformLabel=platformVersions.length>1?platformVersions.map(v=>v.deviceLabel||platformName(v.platformId)).join(' / '):(g.technicalPlan?.deviceLabel??platform?.displayNameZh)
 const regionLabel=releaseMarkets.map(m=>marketName(m.marketId)).join(' / ')
 const hasPartner=releaseMarkets.some(m=>m.channel==='partner')
 return <article className="folio issue" data-planning={recap&&reportView==='plan'} data-testid="launch-report">
  <header className="issue-head">
    <Jacket id={g.themeId} title={g.name}/>
    <div><small>{recap?'经营复盘':age===0?'首发特刊':age===1?'首日快报':'发售第 '+age+' 天'}　 /　{formatDay(g.launchDay)}　·　{platformLabel}　·　{regionLabel}　·　{mixed?'首发 ':''}{cash(g.launchPriceCents??0)} / {unit}</small>
    <h1>《{g.name}》</h1><Signature kind="game" target={g.id}/>
    <p>{labels.filter(x=>x!=='无').join('　·　')}{g.technicalPlan?' · '+g.technicalPlan.engine.label:''}</p></div>
  </header>
  {g.technicalPlan&&<p>{g.technicalPlan.networkLabel??g.technicalPlan.channelLabel} · {g.publisher?g.publisher.name+' 代理发行，累计分成 '+cash(g.salesByPeriod.filter(r=>r.dayIndex<=g.publisher!.until).reduce((a,r)=>a+Math.floor(r.grossRevenueCents*g.publisher!.rate),0)):releaseMarkets.length>1||hasPartner?releaseMarkets.map(m=>marketName(m.marketId)+' '+(m.channel==='own'?'自有渠道':m.channel==='partner'?'当地发行商 '+Math.round(PARTNER_SHARE*100)+'%':'签约发行')).join(' / '):((g.partnerRate??0)>g.technicalPlan.channelRate?'当地代理':'自主发行')}</p>}
  {!age&&<Press g={g}/>}
  {project?.developmentPlan?.direction&&<p>自创模式 · {project?.developmentPlan?.direction==='open'?'测试时保留自由设定，评测更能体现创新。':'测试时加入预设，上手体验体现在玩法评价中。'}</p>}
  {dayIndex>=weekEnd(g)&&<p>上市首周 {print(openingUnits(g))} {unit}
  {age>=30&&'　·　首月（30 天） '+tradeText(rows.filter(r=>r.dayIndex<=g.launchDay+30),unit)}</p>}
  {!age && <section className="issue-cta"><div>作品已上市。等第一批顾客体验后，再看销量和口碑。</div><button className="btn" onClick={()=>advance(1)}>查看首日成绩 · 推进 1 天</button></section>}
  {age>0 && <>
  <div className="issue-totals">
   <section><small>媒体评分</small><strong>{g.reviewScore==null?'—':(g.reviewScore/10).toFixed(1)+' / 10'}</strong><small>上市评测</small></section>
   <section><small>{age===1?'首日成交':'累计成交'}</small><strong>{mixed?tradeText(rows,unit):print(total)+' '+unit}</strong><small>{pos&&rank.length>1?'近七天同区同设备同类第 '+pos+' / '+rank.length+' 名':pos?'暂无同类排名对照':'近期暂无成交'}</small></section>
   <section><small>购买者口碑 · 模拟</small><strong>{audience===undefined?'暂无样本':audience+' / 100'}</strong><small>{mixed?'按成交记录加权，非独立人数':unit==='局'?'按付费局次加权':'按各群体成交份数加权'}</small></section>
   <section><small>{profit==null?'累计到账':profit>=0?ports?'扣除移植费后结余':improvement?'已收回开发与改进费，结余':'已收回开发费，结余':'距离回本还差'}</small><strong>{cash(Math.abs(profit??net))}</strong><small>{backUnits?'已回收 '+payback+'% · 按平均净到账还需约 '+print(backUnits)+' '+unit:'不含全公司固定开销'}</small></section>
  </div>
  <div className="dashboard-tabs report-tabs" role="group" aria-label="作品报告">
    {([['sales','销售与口碑'],['press','媒体评价'],['plan','经营复盘'],['archive','制作与产业档案']] as const).map(([id,label])=><button key={id} aria-pressed={reportView===id} onClick={()=>{setReportView(id);if(id==='plan')setExpandedId(g.id)}}>{label}</button>)}
  </div>
  {reportView==='press'&&<Press g={g}/>}
  {reportView==='sales'&&<div className="spread report-sales"><section>
    {age>1&&<div className="sales-bars">{recent.map(d=><div key={d.day} title={mixed?cash(d.units):print(d.units)+unit}><i style={{height:Math.round(d.units/peak*54)+'px'}}/>{d.day}</div>)}</div>}
    <h3>市场怎样回应了你的选择？{mixed&&<small>日走势按销售额</small>}</h3>
    <p>首日 {print(first)} {unit}{forecast?'，预计 '+print(forecast.low)+'–'+print(forecast.high)+' '+unit+'，'+verdict+'。':''}
    {parentFirst!==undefined&&parent && comparable&& !!parent.press===!!g.press && tradeUnit(parent.supportedPlatformIds[0]!)===unit?'前作首日 '+print(parentFirst)+' '+unit+'（'+(first>parentFirst?'多 '+print(first-parentFirst):first<parentFirst?'少 '+print(parentFirst-first):'持平')+'）。':''}</p>
    {releaseMarkets.length>1&&<div className="market-split" data-testid="market-split">
      <b>分市场成交</b>
      {releaseMarkets.map(m=>{
        const rowsOf=rows.filter(r=>r.marketId===m.marketId)

        const revenue=rowsOf.reduce((s,r)=>s+r.grossRevenueCents,0)
        return <p key={m.marketId}>{marketName(m.marketId)} · {m.channel==='own'?'自有渠道':m.channel==='partner'?'代理 '+Math.round(PARTNER_SHARE*100)+'%':'签约发行商'} · {tradeText(rowsOf,unit)} · 流水 {cash(revenue)} · 到账 {cash(received(rowsOf))}
          {platformVersions.map(v=>{
            const sold=rowsOf.filter(x=>x.platformId===v.platformId)
            if(!sold.length)return null
            const rate=marketRateFor(g,m.marketId,v.platformId)??0
            const extra=Math.max(0,rate-(m.channel==='partner'?PARTNER_SHARE:0))
            return <small key={v.platformId} style={{display:'block'}}>{v.deviceLabel||platformName(v.platformId)} · 额外渠道 {Math.round(extra*100)}% · 各项分成合计 {cash(sold.reduce((n,x)=>n+x.platformFeeCents,0))}</small>
          })}</p>
      })}
    </div>}
    {platformVersions.length>1&&<div className="platform-split" data-testid="platform-split">
      <b>分平台成交</b>
      {platformVersions.map(v=>{
        const rowsOf=rows.filter(r=>r.platformId===v.platformId)
        const units=rowsOf.reduce((s,r)=>s+r.grossUnits,0)
        const revenue=rowsOf.reduce((s,r)=>s+r.grossRevenueCents,0)
        return <p key={v.platformId}>{v.ported?'移植版 · ':''}{v.deviceLabel||platformName(v.platformId)} · {cash(g.platformPricesCents?.[v.platformId]??g.launchPriceCents??0)} / {tradeUnit(v.platformId)} · {v.ported?'移植上线':'上市'} {formatDay(v.launchDay)} · {print(units)} {tradeUnit(v.platformId)} · 销售额 {cash(revenue)} · 到账 {cash(received(rowsOf))} · {v.ported?'适配费':'原版开发费'} {cash(v.ported?v.costCents:project?.budgetSpentCents??0)} · {v.ported?'移植':'原版'}结余 {cash(received(rowsOf)-(v.ported?v.costCents:project?.budgetSpentCents??0))}</p>
      })}
    </div>}
    {segments.map(s=><p key={s.key}><b>{(mixed||releaseMarkets.length>1)&&marketName(s.key.split(':')[0]??'')+' · '}{s.name} · {print(s.count)} {mixed?tradeUnit(s.key.split(':')[1]??''):unit} · {s.satisfaction} 分</b>{age>=7&&s.count>=30&&<><br/>{s.comment}</>}</p>)}
    {!segments.length&&<p>{total?'这部旧作缺少分群反馈。':'还没有购买记录，暂时无法判断口碑。'}</p>}
    {forecast&&<p>{forecast.competitors?'上市时有 '+forecast.competitors+' 款竞品争夺目标受众。':'上市时未发现直接竞品。'}{g.reception?.repeat?(g.reception.repeat===5?'两代内再次使用这套设计，玩家感到重复。':g.reception.repeat===12?'与前作完全相同，重复感降低了购买意愿。':'核心玩法和题材沿用前作，部分玩家觉得变化不够。'):''}{g.reception?.fatigue?'相似题材密集，市场出现疲劳。':''}</p>}
    {style&&<p>{paths.game[style.choice]![2]} · {gameFit(g,style.choice,parent)?(g.reviewScore??0)<60?'玩法符合期待，媒体评价未过关。':'玩法符合期待，目标受众更容易注意到这款游戏。':'与招牌玩法不符，目标受众的兴趣下降。'}{style.met===undefined?'上市 90 天后结算口碑。':style.met?'这款作品提升了企业口碑。':'本期未达标。'}</p>}
    {g.reception&&<details><summary>查看市场影响因素</summary><Signals response={g.reception}/></details>}

    <button className="btn btn-secondary" onClick={()=>advance(delay)}>{age<7?'看首周成绩':'再看一周'}（推进 {delay} 天）</button>
  {<div className="issue-cta"><b>{active?'继续推进《'+active.name+'》':age<7?'现在试改一项，或等首周再决定':'保留这次的经验，决定下一作'}</b>
    {<button className="btn" onClick={()=>active?go('projectDetail',active.id):(setExpandedId(g.id),setReportView('plan'))}>{active?'回到在研项目':age<7?'现在构思下一作':'经营复盘 · 规划下一作'}</button>}</div>}
  </section>
  <section><h3>从销售到公司现金　<button className="folio-link" onClick={()=>go('finance')}>查公司收支 →</button></h3>
  {([['销售额',turnover],[g.partnerRate||g.publisher||hasPartner?'渠道与发行分成':'平台分成',-fees],['退款净支出',-refunds],['作品到账',net],[improvement?'开发与改进费':'开发费',cost==null?undefined:ports-cost],...(ports?[['已付移植费（含在途）',-ports] as const]:[]),['公司账上现金',company?.cashBalanceCents]] as const).map(([label,v])=><div key={label} className="issue-sum"><span>{label}</span><b>{v==null?'未记录':cash(v)}</b></div>)}
  <p>作品收益未扣公司固定开支、研究和渠道建设费。{age>=7&&g.audienceImpact!==undefined?'首周曝光带来 '+g.audienceImpact+' 点品牌知名度。':''}</p>
  {age>=7&&<div data-testid="price-appeal"><b>{priceAppeal(g).willing}</b><p>{priceAppeal(g).note}</p><small>按定价、品质与差异化的分群模型推演，不是逐笔成交归因。</small></div>}
  </section></div>}
  {recap && reportView==='plan' && <div className="report-planning-grid"><section className="planning" ref={planning} tabIndex={-1} aria-label="规划下一作">
    {g.sceneVersion===2&&<div className="story309" data-testid="reaction">
     <b>{company?.notebook?.entries[g.sourceProjectId]?.question??'买家喜欢这次的改变吗？'}</b>
     {lead?<>{reactions.map(row=><div key={row.key}><strong>{stamp} · {row.name}　{print(row.count)} {unit}</strong>　{age>=7?row.comment:Math.round(row.satisfaction)+' 分'+(row.count<30?'（不足 30 笔）':'')}</div>)}
     {age>=7&&recognized&&<div>系列特色 · {recognized.name}连续两作偏爱「{labels[0]}」。</div>}
     <small>{age<7?'这两条构思供你试改，首周再看买家偏好。':'按成交群体模拟偏好，不能单独解释销量。'}{parent&&parent.launchPriceCents!==g.launchPriceCents?'两作售价不同。':''}</small></>:<div>{!g.launchSamples?.[key]?'本期没有分群记录，不借用其他时段的反馈。':key===7?'首周没有成交，先查价格和渠道覆盖。':'首日没有成交。可先试改玩法，首周再看成交。'}</div>}
     <div>{parent&&<>系列对照 · {comparable?(key===7?'首周':'首日')+' '+print(openingUnits(parent,key))+' → '+print(openingUnits(g,key))+' '+unit:'发行条件或题材不同，分开看。'}
     {comparable&&oldOpinion!=null&&opinion!=null&&sample!==g?'　口碑 '+oldOpinion+' → '+opinion:''}　</>}
     {margin!=null&&<span title="同期作品实收减原开发费，不含固定开销和后续改进">{key===7?'首周':'首日'}{margin<0?'未收回 ':'结余 '}{cash(Math.abs(margin))}</span>}</div>
     {rival&&age>=7&&<div>同期同类 · 《{rival.name}》首周{print(openingUnits(rival))} {unit}，{openingUnits(rival)>openingUnits(g)?'领先你':openingUnits(rival)===openingUnits(g)?'双方差距':'落后你'} {print(Math.abs(openingUnits(rival)-openingUnits(g)))} {unit}</div>}
     {!active&&age>=1&&ideas.length>0&&<div className="ideas309">{ideas.map(x=><button type="button" key={x.slot} data-testid={'idea-'+x.slot} onClick={()=>propose(x.options,x.reason+' · '+x.cost)}>
       <small>{x.reason}</small><strong>{x.title} →</strong><span>{x.pitch}{x.pitch!==x.cost?' · '+x.cost:''}</span></button>)}</div>}
    </div>}
    <div className="continue308">
    {active&&<button className="btn" onClick={()=>go('projectDetail',active.id)}>回到《{active.name}》</button>}
    {age>=1&&<Keepsake p={g} active={!!active} go={go}/>}
    {store.products.filter(x=>x.companyId===g.companyId&&x.launchDay>=(company?.foundingDay??0)).length>=3&&<PlayJournal focus="game"/>}
    <FollowingDesk focus="game"  product={g.id}/>
    </div>
    {g.sceneVersion!==2&&<div className="decision-note">
    {(lead?<><b>{lead.name} · {print(lead.count)} {unit}</b>　{lead.comment}</>:'尚无成交样本，先核对发售市场、受众和价格。')}
    {dayIndex>=weekEnd(g)&&<p>首周 {print(openingUnits(g))} {unit} · {rival?'同区同设备首周对照 · 《'+rival.name+'》'+print(openingUnits(rival))+' '+unit+'。':'前后 90 天没有可比的同类对手。'}</p>}

    </div>}
    {age<7&&<button className="folio-link" onClick={()=>advance(delay)}>观察到首周 · 推进 {delay} 天（正常结算收支）</button>}
    <Observation p={g} prior={parent}/>
  </section><aside>
    {trail&&<section className="trail317" data-testid="series-trail">
      <b>{trail.rows.length===1?'首作手记':trail.rows.length===2?'续作试验':'近三作回看'}　·　{trail.period===7?'首周':'首日'}</b>
      {trail.rows.map(({work,change,score,count})=><div key={work.id}><strong>《{work.name}》</strong>
       <span className="trail-score">{score!=null?score+' 分':count?'样本少':'暂无评分'}</span><small>{change}</small></div>)}
      {trail.focus&&<small>{marketName(trail.focus.key.split(':')[0]!)} · {trail.focus.name} · 满 30 笔显示评分</small>}
      <p>{trail.verdict}</p>
    </section>}
    {g.decisionLog?.map(d=><div key={d.id} className="decision-recap" data-testid="decision-replay">
      <small>{decisionLabel(d.family)} · {formatDay(d.day)}</small>
      <b>{d.title}</b>
      <p>{d.outcome}</p>
    </div>)}

    {status&&!status.completed&&age>=7&&<div className="issue-cta"><span>{!status.hasReserve&&player!=='competition'?'预留近期还款后，需要至少 $6,000 可用现金。':!status.ready?'选择记为招牌，或在续作中保留构思。':'目标达成！可以继续经营这家公司。'}</span>
      {status.ready&&<button className="btn" onClick={()=>{if(store.completeOpeningTutorial())store.toast(t('opening.completed'),'success')}}>{t('opening.complete')}</button>}</div>}
  {company?.studioEstablished===false&&game?.canEstablishStudio()&&<button className="btn btn-secondary" onClick={()=>go('overview')}>可成立工作室 · 回总览</button>}
  <StudioLab release={g} go={go}/>
  </aside></div>}
  </>}
  {(!age||reportView==='archive')&&<details><summary>查看制作档案</summary><p>制作完成时的内部表现，供比较不同项目。</p>{g.qualityProfile&&(['gameplay','technical','content','art','innovation'] as const).map(key=><span key={key}>{t('project.quality.'+key)} {Math.round(g.qualityProfile[key])}　</span>)}</details>}
  {(!age||reportView==='archive')&&category&&<section><h3>产业影响 · {category}</h3>
  {responses.map(x=><p key={x.id}>《{x.name}》已经跟进了你的设计。</p>)}
  {imitators.map(x=><p key={x.id}>{game?.world.companies.find(c=>c.id===x.companyId)?.name} 正在尝试这一方向，尚未发行。</p>)}
  {!responses.length&&!imitators.length&&<p>{age>=365?'首年没有直接跟进记录。':!candidates.length?'目前没有其他在营公司掌握这项技术。':candidates.length+' 家同行掌握了相关技术。它们立项时会考虑类型、市场表现和同类竞争，目前未见直接跟进。'}</p>}</section>}
  {recap&&reportView==='archive'&&<Chronicle/>}
 </article>
}
