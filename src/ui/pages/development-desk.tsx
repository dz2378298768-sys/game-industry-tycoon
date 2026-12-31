import {board} from '@content/storyboard'
import {weeklyNote} from '@content/creative-trail'
import {weekEnd,openingUnits} from '@content/industry-history'
import {tradeUnit as playUnit} from '@content/audience-economy'
import regions from '@content/market_regions.json'
import { isMarketOpen } from '@content/market-inputs'
import {CHANNEL_BUILD_COST_CENTS,CHANNEL_BUILD_DAYS,marketChannel} from '@content/distribution'
import {prototypeChoice} from '@content/production-scope'
import {pendingDecision,decisionLabel} from '@content/development-decisions'
import {canOperate} from '@content/organization'
import {tradeUnit,payPerPlay} from '@content/audience-economy'
import {targetDevice as lookupDevice} from '@content/platform-tech'
import {discovery} from '@content/company-research'
import {Jacket,brief} from './game-jacket'
import { TeamPanel, ReleaseReport, platformName } from './studio-production'
import { computeFinalQualityScore, computeDefectLevel } from '@simulation/systems/qa-quality'
import { getLocale } from '@i18n'
import React from 'react'
import { P1_UI_TUNING } from '@content/p1-ui-tuning'
import { platformAvailability, referencePriceCents } from '@content/c1-content'
import { availablePlatforms } from '@content/queries'
import { recomputeRemaining } from '@domain/value-objects'
import { developmentStageProgress } from '@simulation/systems/project-progress'
import { developmentBaselineCents } from '@simulation/systems/development-plan'
import { selectProjectActionState } from '@ui/components/project-actions'
import { formatMoney, t, useGameStore } from '@ui/state/game-store'

interface Props {
  projectId: string
  onNavigate: (route: string, id?:string) => void
  onSettings: () => void
}

const milestones = ['design', 'testing', 'release'] as const

export function DevelopmentDesk({ projectId, onNavigate, onSettings }: Props) {
  const store = useGameStore()
  const project = store.projects.find(item => item.id === projectId)
  const [publisher,setPublisher]=React.useState('')
  const partners=store.game?.distributionPartners()??[]
  const [markets,setMarkets]=React.useState<string[]|null>(null)
  const [customPrice,setCustomPrice]=React.useState('')
  const [priceTier, setPriceTier] = React.useState('medium')
  const [selection,selectPlatform]=React.useState('')
  const zh=getLocale()==='zh-CN'
  const [topUp, setTopUp] = React.useState('')
  const [replacementId, setReplacementId] = React.useState('')
  if (!project) return null
  const awaitingConsole=store.company?.organization?.ventures?.some(v=>v.console&&v.id===project.technicalPlan?.deviceId&&v.console.released===undefined)
  const entry=store.company?.notebook?.entries[project.id]
  const note=entry?.reference?store.products.find(p=>p.id===entry.reference):undefined
  const plan = project.developmentPlan
  const decision=prototypeChoice(project)
  const devDecision=pendingDecision(project)
  const decidedEvent=project.decisionEvent?.chosen?project.decisionEvent:undefined

  const waiting = project.phase === 'CONCEPT' || project.phase === 'PRE_PRODUCTION'
  const testing = project.phase === 'QA'
  const ready = project.phase === 'READY_TO_LAUNCH'
  const released = project.phase === 'LAUNCHED'
  const terminal = released || project.phase === 'CANCELLED'
  const exhausted = project.isPaused && project.budgetExhausted
  const timedPause = store.speed === 'paused'
  const step = ready || released ? 2 : testing ? 1 : 0
  const progressPct = Math.round(developmentStageProgress(project) * 100)
  const status = terminal ? t(`phase.${project.phase}`) : exhausted ? t('project.status.exhausted')
    : project.isPaused ? t('project.status.paused') : waiting ? t('development.waiting')
    : ready ? t('development.releaseReady') : testing ? t('development.testing') : t('development.designing')
  const hint = exhausted ? 'development.budgetStopped' : ready ? 'development.releaseHint'
    : timedPause ? 'development.timePaused' : testing ? 'project.founderTesting' : 'development.working'
  const actions = selectProjectActionState(project, store.company, store.dayIndex)
  const retiredPlatform = !terminal && (project.targetPlatformIds.some(id => platformAvailability(id, store.dayIndex) <= 0)||!!(project.technicalPlan&&store.company&&!lookupDevice(project.technicalPlan.deviceId,store.dayIndex,store.company.startingMarketId,store.company)))
  const replacements = retiredPlatform ? availablePlatforms(store.dayIndex).filter(platform => platform.platformType!=='pinball' && platformAvailability(platform.id, store.dayIndex) > 0) : []
  const replacement = replacements.find(platform => platform.id === replacementId) ?? replacements[0]
  const remaining = recomputeRemaining({
    totalCapCents: project.budgetTotalCapCents,
    spentCents: project.budgetSpentCents,
    committedCents: project.budgetCommittedCents,
    remainingCapCents: 0,
  }).remainingCapCents
  const choices = ready ? availablePlatforms(store.dayIndex).filter(p=>p.platformType!=='pinball'&&platformAvailability(p.id,store.dayIndex)>0&&(!project.technicalPlan||project.technicalPlan.bucket===p.id)) : []
  const planned = project.targetPlatformIds[0] ?? ''
  const chosen = choices.find(p=>p.id===selection)?.id ?? (retiredPlatform ? '' : planned)
  const basePrice = referencePriceCents(project.genreId, chosen, project.audienceSegmentIds[0] ?? '')
  const priceTiers = P1_UI_TUNING.delivery.pricingTiers
  const unit=tradeUnit(chosen)
  const chosenPrice = priceTier==='custom' ? Math.round(Number(customPrice)*100) : Math.round(basePrice * (priceTiers.find(tier => tier.id === priceTier)?.factor ?? 1))
  const startingMarket=store.company?.startingMarketId??''
  const openMarkets=regions.filter(r=>r.id===startingMarket||isMarketOpen(r.id,store.dayIndex))
  const selectedMarkets=(markets??[startingMarket]).filter(id=>id===startingMarket||openMarkets.some(r=>r.id===id))
  const primary=selectedMarkets.includes(startingMarket)?startingMarket:(selectedMarkets[0]??startingMarket)
  const channelOf=(id:string)=>{
    const deviceRate=project.technicalPlan?lookupDevice(project.technicalPlan.deviceId,store.dayIndex,id,store.company??undefined)?.channelRate??project.technicalPlan.channelRate:0
    return store.company?marketChannel(store.company,id,store.dayIndex,deviceRate):null
  }
  const marketAvailable=(id:string)=>{
    if(id===startingMarket)return true
    if(project.technicalPlan?.consoleOwner)return false
    if(!store.company?.studioEstablished||!isMarketOpen(id,store.dayIndex))return false
    if(project.technicalPlan&&!lookupDevice(project.technicalPlan.deviceId,store.dayIndex,id,store.company??undefined))return false
    return true
  }
  const toggleMarket=(id:string)=>{
    const current=selectedMarkets
    if(current.includes(id)){if(current.length>1)setMarkets(current.filter(m=>m!==id))}
    else setMarkets([...current,id])
  }
  const marketEstimates=ready&&chosen&&chosenPrice>0&&chosenPrice<=1000000
    ? selectedMarkets.map(id=>({id,quote:store.game?.estimateOpeningSales(project.genreId,chosen,project.audienceSegmentIds,{
        marketId:id,releaseDay:store.dayIndex, projectedQuality:computeFinalQualityScore(computeDefectLevel(project)), priceCents:chosenPrice,...(project.technicalPlan?{deviceId:project.technicalPlan.deviceId,network:project.technicalPlan}:{}),...(publisher?{publisherId:publisher}:{}),
        ...(project.techId ? {techId:project.techId} : {}),
        ...(project.themeId ? {themeId:project.themeId} : {}),
        ...(project.predecessorProductId ? {predecessorProductId:project.predecessorProductId} : {}),
        ...(plan && project.designOptionIds ? {designOptionIds:project.designOptionIds} : {}),
      })??null}))
    : []
  const quotes=marketEstimates.map(x=>x.quote).filter((q):q is NonNullable<typeof q>=>!!q)
  const forecast = quotes.length?{
    ...quotes[0]!,
    low:quotes.reduce((s,q)=>s+q.low,0),
    high:quotes.reduce((s,q)=>s+q.high,0),
    audience:quotes.reduce((s,q)=>s+q.audience,0),
  }:null
  const idea=brief(project.genreId,project.themeId??'robots',project.designOptionIds??[])
  const topUpCents = Math.round(Number(topUp) * 100)

  const resume = () => {
    if (!(plan ? store.toggleProjectPause(project.id) : store.resumeProject(project.id)).success) return
    if (waiting) store.startDevelopment(project.id)
    else if (!ready) store.setSpeed('normal')
  }

  if (released) return <div className="development-desk">
    <button className="btn btn-secondary btn-small" onClick={()=>onNavigate('projects')}>← {t('nav.projects')}</button>
    <ReleaseReport project={project} go={onNavigate}/>
  </div>
  return (
    <section className="development-desk" data-testid="development-desk">
      <button className="btn btn-secondary btn-small" onClick={() => onNavigate('projects')}>← {t('nav.projects')}</button>
      <div className="project-head">
        {zh && project.themeId && <Jacket id={project.themeId} title={idea.label}/>}
        <div><h2>{project.productName || project.name}</h2>
        {zh&&entry&&<div className="note308"><b>{board(project.genreId,project.themeId??'',project.designOptionIds??[]).rule}</b>　{entry.question}
          {note&&weekEnd(note)>entry.day&&weekEnd(note)<=store.dayIndex&&<small data-testid="late-week">　后续发现 · 《{note.name}》首周 {openingUnits(note)} {playUnit(note.supportedPlatformIds[0]??'')} · {weeklyNote(note).replace(/。$/, '')}。当前方案保持不变。</small>}</div>}
        {zh && project.techId && <b>采用 {discovery(project.techId)?.tech} · {discovery(project.techId)?.feature}</b>}
        {zh && plan && !terminal && <div className="stage-line" aria-live="polite">{ready?'测试结束。选好售价就能看到首日成绩。':testing?'制作完成，正在测试「'+idea.core+'」和「'+idea.hook+'」。':
          progressPct<30?'正在制作「'+idea.core+'」的第一版。':progressPct<65?'正在把「'+idea.core+'」和「'+idea.hook+'」组合起来。':'制作进入收尾，接下来会自动测试。'}</div>}</div>
      </div>

      {project.phase !== 'CANCELLED' && (
        <ol className="development-milestones" aria-label={t('project.fields.progress')}>
          {milestones.map((milestone, index) => <li key={milestone} aria-current={index === step ? 'step' : undefined}>{t(`development.stage.${milestone}`)}</li>)}
        </ol>
      )}

      <div className="development-summary">
        <div>
          <h3>{status}</h3>
          {!waiting && !terminal && !ready && (
            <div className="development-progress">
              <progress max={100} value={progressPct} aria-label={t('project.fields.progress')} />
              <strong>{progressPct}%</strong>
            </div>
          )}
          {!terminal && (exhausted || ready || (!waiting && !project.isPaused)) && (
            <p className="muted">{zh && plan ? ready?'游戏时间已暂停。':decision?'先决定自创模式的方向，再继续测试。':devDecision?'选择一项调整，或沿用原方案继续。':timedPause?'时间已暂停，可以继续或直接快进。':'正在自动开发，完工时会停下来等你定价。':t(hint)}</p>
          )}
        </div>
        <dl className="budget-confirmation">
          <div><dt>{t('development.spent')}</dt><dd>{formatMoney(project.budgetSpentCents)}</dd></div>
          <div><dt>{t(plan ? 'development.baseline' : 'development.budgetLeft')}</dt><dd>{formatMoney(plan ? developmentBaselineCents(plan) : remaining)}</dd></div>
        </dl>
      </div>

      {ready && !retiredPlatform && !project.isPaused && <section className="launch-choice">
        {zh&&plan&&startingMarket&&<div>
          <label>发行方式<select aria-label="发行方式" value={publisher} onChange={e=>setPublisher(e.target.value)}><option value="">{publisher?'':'自主发行 · 无代理费'}</option>{partners.map((p,i)=><option key={p.id} value={p.id}>{p.name} · {['基础','重点','全力'][i]}推广 · {[16,23,30][i]}%</option>)}</select></label>
          {publisher&&<p>签约 180 天，发行商负责推广，按总流水分成，适用于所有所选市场。设备渠道费另计。</p>}
          <h3>发行市场 · 可多选</h3>
          {project.technicalPlan?.consoleOwner?<p>本机目前在起始地区上市。</p>:store.company?.studioEstablished?<div className="market-choices" data-testid="market-choices">
            {openMarkets.map(r=>{
              const picked=selectedMarkets.includes(r.id)
              const available=marketAvailable(r.id)
              const channel=channelOf(r.id)
              const quote=marketEstimates.find(x=>x.id===r.id)?.quote
              const building=channel?.buildReadyDay!==undefined&&channel.buildReadyDay>store.dayIndex
              return <div key={r.id} className="market-choice" data-testid={'market-'+r.id} data-picked={picked}>
                <button className="btn btn-secondary btn-small" aria-pressed={picked} disabled={!available} onClick={()=>toggleMarket(r.id)}>{picked?'✓ ':''}{r.displayNameZh}{r.id===startingMarket?' · 起步市场':''}</button>
                <small>{!available
                  ? (r.id!==startingMarket&&!isMarketOpen(r.id,store.dayIndex)?'尚未开放':project.technicalPlan?.consoleOwner?'原创主机仅在本土销售':project.technicalPlan&&!lookupDevice(project.technicalPlan.deviceId,store.dayIndex,r.id,store.company??undefined)?'目标设备在该市场不可用':'成立工作室后可拓展')
                  : publisher?'签约发行商 · 按合约分成':channel?.ownReady?'自有渠道 · 无代理分成'
                  : '当地发行商合作 · 分成交 '+Math.round((channel?.rate??0)*100)+'%'+(building?' · 自建渠道还需 '+(channel!.buildReadyDay!-store.dayIndex)+' 天':'')}</small>
                {available&&!publisher&&channel&&!channel.ownReady&&!building&&<button className="btn btn-secondary btn-small" data-testid={'build-channel-'+r.id} disabled={(store.financial?.availableCashCents??0)<CHANNEL_BUILD_COST_CENTS} onClick={()=>store.buildDistribution(r.id)}>支付 ${(CHANNEL_BUILD_COST_CENTS/100).toLocaleString()} 自建渠道 · {CHANNEL_BUILD_DAYS} 天</button>}
                {picked&&quote&&<small>首日约 {quote.low}–{quote.high} {unit} · 目标群体约 {quote.audience?.toLocaleString()} 人</small>}
              </div>
            })}
          </div>:<small>从起步市场发行。成立工作室后可拓展其他市场。</small>}
        </div>}
        <h3>{zh?'首发平台':'Launch platform'}</h3>{project.technicalPlan&&<p><b>{project.technicalPlan.deviceLabel}</b> · {project.technicalPlan.networkLabel?project.technicalPlan.networkLabel+" · ":""} {project.technicalPlan.engine.label} · {project.technicalPlan.presentation??'2d'} · 设备渠道额外分成 {Math.round(project.technicalPlan.channelRate*100)}%</p>}
        {retiredPlatform && <p role="alert">{t('development.platformRetired')}{project.technicalPlan?' · 更换设备需支付 $750 适配费，将使用新设备基础方案。':''}</p>}
        <div className="launch-options">{choices.map(p=><button key={p.id} aria-pressed={chosen===p.id} onClick={()=>{selectPlatform(p.id);setCustomPrice('');setPriceTier('medium')}}>
          <strong>{chosen===p.id?'✓ ':''}{project.technicalPlan?.deviceLabel??platformName(p.id)} · {payPerPlay(p.id)?'按局付费':'买断'}</strong>
          <span>{p.id===planned ? (zh?'立项时选择':'Original choice') : (zh?'可改选':'Alternative')} · {zh?'平台分成 ':'Fee '}{project.technicalPlan?.consoleOwner||project.technicalPlan?.store?0:Math.round(p.platformFee*100)}%</span>
        </button>)}</div>
        <p>{choices.length===0?t('development.noReplacement'):choices.length===1 ?
          project.technicalPlan?'已按立项方案适配这台设备。':(zh?'当前年代只有这一个平台可用。':'Only one platform is currently available.') :
          (zh?'选择一个平台首发。改选会更新售价和销量预估，不增加开发成本。':'Choose one platform. Switching updates price and demand without extra cost.')}</p>
      </section>}
      <div className="development-actions">
        {project.isPaused && !terminal ? (
          <button className="btn" disabled={exhausted && remaining <= 0} onClick={resume}>{t('development.resume')}</button>
        ) : waiting ? (
          <button className="btn" onClick={() => store.startDevelopment(project.id)}>{t('development.start')}</button>
        ) : ready ? (
          <>
            {chosen && <label className="form-row">
              <span>{t('project.founderPrice')}</span>
              <select value={priceTier} onChange={event => setPriceTier(event.target.value)}>
                {priceTiers.map(tier => <option key={tier.id} value={tier.id}>{t(tier.labelKey)} · ${(Math.round(basePrice * tier.factor) / 100).toFixed(2)}</option>)}
                {zh&&plan&&<option value="custom">自主定价</option>}
              </select>
              {priceTier==='custom'&&<input type="number" min=".01" max="10000" step=".01" placeholder="美元" aria-label="自定义售价" value={customPrice} onChange={e=>setCustomPrice(e.target.value)}/>}
            </label>}
            {zh && forecast && <p>{unit==='局'?'同一玩家可多次付费，每次计一局。':'按份出售，已购用户不会重复购买同款。'}目标群体约 {forecast.audience?.toLocaleString()} 人活跃 · 每{unit}到手约 ${(forecast.netUnit/100).toFixed(2)}</p>}
            {zh && forecast && forecast.netUnit>0 && <div role="status">累计售出 {Math.ceil(project.budgetSpentCents/forecast.netUnit)} {unit}可收回开发成本（未计退款）</div>}
            {chosen && !forecast && <span role="status">{zh?'暂无匹配的市场数据，可能没有销量。':'No matching demand data. Sales may be zero.'}</span>}
            {awaitingConsole?<button className="btn" onClick={()=>document.querySelector<HTMLButtonElement>('.agenda-open')?.click()}>主机未上市 · 打开日程投产</button>:!canOperate(store.company,'game')?<button className="btn" onClick={()=>onNavigate('organization')}>原型测试完成 · 申请商业游戏业务</button>:<button className="btn" disabled={!actions.launch.enabled || !chosen || (priceTier==='custom' && !forecast) || (!!plan && !forecast && zh)} onClick={() => {
              if (store.launchProject(project.id, chosenPrice, chosen,primary,publisher||undefined,selectedMarkets).success) {
                store.setSpeed('paused')
                if(zh && plan && !store.company?.openingScenario) store.advanceDays(1)
              }
            }}>{zh && plan ? store.company?.openingScenario?'正式发售 · 揭晓媒体评分':'发售并查看首日成绩（推进 1 天）':t('project.actions.launch')}</button>}
            {!actions.launch.enabled && <span className="muted">{actions.launch.reasonKeys.map(t).join(' ')}</span>}
          </>
        ) : !terminal && (
          <>
            {devDecision && <section className="panel dev-decision-card" data-testid="development-decision"><small>{decisionLabel(devDecision.family)} · 本次制作取舍</small><h3>{devDecision.title}</h3><p>{devDecision.situation}</p>
              <div className="choices308">{devDecision.options.map(o=><button key={o.id} className="btn" data-testid={'decision-'+o.id} onClick={()=>{if(store.resolveDevelopmentDecision(project.id,o.id).success)store.advanceDays((plan?.estimatedDays??30)+12)}}>
                <b>{o.label}</b><small>{o.consequence.replace(/^(多花|提前)[^，]+，/,'')}</small><small>{o.costCents?'追加 '+formatMoney(o.costCents):'不加价'} · {o.extraDays>0?'增加 '+o.extraDays+' 天':o.extraDays<0?'预计缩短 '+(-o.extraDays)+' 天':'工期不变'} · 选定后快进</small></button>)}</div>
            </section>}
            {decision && <section className="panel"><b>试玩发现 · 自创模式门槛太高</b><p>测试员发现，自由设定规则很新鲜，但新手常卡在第一局。剩下的测试时间只够打磨一个方向，开发费不变。</p>
              <button className="btn" onClick={()=>{store.game?.chooseDirection(project.id,'guided');store.refresh()}}>提供预设，优先打磨上手体验</button>
              <button className="btn btn-secondary" onClick={()=>{store.game?.chooseDirection(project.id,'open');store.refresh()}}>保留深度，开放更多创意规则</button></section>}
            {decidedEvent&&<p className="muted" data-testid="decision-outcome">{decidedEvent.outcome}</p>}
            {zh && plan && !decision && <button className="btn" onClick={()=>{store.setSpeed('paused');if(devDecision&&!store.resolveDevelopmentDecision(project.id,'keep').success)return;store.advanceDays(plan.estimatedDays+12)}}>{devDecision?'沿用原方案并快进':'快进到发售'}</button>}
            <button className="btn btn-secondary" disabled={decision} onClick={() => store.setSpeed(timedPause ? 'normal' : 'paused')}>{t(timedPause ? 'development.resume' : 'development.pauseTime')}</button>
            <button className="btn btn-secondary" disabled={decision} onClick={() => store.advanceDays(30)}>{t('development.skipMonth')}</button>
          </>
        )}
      </div>

      {retiredPlatform && (
        <section className="panel" aria-label={t('development.changePlatform')}>
          <p className="negative" role="status">{t('development.platformRetired')}{project.technicalPlan?' · 成品保留，支付 $750 改用新设备基础方案后即可继续。':''}</p>
          {replacement ? <div className="development-actions">
            <label className="form-row">
              <span>{t('development.newPlatform')}</span>
              <select value={replacement.id} onChange={event => setReplacementId(event.target.value)}>
                {replacements.map(platform => <option key={platform.id} value={platform.id}>{store.locale === 'zh-CN' ? platform.displayNameZh : platform.displayName}</option>)}
              </select>
            </label>
            <button className="btn btn-secondary" onClick={() => store.replaceRetiredProjectPlatform(project.id, replacement.id)}>{t('development.changePlatform')}</button>
          </div> : <p>{t('development.noReplacement')}</p>}
        </section>
      )}

      {!plan && exhausted && actions.topUp.enabled && (
        <form className="development-topup" onSubmit={event => {
          event.preventDefault()
          if (store.topUpBudget(project.id, topUpCents, t('project.budget.topUp.button')).success) setTopUp('')
        }}>
          <label className="form-row" htmlFor="development-topup">{t('development.addBudget')}
            <input id="development-topup" type="number" min="0.01" step="0.01" value={topUp} onChange={event => setTopUp(event.target.value)} required />
          </label>
          <button className="btn btn-secondary" type="submit" disabled={topUpCents <= 0}>{t('project.budget.topUp.button')}</button>
        </form>
      )}
      {!terminal && <TeamPanel project={project} go={onNavigate}/> }
      {!plan && <button className="folio-link" onClick={onSettings}>{t('development.settings')} <span aria-hidden="true">→</span></button>}
    </section>
  )
}
