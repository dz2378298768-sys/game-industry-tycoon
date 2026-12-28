import {ReleaseEdition} from './release-edition'
import {SalesStory} from './sales-story'
import { useState } from 'react'
import type { Project } from '@domain/entities/project'
import { useGameStore, formatDay, t } from '@ui/state/game-store'
import { getPlatform } from '@content/queries'
import { getLocale } from '@i18n'
import { roleToDiscipline } from '@simulation/systems/work-systems'
import { CancelProjectConfirmation } from '@ui/components/cancel-project-confirmation'
import { audienceFit,themeOf } from '@content/theme-market'
import { Reactions } from './studio-shelf'
import { content } from '@infrastructure/loading/content-loader'
import regions from '@content/market_regions.json'

type Props = { project:Project; go:(route:string,id?:string)=>void }
const tr = (zh:string,en:string)=>getLocale()==='zh-CN'?zh:en
const money = (cents:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(cents/100)
export function platformName(id:string) {
  const p=getPlatform(id)
  return p ? tr(p.displayNameZh,p.displayName) : id
}
export function TeamPanel({project:p,go}:Props) {
  const store=useGameStore()
  const [cancel,setCancel]=useState(false)
  const ready=p.phase==='READY_TO_LAUNCH'
  const team=store.employees.filter(e=>e.companyId===p.companyId && e.status==='hired')
  const studio=store.company?.studioEstablished
  return <section className="crew">
    {!ready && <>
      <h3>{tr('谁在做这款游戏？','Development team')}</h3>
      <p><b>{tr('你 · 主创','You · Lead')}</b>　{p.isPaused ? tr('项目已暂停，恢复后继续工作。','Project paused.') : p.phase==='QA' ? tr('正在测试游戏，修复问题。','Testing and fixing issues.') : tr('负责玩法设计、编程和美术，完成后自动开始测试。','Design, programming and art, followed by automatic testing.')}</p>
      <p>{tr('计划首发','Planned release')} · {p.targetPlatformIds.map(platformName).join(' / ')}　{tr('测试完成后可以改选平台。','You can switch after testing.')}</p>
      {!studio && !team.length && <p>{tr('现在由你独立开发，无需分配人手。作品盈利后可以成立工作室、招聘帮手。','You can finish alone. Start a studio and hire after a profitable release.')}</p>}
      {studio && <p>{tr('加入项目后，员工会全职负责自己的专长。调离项目不会解雇员工，工资照付。','Staff work full time in their specialty. Removing them does not stop salary payments.')}</p>}
      {team.map(e=>{
        const role=roleToDiscipline(e.role)
        const assigned=p.teamAssignments.find(a=>a.employeeId===e.id)
        const future=role==='qa' && p.phase!=='QA'
        const useful=role && (future || p.workRemainingByDiscipline[role]>0 && (p.phase!=='QA' || role==='qa'))
        const detail=!role ? tr('不直接参与制作','No production role') : future ? tr('测试阶段参与','Joins during testing') : !useful ? tr('该项工作已完成','Work completed') : tr('可协助当前阶段','Can help now')
        return <div className="staff-row" key={e.id}>
          <span><b>{e.name}</b> · {t('employee.role.'+e.role)}　{detail}{assigned && ' · '+tr('已加入','Assigned')+' '+Math.round(assigned.allocationRatio*100)+'%'}</span>
          {(assigned || useful) && <button className="btn btn-secondary btn-small" onClick={()=>assigned ? store.unassignEmployeeFromProject(e.id,p.id) : store.assignEmployeeToProject(e.id,p.id,1,'generalist')}>{assigned?tr('调离项目','Remove'):tr('加入项目','Assign')}</button>}
        </div>
      })}
      {studio && <button className="folio-link" onClick={()=>go('hire')}>{t('hire.title')} →</button>}
    </>}
    <details><summary>{tr('暂停或终止项目','Pause or cancel project')}</summary>
      <p>{tr('暂停项目会保留进度，日历仍可继续，租金和工资照付。只想停下时间，请使用顶部暂停键。','Pausing work keeps progress. Rent and salaries continue if time moves.')}</p>
      <button className="btn btn-secondary" onClick={()=>store.toggleProjectPause(p.id)}>{p.isPaused?tr('恢复项目','Resume project'):tr('暂停项目','Pause project')}</button>{' '}
      <button className="btn btn-danger" onClick={()=>setCancel(true)}>{t('project.abort.action')}</button>
    </details>
    {cancel && <CancelProjectConfirmation project={p} onClose={()=>setCancel(false)}/>}
  </section>
}

export function ReleaseReport({project:p,go}:Props) {
  const store=useGameStore()
  const game=store.products.find(x=>x.sourceProjectId===p.id)
  if (!game) return <button className="btn" onClick={()=>go('products')}>{t('nav.products')}</button>
  const region=regions.find(x=>x.id===game.launchMarketId)
  const days=store.dayIndex-game.launchDay
  if((game.press||store.company?.openingScenario)&&getLocale()==='zh-CN')return <ReleaseEdition g={game} go={go}/>
  if (days>0 && getLocale()==='zh-CN') return <SalesStory game={game} go={go} region={region?.displayNameZh??''} platform={game.supportedPlatformIds.map(platformName).join(' / ')} cost={p.budgetSpentCents}/>
  const rows=game.salesByPeriod
  const first=rows.filter(x=>x.dayIndex===game.launchDay+1).reduce((s,x)=>s+x.grossUnits,0)
  const prediction=game.openingForecast
  const verdict=prediction && first>prediction.high ? tr('高于预期','Above forecast') : prediction && first<prediction.low ? tr('低于预期','Below forecast') : tr('符合预期','Within forecast')
  const units=rows.reduce((s,x)=>s+x.grossUnits,0)
  const gross=rows.reduce((s,x)=>s+x.grossRevenueCents,0)
  const fees=rows.reduce((s,x)=>s+x.platformFeeCents,0)
  const refunds=-store.transactions.filter(x=>(x.category==='customer_refund'||(x.category==='platform_fee'&&x.amountCents>0))&&x.referenceId===game.id).reduce((s,x)=>s+x.amountCents,0)
  const received=gross-fees-refunds
  const margin=received-p.budgetSpentCents
  const advance=(n:number)=>{store.setSpeed('paused');store.advanceDays(n)}
  return <section className="folio launch-report" data-testid="launch-report">
    <header role="status"><small>{formatDay(game.launchDay)}　/　{region && tr(region.displayNameZh,region.displayName)}</small>
      <h2>{game.name} · {days===0?tr('发售成功','Released'):tr('销售报告','Sales report')}</h2>
      <b>{getLocale()==='zh-CN' && game.themeId && themeOf(game.themeId)?.name+' · '}{game.supportedPlatformIds.map(platformName).join(' / ')}　·　{tr('首发价','Launch price')} {money(game.launchPriceCents??0)}</b>
      {game.qualityProfile && <div className="release-skills">{(['gameplay','technical','content','art','innovation'] as const).map(key=>
        <span key={key}>{t('project.quality.'+key)} <b>{Math.round(game.qualityProfile[key])}/100</b></span>
      )}</div>}
    </header>
    <div className="spread">
      <section>
        <h3>{days===0?tr('已上架，等待首日结算','Live · awaiting first sales'):tr('发售后第 '+days+' 天','Day '+days)}</h3>
        {prediction && <p>{tr('首日预估','Day one forecast')} {prediction.low}–{prediction.high} {tr('份','units')} {days>0 && <strong> · {verdict}</strong>}</p>}
        {days===0 ? <p>{tr('游戏时间已暂停。推进一天，就能看到实际卖出多少份、平台扣了多少钱。','Time paused. Advance a day to see actual sales and fees.')}</p> :
          <><h2>{tr('首日销量','Day one')} {first.toLocaleString()}　·　{tr('累计销量','Total')} {units.toLocaleString()}</h2>
          {[[tr('销售额','Gross sales'),gross],[tr('平台分成','Fees'),-fees],[tr('已退款','Refunds'),-refunds],[tr('累计到账','Receipts'),received],[tr('开发支出','Development'),-p.budgetSpentCents]].map(([label,value])=><div key={label} className="staff-row"><span>{label}</span><b>{money(Number(value))}</b></div>)}</>}
        <p><strong>{margin<0?tr('收回开发成本还差 ','To break even '):tr('作品已盈利 ','Direct profit ')}{money(Math.abs(margin))}</strong></p>
        <small>{tr('工资和租金在公司财务中单独计算。','Rent and salaries are separate company expenses.')}</small>
      </section>
      <aside><h3>{tr('目标玩家的喜好','Audience fit')}</h3>
        {game.audienceSegmentIds.map(id=>{
          const segment=content.consumerSegments.find(s=>s.id===id)
          return <p key={id}>{segment?tr(segment.displayNameZh,segment.displayName):id}　<b>{Math.round(audienceFit(game.genreId,id,game.audienceModel?game.designOptionIds:undefined,game.reception)*100)}/100</b></p>
        })}
        {prediction && <><h3>{tr('上市时的市场','At launch')}</h3>
          <p>{tr('直接竞品','Rival titles')}　{prediction.competitors}</p>
          <p>{tr('参考价','Reference price')}　{money(prediction.referenceCents)}</p>
          <p>{tr('你的售价','Your price')}　{money(game.launchPriceCents??0)}</p></>}
        <small>{tr('根据类型和玩法估算喜好。知名度、定价和竞争也会影响销量。','Fit is estimated from genre and mechanics. Awareness, pricing and rivals also affect sales.')}</small>
      </aside>
    </div>
    {getLocale()==='zh-CN' && units>0 && <Reactions game={game}/>}
    <div className="development-actions">
      <button className="btn" onClick={()=>advance(days===0?1:7)}>{days===0?tr('查看首日销量（推进 1 天）','See first sales (+1 day)'):tr('再经营 7 天','Advance 7 days')}</button>
      {getLocale()==='zh-CN' && !store.projects.some(x=>!['LAUNCHED','CANCELLED'].includes(x.phase)) && <button className="btn btn-secondary" onClick={()=>go('sequel',game.id)}>制作续作</button>}
      <button className="btn btn-secondary" onClick={()=>go('finance')}>{t('nav.finance')}</button>
      <button className="btn btn-secondary" onClick={()=>go('newProject')}>{t('nav.newProject')}</button>
    </div>
  </section>
}
