import {projectWork} from '@content/project-work'
import {deviceTargets,defaultDevice,STACK_VERSION,technicalPlan,baseSnapshot,stackQuality} from '@content/platform-tech'
import {tradeUnit} from '@content/audience-economy'
import {MARKET_PROFILE} from '@content/market-inputs'
import {hasTheme} from '@content/company-research'
import {allThemes,audienceFit,reception} from '@content/theme-market'
import { useState } from 'react'
import { useGameStore, formatDay, formatMoney } from '@ui/state/game-store'
import { content } from '@infrastructure/loading/content-loader'
import { availablePlatforms, availableSegments } from '@content/queries'
import { platformAvailability } from '@content/c1-content'
import { defaultDesignOptions, defaultDesignQuality, resolveReleaseDesign } from '@content/release-design'
import { pitches, signature } from '@content/creative-direction'
import { quoteDevelopment, developmentBaselineCents, estimateSoloReleaseQuality } from '@simulation/systems/development-plan'
import {PlatformReference} from './industry-desk'
import {ChannelDesk} from './channel-desk'
import regions from '@content/market_regions.json'

export function MarketIssue({go}:{go:(route:string,id?:string)=>void}) {
  const {game, company, dayIndex} = useGameStore()
  const themes=allThemes.filter(x=>hasTheme(x.id,company?.id??'',game?.world.products??[]))
  const platforms = availablePlatforms(dayIndex).filter(p=>p.platformType!=='pinball'&&platformAvailability(p.id,dayIndex)>0)
  const segments = availableSegments(dayIndex)
  const [themeId,setTheme]=useState('robots')
  const [p,setP] = useState('')
  const [s,setS] = useState('')
  const [feature,setFeature] = useState(false)
  const modern=company?.stackVersion===STACK_VERSION
  const devices=modern?deviceTargets(dayIndex,company?.startingMarketId,company??undefined):[]
  const [deviceId,setDevice]=useState('')
  const device=modern?devices.find(d=>d.id===deviceId)??defaultDevice(p||undefined,dayIndex,company?.startingMarketId):undefined
  const platform = platforms.find(x=>x.id===(device?.bucket??p)) ?? platforms[0]
  const segment = segments.find(x=>x.id===s) ?? segments[0]
  if (!platform || !segment || !game) return <p>当前没有可发行的市场。</p>
  const rivals = game.world.products.filter(x=>x.companyId!==company?.id && x.status==='active' && x.lifecycleStage!=='retired' &&
    x.launchDay<=dayIndex && (!x.launchMarketId || x.launchMarketId===company?.startingMarketId) &&
    x.supportedPlatformIds.includes(platform.id) && x.audienceSegmentIds.includes(segment.id))
  const rows = content.genres.filter(g=>Object.hasOwn(pitches,g.id)).map(g=>{
    const options = feature ? signature(g.id) : defaultDesignOptions()
    const design = resolveReleaseDesign(g.id,options)!
    const stack=company&&device?technicalPlan(company,device,baseSnapshot(company,device)):undefined
    const plan = quoteDevelopment(projectWork(company,game.world.products,dayIndex,g.id,themeId,options,design.workloadMultiplier,stack))
    const quality=defaultDesignQuality(design)
    const additions=stackQuality(g.id,stack)
    for(const key of Object.keys(additions) as (keyof typeof additions)[])quality[key]=Math.min(100,quality[key]+additions[key])
    const cost = developmentBaselineCents(plan)
    const releaseDay = dayIndex + plan.estimatedDays
    const quote = game.estimateOpeningSales(g.id,platform.id,[segment.id],{
      releaseDay,...(device?{deviceId:device.id,...(stack?{network:stack}:{})}:{}), projectedQuality:estimateSoloReleaseQuality(plan,quality), designOptionIds: options,themeId,
    })
    const fit = Math.round(audienceFit(g.id,segment.id,options,quote?.response,undefined,themeId)*100)
    return {g,quote,fit,cost,releaseDay,score:quote ? (quote.low+quote.high)*quote.netUnit/cost : -1}
  }).sort((a,b)=>b.score-a.score || b.fit-a.fit)
  const lead = rows[0]!
  const unit=tradeUnit(platform.id)
  return <div className="folio">
    <header><small>{regions.find(x=>x.id===company?.startingMarketId)?.displayNameZh}　/　{formatDay(dayIndex)}</small><h2>市场风向</h2></header>
    <div className="issue-tools">
      {modern&&device?<label>目标设备<select value={device.id} onChange={e=>{const d=devices.find(x=>x.id===e.target.value)!;setDevice(d.id);setS(d.bucket.startsWith('arcade')?'arcade_enthusiasts':d.bucket.startsWith('home_console')?'home_players':'pc_gamers')}}>{devices.map(d=><option value={d.id} key={d.id}>{d.label}</option>)}</select></label>:<label>发行平台<select value={platform.id} onChange={e=>setP(e.target.value)}>{platforms.map(x=><option key={x.id} value={x.id}>{x.displayNameZh}</option>)}</select></label>}
      <label>核心玩家<select value={segment.id} onChange={e=>setS(e.target.value)}>{segments.map(x=><option key={x.id} value={x.id}>{x.displayNameZh}</option>)}</select></label>
      <label>对比方案<select value={Number(feature)} onChange={e=>setFeature(e.target.value==='1')}><option value="0">基础玩法</option><option value="1">特色玩法</option></select></label>
    </div>
    <PlatformReference platformId={platform.id} dayIndex={dayIndex} go={go}/>{device&&<small>设备所属市场大类 · {platform.displayNameZh}。同类设备共享估算需求池。</small>}
    <p>地区人口 {MARKET_PROFILE[company?.startingMarketId??'']?.populationMillions} 百万（基期） · 目标活跃群体约 {lead.quote?.audience?.toLocaleString()??'—'} 人（预计上市时） · {unit==='局'?'按局付费，可重复游玩':'按份买断，同款只购买一次'}</p>
    <h3>题材风向 · 今天的地区热度</h3>
    <div className="genre-strip trend-strip">{themes.map(x=>{
      const r=reception(game.world.products,company?.startingMarketId??'',dayIndex,'',x.id,[])!
      return <button key={x.id} aria-pressed={x.id===themeId} onClick={()=>setTheme(x.id)}>{x.name} {r.wave>0?'升温':r.wave<0?'降温':'平稳'}</button>
    })}</div>
    <small>按基础引擎、无扩展、完工当天发售估算，次日开始结算。热度每 120 天变化。重性价比的玩家遇到高价容易观望，爱好者更愿为独特玩法买单。当前有 {rivals.filter(p=>dayIndex-p.launchDay<=28).length} 款近四周竞品，同题材扎堆会引起疲劳。</small>
    <div className="spread">
    <section>
    <h3>按首日预计回本比例排序</h3>
    {rows.map(({g,fit,cost,releaseDay,quote})=><button key={g.id} className="issue-row" disabled={!quote}
      onClick={()=>go('newProject',[g.id,platform.id,segment.id,Number(feature),themeId,device?.id??''].join('|'))}>
      <span><b>{g.displayNameZh}</b><small>{feature?pitches[g.id]![0]:'基础玩法'}</small></span>
      <span>{fit>=75?'很有吸引力':fit>=50?'值得一试':'受众较窄'}</span>
      <span>{quote?quote.low+'–'+quote.high+' '+unit:'无法估算'}<small>完工 {formatDay(releaseDay)} · 首日 {formatDay(releaseDay+1)}</small></span>
      <span>{formatMoney(cost)}<small>{quote && quote.netUnit>0 ? Math.ceil(cost/quote.netUnit)+unit+'回本':'平台不可用'}</small></span>
      <strong>立项 →</strong>
    </button>)}
    </section>
    <aside><h3>本期观察</h3>
      {lead.quote && lead.score>0 ? <><h2>{lead.g.displayNameZh}</h2>
      <p>{segment.displayNameZh}{lead.fit>=60?'可能会喜欢这套玩法。':'对这套玩法的兴趣尚不明确。'}按参考价 ${(lead.quote.priceCents/100).toFixed(2)} 发行，首日预计可收回约 {+(lead.score*50).toFixed(1)}% 的开发成本。</p></> : <p>当前方案没有明确的首日销售机会，试试其他平台或玩家群体。</p>}
      <h3>同平台在售竞品 · {rivals.length}</h3>
      {rivals.length===0 && <p>暂时没有其他公司在这里争夺这群玩家。</p>}
      {rivals.map(x=><p key={x.id}><b>{x.name}</b><br/>{content.genres.find(g=>g.id===x.genreId)?.displayNameZh} · 挂牌 ${((x.pricePerUnitCents??x.launchPriceCents??0)/100).toFixed(2)}</p>)}
      <small>按今天开工、完工即发售估算。排序采用首日销量区间中点，按各自参考价扣除平台分成。回本只计开发成本，不含退款、工资和租金。新竞品可能改变结果。</small>
    </aside></div>
    <ChannelDesk/>
  </div>
}
