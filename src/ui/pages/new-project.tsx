import {projectWork} from '@content/project-work'
import {CashWindow} from './cash-window'
import {scopeFor,extensions,productionExperience} from '@content/production-scope'
import {staffForBusiness,taskBonus,canOperate} from '@content/organization'
import {responseGroups} from '@content/product-critics'
import {board,question,names,challengeFor,type Notebook} from '@content/storyboard'
import {Panels} from './storyboard'
import {wordOfMouth} from '@content/product-critics'
import {gameplayName,hasTheme,discovery,researchQuality,origin} from '@content/company-research'
import {sequelName} from '@content/following'
import {Jacket,brief,ideaFor,nextIdeas} from './game-jacket'
import {allThemes,reception} from '@content/theme-market'
import {tradeUnit} from '@content/audience-economy'
import { signature } from '@content/creative-direction'
import {paths,planFor} from '@content/house'
import {ModernEngineDesk} from './modern-engine-desk'
import {supply} from '@content/industry-network'
import {activeDepartments} from '@content/organization'
import {engineTools} from '@content/engine-business'
import React, { useState } from 'react'
import { useGameStore, t, formatMoney, formatDay, getI18nLocale } from '@ui/state/game-store'
import { content } from '@infrastructure/loading/content-loader'
import {STACK_VERSION,deviceTargets,defaultDevice,engineChoices,technicalPlan,stackQuality,deviceAccessLabel,capability,presentationChoices,type Presentation} from '@content/platform-tech'
import {PlatformReference} from './industry-desk'
import { availablePlatforms, availableSegments, yearOfDay } from '@content/queries'
import { TUNING } from '@content/tuning'
import { platformAvailability } from '@content/c1-content'
import { DESIGN_SLOTS, RELEASE_DESIGNS, defaultDesignOptions, defaultDesignQuality, getReleaseDesignLabels, resolveReleaseDesign } from '@content/release-design'
import { developmentBaselineCents, estimateSoloReleaseQuality, quoteDevelopment } from '@simulation/systems/development-plan'

const releaseGenres = content.genres.filter(genre => Object.hasOwn(RELEASE_DESIGNS, genre.id))
const budgetTiers = [
  { ratio: TUNING.project.hrbConservativeRatio, label: 'newProject.form.hrbConservative' },
  { ratio: TUNING.project.hrbStandardRatio, label: 'newProject.form.hrbStandard' },
] as const

interface Props {
  onNavigate: (route: string, id?: string) => void
  /** CODE-07B P-02：市场页"以此方向立项"预填类别（增量可选，不传则沿用默认） */
  initialGenreId?: string | undefined
  predecessorProductId?: string | undefined
}

/**
 * P-03 / P-04 立项两步向导（S03+S04，批次 07A）：
 *  第 1 步（P-03 产品定位）：类别/平台/目标用户选择 + HRB 两档 radio（ADJ-12 S3-2：0.45 保守 / 0.6 标准，默认保守）
 *  + 产品名称（产品身份五要素之一）+ 五要素摘要 + 玩法模块槽位（词表缺种子 → fail-closed，OPEN-CONTENT-MODULES）
 *  + 锁定生成快照（A-40：快照含 targetSegmentClaims / 模块 / 产品名称）。
 *  第 2 步（P-04 项目与预算）：显示可用资金与立项后预留的开发预算，
 *  plannedLaunchDay 默认 = 立项日 + defaultLaunchHorizonDays（ADJ-12 S4-2）、
 *  确认 = PROJ_BUDGET_CAPACITY_EXCEEDS_CASH 校验 + project_budget 承诺（A-8：Σ = Budget_cap），原子。
 *  破产禁入（C-3/N-01）。qualityCeilingBand 不展示（U5 / A-39）。
 */
export const NewProject: React.FC<Props> = ({ onNavigate, initialGenreId, predecessorProductId }) => {
  const { dayIndex, company, employees, projects, products, game, financial, createExecutionProject, setSpeed } = useGameStore()
  const predecessor = products.find(product => product.id === predecessorProductId && product.companyId === company?.id)
  const isBankrupt = company?.status === 'bankrupt'
  const activeProject = projects.find(
    p => p.companyId === company?.id && p.phase !== 'LAUNCHED' && p.phase !== 'CANCELLED',
  )
  const hasEmployees = employees.some(e => e.companyId === company?.id && e.status === 'hired')
  const founderLed = company?.openingScenario !== undefined || !hasEmployees
  const fixedDevelopmentCosts = company?.openingScenario !== undefined
  const [undo,stash]=useState<Notebook['draft']>()
  const [notice,tell]=useState('')
  const [more,expand]=useState(false)
  const [step, setStep] = useState<1 | 2>(1)
  const [error, setError] = useState('')
  const [locked, setLocked] = useState(false)
  const [editingModules, setEditingModules] = useState(false)

  // ===== 第 1 步（P-03）字段 =====
  const [productName, setProductName] = useState(predecessor ? sequelName(products,predecessor) : '')
  const [fromMarket,marketPlatform,marketSegment,feature,marketTheme,prefillDevice,prefillEngine,prefillShop] = initialGenreId?.split('|') ?? []
  // 3.10 推荐去查表：默认方向先看玩家自己上一款作品，而不是按“做过几款”轮换
  const ownProducts = [...products].filter(p=>p.companyId===company?.id).sort((a,b)=>b.launchDay-a.launchDay)
  const lastOwn = ownProducts[0]
  const requestedGenre = predecessor?.genreId ?? (fromMarket||undefined) ?? lastOwn?.genreId ?? (company?.openingScenario && getI18nLocale()==='zh-CN' ? ideaFor(nextIdeas(0)[0]!)[1] : undefined)
  // 中文桌面版为唯一交付界面：现代开局恒走场景化工作台，旧两步向导只服务旧存档
  const studio = fixedDevelopmentCosts
  const [genreId, setGenreId] = useState(releaseGenres.find(genre => genre.id === requestedGenre)?.id ?? releaseGenres[0]!.id)
  const themes=allThemes.filter(x=>hasTheme(x.id,company?.id??'',products))
  const [techId,setTech]=useState(studio?predecessor?.techId??'':'')
  const tools=company?engineTools(company,dayIndex):[]
  const tech=discovery(techId)
  React.useEffect(()=>{if(techId&&company&&!engineTools(company,dayIndex).includes(techId))setTech('')},[company,dayIndex,techId])
  const [themeId,setTheme]=useState(themes.find(x=>x.id===(predecessor?.themeId ?? marketTheme ?? lastOwn?.themeId))?.id ?? themes.find(x=>x.id===nextIdeas(0)[0])?.id ?? themes[0]!.id)

  const [designOptionIds, setDesignOptionIds] = useState(
    () => predecessor && resolveReleaseDesign(genreId, predecessor.designOptionIds ?? []) ? (studio?(company?.nextConcept?.source===predecessor.id?[...company.nextConcept.options]:[...predecessor.designOptionIds!]):[...predecessor.designOptionIds!]) : feature==='1' ? signature(genreId) : defaultDesignOptions(),
  )
  const [platformId, setPlatformId] = useState(predecessor?.supportedPlatformIds.find(id => availablePlatforms(dayIndex).some(p => p.id === id) && platformAvailability(id, dayIndex) > 0) ?? marketPlatform ?? '')
  const [segmentIds, setSegmentIds] = useState<string[]>(predecessor?.audienceSegmentIds.filter(id => availableSegments(dayIndex).some(s => s.id === id)) ?? availableSegments(dayIndex).filter(x=>x.id===marketSegment || (studio && !marketSegment && x.id===availableSegments(dayIndex)[0]?.id)).map(x=>x.id))
  const [hrb, setHrb] = useState<number>(TUNING.project.hrbConservativeRatio)

  const year = yearOfDay(dayIndex)
  const platforms = availablePlatforms(dayIndex).filter(platform => platform.platformType!=='pinball' && platformAvailability(platform.id, dayIndex) > 0)
  const segments = availableSegments(dayIndex)
  const segmentName = (segment: (typeof segments)[number]) => getI18nLocale() === 'zh-CN' ? segment.displayNameZh : segment.displayName
  const modern=company?.stackVersion===STACK_VERSION
  const devices=modern?deviceTargets(dayIndex,company?.startingMarketId,company??undefined):[]
  const [deviceId,setDeviceId]=useState(prefillDevice??predecessor?.technicalPlan?.deviceId??'')
  const [engineId,setEngineId]=useState(prefillEngine??predecessor?.technicalPlan?.engine.id??'')
  const [toolsView,openTools]=useState('')
  const [machine,chooseMachine]=useState('')
  const [shop,chooseShop]=useState(prefillShop??'')
  const [port,setPort]=useState(false)
  const [presentation,setPresentation]=useState<Presentation>('2d')
  const selectedDevice=devices.find(d=>d.id===deviceId)??defaultDevice(platformId||marketPlatform,dayIndex,company?.startingMarketId)
  const machines=selectedDevice&&company?supply(company,'hardware',selectedDevice.id,dayIndex):[]
  const shops=selectedDevice&&company?supply(company,'platform',selectedDevice.id,dayIndex):[]
  const versions=modern&&company&&selectedDevice?engineChoices(company,selectedDevice,dayIndex):[]
  const selectedEngine=versions.find(v=>v.id===engineId)??versions[0]
  const visualOptions=modern&&selectedDevice&&selectedEngine?presentationChoices(selectedDevice,selectedEngine):[]
  const visual=visualOptions.includes(presentation)?presentation:visualOptions[0]
  const stack=modern&&company&&selectedDevice&&selectedEngine?technicalPlan(company,selectedDevice,selectedEngine,port?predecessor?.id:undefined,visual):undefined
  const hw=machines.find(v=>v.id===machine),service=shops.find(v=>v.id===shop)
  if(stack&&hw)stack.machineTier=hw.tier
  if(stack&&service){stack.serviceTier=service.tier;stack.store=service.id}
  const effectivePlatformId = stack?.bucket??(platforms.some(platform => platform.id === platformId) ? platformId : platforms[0]?.id ?? '')
  const genreDesign = getReleaseDesignLabels(genreId, getI18nLocale())!
  const design = resolveReleaseDesign(genreId, designOptionIds)!
  const [extras,setExtras]=useState<number[]>([])
  const experience=productionExperience(products,company?.id??'',genreId,stack?.deviceId,dayIndex)
  const baseWork=projectWork(company,products,dayIndex,genreId,studio?themeId:undefined,designOptionIds,design.workloadMultiplier,stack,techId)
  const staff=company?staffForBusiness(company,employees,'game'):[]
  const scope=scopeFor(baseWork,extras,year,staff,!!company?.studioEstablished)
  const developmentPlan = fixedDevelopmentCosts ? quoteDevelopment(baseWork,scope) : null
  const withoutTask=company?baseWork/taskBonus(company,'game',dayIndex):baseWork
  const comparison=withoutTask>baseWork?quoteDevelopment(withoutTask,scopeFor(withoutTask,extras,year,staff,!!company?.studioEstablished)):null
  const evidence=[...products].reverse().find(g=>g.genreId===genreId&&responseGroups(g).some(x=>segmentIds.includes(x.id)))
  const estimatedReleaseDay = developmentPlan ? dayIndex + developmentPlan.estimatedDays : dayIndex
  const quality=defaultDesignQuality(design)
  const bonus=researchQuality(genreId,techId)
  quality.gameplay+=bonus.gameplay
  quality.innovation+=bonus.innovation
  const technicalQuality=stackQuality(genreId,stack);for(const key of Object.keys(technicalQuality) as (keyof typeof technicalQuality)[])quality[key]=Math.min(100,quality[key]+technicalQuality[key])
  const projectedQuality = developmentPlan ? estimateSoloReleaseQuality(developmentPlan, quality) : undefined
  const endingPlatform = Boolean(developmentPlan && effectivePlatformId && platformAvailability(effectivePlatformId, estimatedReleaseDay) <= 0)
  const signals=studio ? reception(game?.world.products??[],company?.startingMarketId??'',estimatedReleaseDay,genreId,themeId,designOptionIds,predecessor?.id,techId||undefined) : undefined
  const salesEstimate = game?.estimateOpeningSales?.(genreId, effectivePlatformId, segmentIds,
    projectedQuality === undefined ? undefined : { releaseDay: estimatedReleaseDay, projectedQuality, designOptionIds,...(stack?{deviceId:stack.deviceId,network:stack}:{}), ...(studio?{themeId}:{}),...(techId?{techId}:{}), ...(predecessor?{predecessorProductId:predecessor.id}:{}) })
  const selectedDesignLabels = DESIGN_SLOTS.map((slot, index) =>
    genreDesign[slot][designOptionIds[index]?.endsWith('-advanced') ? 1 : 0],
  )

  // 五要素摘要（总纲 §S3.3）：名称/定位/目标用户/模块组合/方案
  const fiveElements = [
    { label: t('newProject.elements.name'), value: productName || t('newProject.elements.missing') },
    { label: t('newProject.elements.positioning'), value: content.genres.find(g => g.id === genreId)?.displayNameZh ?? genreId },
    { label: t('newProject.elements.segments'), value: segments.filter(segment => segmentIds.includes(segment.id)).map(segmentName).join(' / ') || t('newProject.elements.missing') },
  ]
  const gameName = productName.trim() || (studio ? (predecessor?sequelName(products,predecessor):ideaFor(themeId)[0]) : '')
  const canLock = gameName.length > 0 && effectivePlatformId !== '' && segmentIds.length > 0

  // ===== 第 2 步（P-04）字段 =====
  // ADJ-2026-11-24-30 §3.2 默认配置组合定值：默认容量 $136,000 × 默认 HRB 0.45 = 承诺 $61,200。
  // $61,200 是确定性扫描（B-01b，N=8）得出的最小可行预算帽；不改任何冻结锚点（HRB 两值/起始现金/薪资/horizon 均未动）。
  // 先立项（无薪资承诺 → availableCash $120,000 ≥ 承诺 $61,200）后招聘为默认自洽路径；若先招满 4 人，
  // availableCash 降至 $48,656，守卫会按"承诺额 ≤ 可用现金"拒绝并提示玩家（纪律不放宽）。
  const [budgetCapacity, setBudgetCapacity] = useState(hasEmployees ? 136_000 : 20_000)
  const budgetCapacityCents = Math.max(0, Math.round(budgetCapacity * 100))
  const budgetCapCents = Math.round(hrb * budgetCapacityCents)
  const projectCostCents = developmentPlan ? developmentBaselineCents(developmentPlan) : budgetCapCents
  const exceedsSoloLimit = company?.studioEstablished === false && budgetCapCents > TUNING.project.maxSoloProjectCommitmentCents
  const cashAvailableCents = financial?.availableCashCents ?? 0
  const cashAfterReserveCents = cashAvailableCents - projectCostCents
  const budgetIssue = studio&&scope.issue?scope.issue:projectCostCents <= 0 ? t('newProject.step2.enterBudget')
    : !fixedDevelopmentCosts && exceedsSoloLimit ? t('studio.soloLimit').replace('{amount}', formatMoney(TUNING.project.maxSoloProjectCommitmentCents))
    : cashAfterReserveCents < 0 ? t(fixedDevelopmentCosts ? 'development.shortfall' : 'newProject.step2.insufficientCash').replace('{amount}', formatMoney(-cashAfterReserveCents))
    : ''
  const canConfirm = Boolean(gameName) && !isBankrupt && !activeProject && !budgetIssue
  const plannedLaunchDay = dayIndex + TUNING.project.defaultLaunchHorizonDays

  const toggleSegment = (id: string) => {
    setSegmentIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]))
  }

  const handleLock = () => {
    setError('')
    // R-COM-7：E-EMPTY/E-EMPTY-CONTENT/E-USP 逐条报因，禁止锁定
    if (!gameName) { setError(t('error.emptyContent')); return }
    if (!effectivePlatformId) { setError(t('newProject.form.noPlatform')); return }
    if (segmentIds.length === 0) { setError(t('error.emptyContent')); return }
    setLocked(true)
    setStep(2)
  }

  const handleConfirm = () => {
    setError('')
    if (isBankrupt) { setError(t('finance.bankrupt.blocked.create')); return }
    if (!gameName) { setError(t('error.requiredField')); return }
    const r = createExecutionProject({
      name: gameName,
      productName: gameName,
      ...(machines.some(v=>v.id===machine)?{machine}:{}),...(shops.some(v=>v.id===shop)?{store:shop}:{}),
      ...(stack?{deviceId:stack.deviceId,engineChoiceId:stack.engine.id,...(visual?{presentation:visual}:{}),...(port&&predecessor?{portFrom:predecessor.id}:{})}:{}),
      founderLed,
      fixedDevelopmentCosts,extensions:extras,
      startImmediately: founderLed,
      designOptionIds,
      ...(studio?{themeId}:{}),...(techId?{techId}:{}),
      ...(predecessor ? { predecessorProductId: predecessor.id } : {}),
      genreId,
      targetPlatformIds: [effectivePlatformId],
      audienceSegmentIds: segmentIds,
      hrb,
      budgetCapacityCents,
    })
    if (r.success) {
      if (founderLed && r.developmentProjectId) {
        setSpeed('normal')
        onNavigate('projectDetail', r.developmentProjectId)
      } else {
        onNavigate('projects')
      }
    }
    else setError(r.errorCode === 'PRJ_ACTIVE_PROJECT_EXISTS'
      ? t('newProject.activeProjectNotice')
      : r.message ?? t('error.unknown'))
  }

  if(toolsView&&selectedDevice)return <><button className="btn" onClick={()=>openTools('')}>← 返回《{gameName||'未命名'}》草稿 · 选择运行方案</button>
    <ModernEngineDesk key={toolsView} forDevice={selectedDevice.id} marketOnly={toolsView==='buy'} go={(r,id)=>{
      if(r==='engineMarket')openTools('buy')
      else if(r==='newProject'){if(id)setEngineId(id.split('|')[6]??'');openTools('')}
      else onNavigate(r,id)
    }}/></>
  if (studio && developmentPlan) {
    if(activeProject) return <div className="panel"><h2>《{activeProject.name}》还在开发中</h2><button className="btn" onClick={()=>onNavigate('projectDetail',activeProject.id)}>回到这款游戏</button></div>
    const ideas=nextIdeas(products.length)
    const cards=[
      ...(lastOwn&&lastOwn.themeId?[{id:lastOwn.themeId,genre:lastOwn.genreId,options:defaultDesignOptions(),reason:'你上一款《'+lastOwn.name+'》的方向'}]:[]),
      ...ideas.map(id=>{const [title,genre]=ideaFor(id);return {id,genre,options:signature(genre),reason:ownProducts.some(p=>p.genreId===genre)?'你做过这个类型 · '+title:'你还没做过 · '+title}}),
    ].filter((c,i,arr)=>arr.findIndex(x=>x.id===c.id&&x.genre===c.genre)===i).slice(0,3)
    const direction=planFor(company,'game')
    const b=board(genreId,themeId,designOptionIds)
    const mark=company?.notebook?.mark
    const saved=company?.notebook?.draft
    const remember=()=>({title:productName,genre:genreId,theme:themeId,options:[...designOptionIds],tech:techId,...(predecessor?{prior:predecessor.id}:{})})
    const restore=(v:NonNullable<Notebook['draft']>)=>{
      stash(remember());setGenreId(v.genre);setTheme(v.theme);setDesignOptionIds([...v.options]);setProductName(v.title);setTech(v.tech??'');tell('已载入设计，请核对设备与授权。')
    }
    const change=(i:number,k:number)=>{
      if(port)return
      stash(remember());tell('');setDesignOptionIds(designOptionIds.map((o,j)=>j===i?DESIGN_SLOTS[i]+(k?'-advanced':'-basic'):o))
    }
    const save=()=>{
      if(!company)return
      const book=company.notebook??(company.notebook={entries:{}})
      if(book.draft&&book.draft.prior===predecessor?.id)stash(book.draft)
      if(book.draft&&book.draft.options.join()!==designOptionIds.join()&&!window.confirm('替换已保留的另一份构思？已发售的作品不受影响。'))return
      book.draft=remember()
      if(predecessor)company.learnedFromReview=true
      company.version++;tell('已保留构思 · 可在同一入口载入，保存游戏后跨档保留。')
      useGameStore.getState().refresh()
    }
    const last=products.filter(x=>x.companyId===company?.id).slice(-2).reverse()
    const matched=last.length===2&&last.every(x=>x.genreId===genreId&&x.designOptionIds?.[0]===designOptionIds[0])
    const original=predecessor&&resolveReleaseDesign(predecessor.genreId,predecessor.designOptionIds??[])
    const originalWork=original&&predecessor?projectWork(company,products,dayIndex,predecessor.genreId,predecessor.themeId,predecessor.designOptionIds,original.workloadMultiplier,stack,predecessor.techId):0
    const baseline=originalWork?quoteDevelopment(originalWork,scopeFor(originalWork,extras,year,staff,!!company?.studioEstablished)):null
    const draft=brief(genreId,themeId,designOptionIds)
    const suggested=predecessor ? sequelName(products,predecessor) : ideaFor(themeId)[0]
    const current=gameName || suggested
    const platform=platforms.find(x=>x.id===effectivePlatformId)
    const net=salesEstimate?.netUnit??0
    const previous=predecessor && getReleaseDesignLabels(predecessor.genreId,'zh-CN')
    const changes=previous && predecessor?.designOptionIds ? DESIGN_SLOTS.flatMap((key,i)=>{
      const old=previous[key][predecessor.designOptionIds![i]?.endsWith('-advanced')?1:0]
      return old===selectedDesignLabels[i]?[]:[i===3?'改用「'+b.rule+'」':old+' → '+selectedDesignLabels[i]]
    }) : []
    return <section className="play-page folio studio308">
      {company?.openingScenario === 'rescue' && <div className="note308" data-testid="rescue-baggage">
        <b>救援开局 · 带着包袱立项</b>　
        {Object.values(company.notebook?.entries ?? {}).find(e => e.question.includes('口碑不佳'))?.question
          ?? '上一作口碑不佳，还背着旧债，这次要改什么？'}
        {company.loan && <small>　剩余 {company.loan.installments.filter(i => i.paidDay === undefined).length} 期旧债待还</small>}
      </div>}
      <div className="studio-line"><h2>{!canOperate(company,'game')?'制作内部验证原型':predecessor?'《'+predecessor.name+'》的下一作':fromMarket?'构思新作':'想做一款什么游戏？'}</h2>
      <div>{!port&&<>
        {predecessor?.designOptionIds&&<button onClick={()=>restore({title:productName,genre:predecessor.genreId,options:predecessor.designOptionIds!,theme:predecessor.themeId??themeId,tech:predecessor.techId??''})}>沿用上作</button>}
        {undo&&<button onClick={()=>restore(undo)}>撤销</button>}
        {saved&&saved.prior===predecessor?.id&&<button onClick={()=>restore(saved)}>载入构思</button>}
        <button onClick={save}>保留构思</button>
      </>}<button aria-pressed={more} onClick={()=>expand(!more)}>{more?'返回玩法':'设备、引擎与扩展 ▸'}</button></div></div>
      <div className="workbench">
        <div>
          <div className="studio-pick">
          <label>游戏名<input id="new-game-name" data-testid="product-name" value={productName} placeholder={suggested} onChange={e=>setProductName(e.target.value)}/></label>
          <label>游戏类型<select aria-label="游戏类型" disabled={port} value={genreId} onChange={e=>{stash(remember());setGenreId(e.target.value);tell('')}}>{releaseGenres.map(g=><option key={g.id} value={g.id}>{g.displayNameZh}</option>)}</select></label>
          <label>题材<select disabled={port} aria-label="选择已解锁的题材" value={themeId} onChange={e=>{stash(remember());setTheme(e.target.value);tell('')}}>{themes.map(x=><option key={x.id} value={x.id}>{x.name}{origin(x.id)!==x.id?' · 进阶':''}</option>)}</select></label>
          </div>
          {notice&&<small role="status">{notice}</small>}
          {!more&&<>
          {!predecessor&&!fromMarket&&<div className="quick308">{cards.map(c=>{
            const [title]=ideaFor(c.id)
            return <button key={c.id+'|'+c.genre} aria-pressed={themeId===c.id&&c.genre===genreId} onClick={()=>{stash(remember());setTheme(c.id);setGenreId(c.genre);setDesignOptionIds([...c.options]);setError('');tell('')}}>
            <Jacket id={c.id} title={title}/><span>{brief(c.genre,c.id,c.options).label}<small>{names(c.genre,c.options)[0]}　·　{c.reason}</small></span></button>})}</div>}
          <h3>{b.scene.problem}</h3>
          {([0,1,3] as const).map(i=><div key={i} className="choices308">
            {i!==0&&<strong>{i===1?'一局的目标':b.danger+'，如何取舍？'}</strong>}
            {([0,1] as const).map(k=><button key={k} disabled={port} data-testid={'pick-'+i+'-'+k} aria-pressed={designOptionIds[i]===DESIGN_SLOTS[i]+(k?'-advanced':'-basic')} onClick={()=>change(i,k)}>
             <b>{i===3?(k?'冒险 · '+genreDesign.innovation[1]:'稳妥应对'):genreDesign[DESIGN_SLOTS[i]][k]}</b>
             <span>{(i===0?b.scene.actions:i===1?b.scene.goals:b.pair)[k]}</span>
            </button>)}
          </div>)}
          <div className="studio-focus"><b>体验重点</b>{genreDesign.focus.map((label,i)=><button key={label} disabled={port} aria-pressed={designOptionIds[2]==='focus-'+(i?'advanced':'basic')} onClick={()=>change(2,i)}>{label}</button>)}<small>{b.focus}</small></div>
          {mark&&mark.genre===genreId&&!port&&<button onClick={()=>change(0,mark.core.endsWith('advanced')?1:0)}>带入《{mark.title}》的招牌 · {genreDesign.core[mark.core.endsWith('advanced')?1:0]}</button>}
          </>}
          <div hidden={!more}>
          {direction!==undefined&&<p>{paths.game[direction]![0]} · {paths.game[direction]![1]}</p>}
          {tools.length>0 && <div className="tech-use">
            <label>{modern?'加入已掌握玩法':'用上研究成果'}<select disabled={port} value={techId} onChange={e=>setTech(e.target.value)}>
              <option value="">不加新机制 · 按原计划开发</option>
              {tools.map(id=>{const item=discovery(id);return item && <option key={id} value={id}>{!company?.technologies?.includes(id)?'引擎 · ':''}{id===genreId?'强化'+item.name:draft.label.split(' · ')[1]+' × '+item.name} · {item.feature}</option>})}
            </select></label>
            {tech && <p>{modern?gameplayName(tech.id):tech.tech}带来「{tech.feature}」。{tech.id===genreId?'增强原有玩法，工作量增加 8%。':'加入'+tech.name+'元素，工作量增加 16%。购买意愿也会受玩家对'+tech.name+'的偏好影响。'}</p>}
          </div>}
          <details>
            <summary>扩展内容 · {scope.size}作品　{extras.length?extras.length+' 项扩展':'按基础方案制作'}</summary>
            <p>按年代和工作量估算规模。规模本身不加分。{scope.minimum?'需要工作室和至少 '+scope.minimum+' 名员工。':'可独立完成。'}</p>
            {extensions.map((x,i)=><label key={i} className="project-choice"><input type="checkbox" checked={extras.includes(i)} onChange={()=>setExtras(extras.includes(i)?extras.filter(j=>j!==i):[...extras,i])}/>{x.name} · {x.effect}</label>)}
            {!!extras.length&&<button className="folio-link" onClick={()=>setExtras([])}>恢复基础方案</button>}
            {scope.issue&&company?.studioEstablished&&<button className="folio-link" onClick={()=>onNavigate('hire')}>去招聘</button>}
          </details>
          {modern&&stack&&selectedDevice&&<section className="stack-choice"><b>技术与平台方案</b>
            {predecessor?.technicalPlan&&<label className="stack-port"><input type="checkbox" checked={port} onChange={e=>{setPort(e.target.checked);if(e.target.checked){setGenreId(predecessor.genreId);setTheme(predecessor.themeId??themeId);setDesignOptionIds(predecessor.designOptionIds??defaultDesignOptions());setTech(predecessor.techId??'');setProductName(predecessor.name+' · 移植版');const next=devices.find(d=>d.id!==predecessor.technicalPlan!.deviceId);if(next){setDeviceId(next.id);setEngineId('')}}}}/>移植原作 · 更换设备并复用原设计</label>}
            <label>目标设备<select aria-label="目标设备" value={selectedDevice.id} onChange={e=>{const d=devices.find(x=>x.id===e.target.value)!;setDeviceId(d.id);setEngineId('');const seg=d.bucket.startsWith('home_console')?'home_players':d.bucket.startsWith('arcade')?'arcade_enthusiasts':d.bucket.startsWith('mobile')?'mobile_gamers':'pc_gamers';if(segments.some(s=>s.id===seg))setSegmentIds([seg])}}>{devices.filter(d=>!port||d.id!==predecessor?.technicalPlan?.deviceId).map(d=><option key={d.id} value={d.id}>{d.label} · {deviceAccessLabel(d)}</option>)}</select></label>
            {!!machines.length&&<label>游戏硬件<select aria-label="游戏硬件" value={machine} onChange={e=>chooseMachine(e.target.value)}><option value="">标准设备</option>{machines.map(v=><option key={v.id} value={v.id}>{v.name} · {["入门","标准","旗舰"][v.tier]} · 装机 {v.users}</option>)}</select></label>}
            {!!shops.length&&<label>游戏平台<select aria-label="游戏平台" value={shop} onChange={e=>chooseShop(e.target.value)}><option value="">公共平台</option>{shops.map(v=><option key={v.id} value={v.id}>{v.name} · 自营免平台费</option>)}</select></label>}
            <label>运行方案<select aria-label="运行方案" value={selectedEngine?.id??''} onChange={e=>setEngineId(e.target.value)}>{versions.map(v=><option key={v.id} value={v.id}>{v.label}{v.origin==='license'?' · 已授权':''}</option>)}</select></label>
            <label>画面方案<select aria-label="画面方案" value={visual??'2d'} onChange={e=>setPresentation(e.target.value as Presentation)}>{visualOptions.map(v=><option key={v} value={v}>{v==='3d'?'实时 3D（增加制作工作）':v==='vector'?'矢量画面':'2D 像素画面'}</option>)}</select></label><small>{stack.engine.capabilities.length?stack.engine.capabilities.map(id=>capability(id)?.tech).join('、'):'基础方案包含本作所需基础实现，额外能力由引擎版本提供。'} · {stack.channelLabel??'发行渠道'} {Math.round(stack.channelRate*100)}% 额外分成</small><button className="folio-link" onClick={()=>openTools('buy')}>采购兼容引擎 →</button>
            {company&&(canOperate(company,'engine')||activeDepartments(company).some(d=>d.type==='engine_research'))?<button className="folio-link" onClick={()=>openTools('build')}>研发自有引擎 →</button>:<small>扩张后成立引擎研发部即可自研，当前可直接使用基础方案或采购授权。</small>}
          </section>}
          <details open={!segmentIds.length || endingPlatform}>
            <summary>{stack?.deviceLabel??platform?.displayNameZh??'选择平台'}　·　{segments.filter(s=>segmentIds.includes(s.id)).map(segmentName).join('、')||'选择玩家'}</summary>
            {!modern&&<label>计划首发平台<select value={effectivePlatformId} onChange={e=>setPlatformId(e.target.value)}>{platforms.map(p=><option value={p.id} key={p.id}>{p.displayNameZh}</option>)}</select></label>}
            <div data-testid="segment-multiselect">{segments.map(s=><label className="project-choice" key={s.id}><input type="checkbox" checked={segmentIds.includes(s.id)} onChange={()=>toggleSegment(s.id)}/>{segmentName(s)}</label>)}</div>
          </details>
          </div>
        </div>
        <aside aria-live="polite">
          <h3>《{current}》　<small>{draft.label}</small></h3>
          <Panels genre={genreId} theme={themeId} options={designOptionIds}/>
          <p className="blurb308">{draft.setting} · {b.move}{b.goal}。{b.rule}。</p>
          {stack?<p><b>{stack.deviceLabel}</b> · {stack.engine.label}</p>:<PlatformReference platformId={effectivePlatformId} dayIndex={dayIndex} go={onNavigate}/>}
          <div className="big-figure">{formatMoney(projectCostCents)}　约 {developmentPlan.estimatedDays} 天</div>
          {baseline&&!port&&<small>同等制作条件下沿用原设计　{formatMoney(developmentBaselineCents(baseline))} · {baseline.estimatedDays} 天</small>}
          {predecessor&&!port&&<p>{changes.length?'改动 · '+changes.join('，'):'保留原玩法'}{predecessor.themeId!==themeId?' · 更换题材':''}{(predecessor.techId??'')!==techId?' · 研究项变化':''}</p>}
          <p>{scope.size} · 预计 {formatDay(estimatedReleaseDay)} 完成，最快次日结算 · 开发费后余 {formatMoney(cashAfterReserveCents)}</p>
          {endingPlatform && <p className="negative">{t('development.platformEnding')}</p>}
          {(budgetIssue||error||isBankrupt) && <p role="alert">{error||budgetIssue||t('finance.bankrupt.blocked.create')}</p>}
          {comparison&&<p>相同方案下，近期部门任务预计节省 {comparison.estimatedDays-developmentPlan.estimatedDays} 天、{formatMoney(developmentBaselineCents(comparison)-developmentBaselineCents(developmentPlan))} 开发费。工资与租金另计。</p>}
          <CashWindow go={onNavigate} quiet cost={projectCostCents} days={developmentPlan.estimatedDays+1}/>
          <button className="btn" data-testid="confirm-create" disabled={!current||!effectivePlatformId||!segmentIds.length||!!budgetIssue||isBankrupt} onClick={handleConfirm}>开始开发 →</button>
          <button className="btn btn-secondary" onClick={()=>onNavigate('overview')}>回工作室</button>
          {matched&&<small>两作沿用「{selectedDesignLabels[0]}」 · 这次要保留这份手感吗？</small>}
          {predecessor&&!port&&company?.nextConcept?.source===predecessor.id&&<small data-testid="concept-evidence">已带入复盘构思{company.nextConcept.reason?' · '+company.nextConcept.reason:''}{company.nextConcept.evidence?' · '+company.nextConcept.evidence:''}。可自由改动，点「沿用上作」还原。</small>}
          <p className="prompt308">{port?'新设备能收回适配投入吗？':question(genreId,themeId,designOptionIds,predecessor)}</p>
          {last.length>0&&<details open={last.length>=2}><summary>我们试过什么</summary>{last.map(x=><p key={x.id}>{!port&&x.id!==predecessor?.id&&x.genreId===genreId&&x.designOptionIds?.length===4&&<button type="button" onClick={()=>{stash(remember());setDesignOptionIds([...x.designOptionIds!]);tell("已取回玩法，系列关系保持不变。")}}>取回玩法</button>}《{x.name}》 · {names(x.genreId,x.designOptionIds??[]).slice(0,2).join(' / ')} · 口碑 {wordOfMouth(x)??'待观察'}</p>)}</details>}
          {evidence&&<details><summary>参考《{evidence.name}》的玩家反馈</summary><p>{formatDay(evidence.launchDay)} 上市　{dayIndex-evidence.launchDay>365?'已超过一年，偏好可能变化。':''}</p>{responseGroups(evidence).filter(x=>segmentIds.includes(x.id)).map(x=><p key={x.key}>{x.name} · {x.comment}</p>)}</details>}
          <details><summary>制作与市场风险</summary>
          <p>{segments.filter(s=>segmentIds.includes(s.id)).map(segmentName).join('、')}　{signals?.fatigue?'相似作品密集，留意题材疲劳。':''}{signals?.repeat?'与上一作相似，老玩家可能观望。':''}</p>
          <p>{b.structure?'多段内容需要更多关卡测试。':'单局结构便于快速重试。'}{b.risky?'特殊规则增加额外的平衡验证。':''}{stack&&experience.count?'已有 '+experience.count+' 款同类制作经验。':''}工资与租金另计，团队可能提前完工。</p>
          {challengeFor(studio?themeId:undefined,designOptionIds)&&<p data-testid="theme-tradeoff">题材取舍 · {challengeFor(studio?themeId:undefined,designOptionIds)![1]}。指定特色组合增加 3% 工量并改变对应群体偏好（试玩参数，待长期验收）。</p>}
          {salesEstimate&&net>0&&<p>参考价 ${(salesEstimate.priceCents/100).toFixed(2)}，按当前分成约需 {Math.ceil(projectCostCents/net).toLocaleString()} {tradeUnit(effectivePlatformId)}收回开发费。上市后以实际成交为准。</p>}</details>
        </aside>
      </div>
    </section>
  }

  return (
    <div className="panel">
      <h2>{t('newProject.title')}</h2>
      <p className="muted" data-testid="legacy-wizard-notice" role="note">旧存档兼容向导：以下 HRB 与预算容量仅用于继续早期存档的项目口径；新档统一使用现代创作工作台（projectWork / developmentPlan）。</p>
      {predecessor && <p>{t('newProject.sequelOf').replace('{name}', predecessor.name)}</p>}
      {/* 步骤指示器 1/2 */}
      <p className="muted" style={{ fontSize: 12 }} data-testid="wizard-step">{t('newProject.step').replace('{n}', String(step))}</p>
      {isBankrupt && (
        <p className="negative" style={{ fontSize: 12, marginBottom: 12 }} role="alert">
          ⛔ {t('finance.bankrupt.blocked.create')}
        </p>
      )}
      {activeProject && (
        <p className="muted" role="status">{t('newProject.activeProjectNotice')}</p>
      )}

      {step === 1 && (
        <div >
          <section>
          <p className="muted" style={{ fontSize: 12, marginBottom: 16 }}>
            {t('newProject.form.platformHint').replace('{year}', String(year))}
          </p>
          <div style={{ maxWidth: 560 }}>
            <div className="form-row">
              <label htmlFor="new-game-name">{t('newProject.form.productName')}</label>
              <input id="new-game-name" value={productName} onChange={e => setProductName(e.target.value)} data-testid="product-name" />
            </div>
            <div className="form-row">

              <label>{t('newProject.form.genre')}</label>
              <select aria-label={t('newProject.form.genre')} value={genreId} onChange={e => {
                setGenreId(e.target.value)
                setDesignOptionIds(defaultDesignOptions())
              }}>
                {releaseGenres.map(g => (
                  <option key={g.id} value={g.id}>{g.displayNameZh} / {g.displayName}</option>
                ))}
              </select>
            </div>
            <div className="form-row">
              <label>{t('newProject.form.platform')}</label>
              {platforms.length === 0 ? (
                <p className="negative">{t('newProject.form.noPlatform')}</p>
              ) : (
                <select value={effectivePlatformId} onChange={e => setPlatformId(e.target.value)}>
                  {platforms.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.displayNameZh+' / '+p.displayName}（{p.earliestAvailabilityYear}）
                    </option>
                  ))}
                </select>
              )}
              {endingPlatform && <p className="negative" role="status">{t('development.platformEnding')}</p>}
            </div>

            <fieldset className="project-choice-group" aria-describedby="project-audience-help">
              <legend>{t('newProject.form.segmentsMulti')}</legend>
              <p id="project-audience-help">{t('newProject.form.audienceHelp')}</p>
              {segments.length === 0 ? (
                <p className="negative">{t('newProject.form.noAudience')}</p>
              ) : (
                <div className="project-audience-options" data-testid="segment-multiselect">
                  {segments.map(s => (
                    <label className="project-choice" key={s.id}>
                      <input
                        type="checkbox"
                        checked={segmentIds.includes(s.id)}
                        onChange={() => toggleSegment(s.id)}
                      />
                      <span>{segmentName(s)}</span>
                    </label>
                  ))}
                </div>
              )}
            </fieldset>
            {!developmentPlan && <fieldset className="project-choice-group" aria-describedby="project-budget-help">
              <legend>{t('newProject.form.hrb')}</legend>
              <p id="project-budget-help">{t('newProject.form.budgetHelp').replace('{base}', formatMoney(budgetCapacityCents))}</p>
              <div className="project-budget-options">
                {budgetTiers.map(({ ratio, label }) => (
                  <label className="project-choice project-budget-option" key={label}>
                    <input type="radio" name="hrb" checked={hrb === ratio} onChange={() => setHrb(ratio)} />
                    <span>
                      {t(label)}
                      <small>{t('newProject.form.budgetRatio').replace('{pct}', String(Math.round(ratio * 100)))}</small>
                    </span>
                    <strong>{formatMoney(Math.round(ratio * budgetCapacityCents))}</strong>
                  </label>
                ))}
              </div>
            </fieldset>}

          </div></section><section>

            {salesEstimate && (
              <aside className="panel" aria-label={t('newProject.marketPreview.title')}>
                <strong>{t('newProject.marketPreview.title')}</strong>
                <p>
                  {t('newProject.marketPreview.units')
                    .replace('{low}', String(salesEstimate.low)).replace('{high}', String(salesEstimate.high))}
                  {' · '}
                  {t('newProject.marketPreview.price').replace('{price}', `$${(salesEstimate.priceCents / 100).toFixed(2)}`)}
                  {' · '}
                  {t('newProject.marketPreview.competitors').replace('{count}', String(salesEstimate.competitors))}
                </p>

                <small className="muted">{projectedQuality === undefined ? t('newProject.marketPreview.assumptions')
                  : t('development.salesEstimateBasis').replace('{day}', formatDay(estimatedReleaseDay))}</small>
              </aside>
            )}
            <table className="data-table project-positioning-summary" data-testid="five-elements-summary">
              <tbody>
                {fiveElements.map(el => (
                  <tr key={el.label}>
                    <th scope="row">{el.label}</th>
                    <td>{el.value}</td>
                  </tr>
                ))}
                <tr>
                  <th scope="row">{t(developmentPlan ? 'development.baseline' : 'newProject.elements.plan')}</th>
                  <td>{formatMoney(projectCostCents)}{developmentPlan && ` · ${t('development.estimatedDays').replace('{days}', String(developmentPlan.estimatedDays))}`}</td>
                </tr>
                <tr>
                  <th scope="row">{t('newProject.elements.modules')}</th>
                  <td>
                    <div className="project-module-summary">
                      <span>{selectedDesignLabels.join('、')}</span>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        aria-expanded={editingModules}
                        aria-controls="project-module-editor"
                        onClick={() => setEditingModules(open => !open)}
                      >{t(editingModules ? 'newProject.form.closeModules' : 'newProject.form.editModules')}</button>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>

            <fieldset className="project-module-editor" id="project-module-editor" hidden={!editingModules} data-testid="release-design-slots">
              <legend>{t('newProject.form.modules')}</legend>
              {DESIGN_SLOTS.map((slot, index) => (
                <div className="form-row" key={slot}>
                  <label htmlFor={`design-${slot}`}>{t(`newProject.design.${slot}`)}</label>
                  <select id={`design-${slot}`} value={designOptionIds[index]} onChange={e => {
                    const value = e.target.value
                    setDesignOptionIds(options => options.map((option, i) => i === index ? value : option))
                  }}>
                    <option value={`${slot}-basic`}>{genreDesign[slot][0]}</option>
                    <option value={`${slot}-advanced`}>{genreDesign[slot][1]}</option>
                  </select>

                </div>
              ))}
              <p className="muted">{t('newProject.design.workload').replace('{percent}', String(Math.round(design.workloadMultiplier * 100)))}</p>
            </fieldset>

            {error && <p className="negative mb-16">{error}</p>}

            <div className="flex-gap">
              <button
                className="btn"
                onClick={handleLock}
                disabled={isBankrupt || Boolean(activeProject) || !canLock}
                aria-disabled={isBankrupt || Boolean(activeProject) || !canLock}
                title={isBankrupt ? t('finance.bankrupt.blocked.create') : undefined}
                data-testid="lock-snapshot"
              >{t('newProject.lock')}</button>
              <button className="btn btn-secondary" onClick={() => onNavigate('projects')}>{t('common.cancel')}</button>
            </div>
          </section>
        </div>
      )}

      {step === 2 && locked && (
        <>
          <div style={{ maxWidth: 560 }}>
            <p className="mb-16" data-testid="confirmed-game-name">{t('newProject.form.productName')} <strong>{gameName}</strong></p>

            {!developmentPlan && <div className="form-row">
              <label htmlFor="project-budget-base">{t('newProject.form.budgetCapacity')} ($)</label>
              <input
                id="project-budget-base"
                type="number"
                min={1000}
                step={1000}
                value={budgetCapacity}
                onChange={e => setBudgetCapacity(Number(e.target.value))}
                data-testid="budget-capacity"
              />
              <span className="muted">{t('newProject.step2.budgetShare').replace('{pct}', String(Math.round(hrb * 100)))}</span>
            </div>}

            <dl className="budget-confirmation">
              <div><dt>{t('newProject.step2.availableCash')}</dt><dd>{formatMoney(cashAvailableCents)}</dd></div>
              <div><dt>{t(developmentPlan ? 'development.baseline' : 'newProject.step2.budgetCap')}</dt><dd data-testid="budget-cap">{formatMoney(projectCostCents)}</dd></div>
              {developmentPlan ? (
                <div><dt>{t('development.duration')}</dt><dd>{t('development.estimatedDays').replace('{days}', String(developmentPlan.estimatedDays))}</dd></div>
              ) : cashAfterReserveCents >= 0 && (
                <div><dt>{t('newProject.step2.cashAfterReserve')}</dt><dd>{formatMoney(cashAfterReserveCents)}</dd></div>
              )}
            </dl>
            <p className={budgetIssue ? 'negative' : 'muted'} role="status" data-testid="budget-status">
              {budgetIssue || t(developmentPlan ? 'development.baselineNote' : 'newProject.step2.commitmentNote')}
            </p>
            {/* plannedLaunchDay 默认值（只读展示，ADJ-12 S4-2） */}
            <p className="muted" style={{ fontSize: 12, margin: '8px 0' }}>
              {founderLed ? t('newProject.founderLaunchDate') : `${t('newProject.step2.launchDay')}: ${formatDay(plannedLaunchDay)}`}
            </p>

            {error && <p className="negative mb-16">{error}</p>}

            <div className="flex-gap">
              <button className="btn btn-secondary" onClick={() => setStep(1)}>{t('newProject.prevStep')}</button>
              <button
                className="btn"
                onClick={handleConfirm}
                disabled={!canConfirm}
                aria-disabled={!canConfirm}
                title={isBankrupt ? t('finance.bankrupt.blocked.create') : undefined}
                data-testid="confirm-create"
              >{t(founderLed ? 'development.start' : 'newProject.confirm')}</button>
              <button className="btn btn-secondary" onClick={() => onNavigate('projects')}>{t('common.cancel')}</button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
