import {Glyph} from '@ui/pages/atelier-art'
import {Bulletin} from '@ui/pages/bulletin'
import {Schedule} from '@ui/pages/schedule'
import type {Dest} from '@ui/state/schedule'
import {Home} from '@ui/pages/home'
import {Headquarters} from '@ui/pages/headquarters'
import {StudioPulse} from '@ui/pages/studio-pulse'
import {Management} from '@ui/pages/management'
import {CircuitDesk} from '@ui/pages/circuit-desk'
import {SeasonDesk} from '@ui/pages/season-desk'
import {ImprintDesk} from '@ui/pages/imprint-desk'
import {InnovationDesk} from '@ui/pages/innovation-desk'
import {BusinessSignals,Destination} from '@ui/pages/business-signals'
import {IndustryDesk} from '@ui/pages/industry-desk'
import {EngineDesk} from '@ui/pages/engine-desk'
import {Chronicle} from '@ui/pages/studio-history'
import {Career} from '@ui/pages/career'
import {OrganizationDesk} from '@ui/pages/organization'
import {BusinessDevelopment} from '@ui/pages/business-development'
import {isSector} from '@content/industry-network'
import {futureBusinessDirections,type BusinessDirection} from '@content/business-directions'
import {activeDepartments,canOperate} from '@content/organization'
import {prototypeChoice} from '@content/production-scope'
import {pendingDecision} from '@content/development-decisions'
import React from 'react'
import { useGameStore, t, formatDay, formatMoney } from '@ui/state/game-store'
import { Overview } from '@ui/pages/overview'
import { Employees } from '@ui/pages/employees'
import { Hire } from '@ui/pages/hire'
import { Projects } from '@ui/pages/projects'
import { ProjectDetail } from '@ui/pages/project-detail'
import { NewProject } from '@ui/pages/new-project'
import { Finance } from '@ui/pages/finance'
import { Products } from '@ui/pages/products'
import { ProductDetail } from '@ui/pages/product-detail'
import { Market } from '@ui/pages/market'
import { Deliver } from '@ui/pages/deliver'
import { Review } from '@ui/pages/review'
import {tradeUnit} from '@content/audience-economy'
import { CompanyAlertBanner } from '@ui/components/company-alert-banner'
import type { CalendarSpeed } from '@domain/enums'

type Route = 'home' | 'organization' | 'career' | 'engine' | 'engineMarket' | 'businessDevelopment' | 'overview' | 'employees' | 'hire' | 'projects' | 'projectDetail' | 'newProject' | 'finance' | 'products' | 'productDetail' | 'market' | 'deliver' | 'review' | 'industry'
type NavigationGroup = 'company' | 'business' | 'market' | 'finance'
const companyRoutes:Route[]=['overview','organization','employees','hire','career']
const gameRoutes:Route[]=['projects','projectDetail','newProject','deliver','products','productDetail','review']
const marketRoutes:Route[]=['market','industry','engineMarket']

const PRIMARY_NAV: { key: Route; label: string; related: Route[] }[] = [
  { key: 'overview', label: 'nav.studio', related: ['employees', 'hire'] },
  { key: 'projects', label: 'nav.projects', related: ['newProject', 'projectDetail', 'deliver'] },
  { key: 'market', label: 'nav.market', related: ['products', 'productDetail', 'review', 'industry'] },
  { key: 'finance', label: 'nav.finance', related: [] },
]

const SECONDARY_NAV: Route[] = ['employees', 'hire', 'newProject', 'products', 'review']

const SPEEDS: CalendarSpeed[] = ['paused', 'slow', 'normal', 'fast', 'ultra']

export const GameShell: React.FC = () => {
  const store = useGameStore()
  const {
    dayIndex, speed, company, messages, financial,
    setSpeed, advanceDays, save, load, restartNewGame,
    locale,
  } = store

  // 中文桌面版为唯一交付界面：开局公司一律进入总部，不再因语言分叉回退旧总览
  const [route, setRoute] = React.useState<Route>(company?.organization?'home':isSector(company?.organization?.founder)?'businessDevelopment':company?.engineLab?.founder?'engine':'overview')
  const agenda=React.useRef<((tab:number)=>void)|null>(null)
  const [still,setStill]=React.useState(false)
  const [intent,setIntent]=React.useState({})
  const [businessModule,setBusinessModule] = React.useState<BusinessDirection>(company?.organization?.founder??(company?.engineLab?.founder?'engine':'game'))
  React.useEffect(()=>{
    setRoute(company?.organization?'home':isSector(company?.organization?.founder)?'businessDevelopment':company?.engineLab?.founder?'engine':'overview')
    setBusinessModule(company?.organization?.founder??(company?.engineLab?.founder?'engine':'game'))
  },[company?.id])
  const [projectDetailId, setProjectDetailId] = React.useState<string | null>(null)
  const [productDetailId, setProductDetailId] = React.useState<string | null>(null)
  /** P-09 交付页入口项目（仅 projectDetail 交付按钮跳转） */
  const [deliverProjectId, setDeliverProjectId] = React.useState<string | null>(null)
  /** P-02 → P-03 类别预填（规格 §2 P-02 跳转） */
  const [prefillGenreId, setPrefillGenreId] = React.useState<string | undefined>(undefined)
  const [predecessorProductId, setPredecessorProductId] = React.useState<string | undefined>(undefined)
  const latest=store.products.at(-1)
  const decision=store.projects.find(prototypeChoice)
  const devDecisionProject=store.projects.find(pendingDecision)
  const [dismissedHonor,setDismissedHonor]=React.useState<string|undefined>(undefined)
  const latestHonor=company?store.game?.world.historyLog?.find(e=>e.honor&&e.day>=company.foundingDay&&e.id!==dismissedHonor):undefined
  const reportAge=latest?dayIndex-latest.launchDay:0
  const latestSales=latest?.salesByPeriod.filter(r=>r.dayIndex>dayIndex-7).reduce((a,r)=>a+r.grossUnits,0)
  React.useEffect(()=>{document.querySelector('.content-area')?.scrollTo?.(0,0)},[route,projectDetailId])
  const tutorial = store.game?.getOpeningTutorialProgress()
  const groupedNavigation=!!company?.openingScenario
  const companyDepartments=company?activeDepartments(company):[]
  const gameAvailable=canOperate(company,'game')||companyDepartments.some(d=>d.type==='game_production')
  const engineAvailable=canOperate(company,'engine')||companyDepartments.some(d=>d.type==='engine_research')
  const currentGroup:NavigationGroup=companyRoutes.includes(route)?'company':marketRoutes.includes(route)?'market':route==='finance'?'finance':'business'
  const activeBusiness:BusinessDirection=route==='engine'?'engine':gameRoutes.includes(route)?'game':businessModule
  const navText=(zh:string,en:string)=>locale==='zh-CN'?zh:en

  const handleNavigate = (r: string, param?: string) => {
    if(r==='credit'){setRoute('finance');setIntent({page:3});return}
    setIntent({})
    if(r==='opportunity'&&param){
      const {k,...target}=JSON.parse(param)
      setIntent(target);setBusinessModule(k)
      setRoute(k==='engine'&&engineAvailable?'engine':k==='game'&&gameAvailable?'projects':'businessDevelopment')
      return
    }
    if(isSector(r)){setBusinessModule(r);setRoute('businessDevelopment');return}
    if(groupedNavigation&&r==='engine'&&!engineAvailable)r='engineMarket'
    if(company?.organization&&!canOperate(company,'game')&&!activeDepartments(company).some(d=>d.type==='game_production')&&['newProject','sequel','projects','projectDetail','deliver','review','products'].includes(r)){setRoute('organization');return}
    if(r==='engine')setBusinessModule('engine')
    if(gameRoutes.includes(r as Route)||r==='sequel')setBusinessModule('game')
    if (r === 'newProject' || r === 'sequel') {
      setPrefillGenreId(r === 'newProject' ? param : undefined)
      setPredecessorProductId(r === 'sequel' ? param : undefined)
      setRoute('newProject')
      return
    }
    if (r === 'productDetail' && param) {
      setProductDetailId(param)
      setRoute('productDetail')
      return
    }
    if (r === 'deliver' && param) {
      setDeliverProjectId(param)
      setRoute('deliver')
      return
    }
    if (r === 'projectDetail' && param) {
      setProjectDetailId(param)
      setRoute('projectDetail')
    } else {
      setProjectDetailId(null)
      setRoute(r as Route)
    }
  }
  const openBusiness=(module:BusinessDirection)=>{
    setIntent({});setBusinessModule(module)
    if((module==='game'||module==='engine')&&canOperate(company,module))handleNavigate(module==='engine'?'engine':'projects')
    else setRoute('businessDevelopment')
  }
  const openGroup=(group:NavigationGroup)=>{
    if(group===currentGroup&&route!=='home')return
    if(group==='company')handleNavigate(company?.organization?'organization':'overview')
    else if(group==='business')openBusiness(businessModule)
    else handleNavigate(group)
  }

  // Simple game tick when speed is not paused - we just step days synchronously
  React.useEffect(() => {
    if (speed === 'paused') return
    const interval = setInterval(() => {
      advanceDays(1)
    }, speed === 'slow' ? 4000 : speed === 'normal' ? 1500 : speed === 'fast' ? 600 : 250)
    return () => clearInterval(interval)
  }, [speed, advanceDays])

  const distressed=company?.status==='bankrupt' && company.openingScenario
  const ended=company?.status==='dissolved' && company.openingScenario
  const archived=company?.archivedDay!==undefined
  const jump=(k:Dest,id?:string)=>{
    document.querySelector<HTMLDialogElement>('.lo-home[open]')?.close()
    useGameStore.setState({stopTarget:null,pauseReport:''})
    if(archived||ended)return
    if(distressed||k==='finance')handleNavigate('finance')
    else if(k==='organization')handleNavigate('organization')
    else if(k==='game'&&id)handleNavigate('projectDetail',id)
    else if(k==='engine'&&!engineAvailable)handleNavigate('engineMarket')
    else openBusiness(k)
  }
  const openingGuide = !ended && !distressed && !isSector(company?.organization?.founder) && !company?.engineLab?.founder && tutorial && !tutorial.completed && route === 'overview' && (
            <section className="panel opening-guide" aria-labelledby="opening-guide-title">
              <h2 id="opening-guide-title">{t(`opening.${tutorial.scenario}.title`)}</h2>
              <p>{t(`opening.${tutorial.scenario}.guide`)}</p>
              <ul className="opening-goals">
                <li data-done={tutorial.hasProject}>{t('opening.goal.project')}</li>
                <li data-done={tutorial.released}>{t('opening.goal.release')}</li>
                <li data-done={tutorial.madeSale}>{t('opening.goal.sale')}</li>
                <li data-done={!!company?.lastReviewId}>查看经营复盘</li>
                {tutorial.scenario==='founder'&&<li data-done={!!company?.learnedFromReview}>保存下作构思</li>}
                {tutorial.scenario !== 'competition' && <li data-done={tutorial.hasReserve}>{t('opening.goal.reserve')}</li>}
              </ul>
              <div className="flex-gap">
                {tutorial.scenario === 'rescue' && <button className="btn btn-secondary" onClick={() => handleNavigate('finance')}>{t('nav.finance')}</button>}
                {tutorial.scenario === 'competition' && <button className="btn btn-secondary" onClick={() => handleNavigate('market')}>{t('nav.market')}</button>}
                {!tutorial.hasProject && <button className="btn" onClick={() => handleNavigate('newProject')}>{t('nav.newProject')}</button>}
                {tutorial.hasProject && !tutorial.released && <button className="btn" onClick={() => handleNavigate('projects')}>{t('nav.projects')}</button>}
                {tutorial.released && <button className="btn" onClick={() => handleNavigate('review')}>{t('nav.review')}</button>}
              </div>
            </section>
          )
  const renderContent = () => {
    switch (route) {
      case 'organization': return <OrganizationDesk go={handleNavigate}/>
      case 'businessDevelopment': return <BusinessDevelopment direction={businessModule} go={handleNavigate}/>
      case 'career': return <Career go={handleNavigate}/>
      case 'industry': return <IndustryDesk/>
      case 'engine': return <EngineDesk key={company?.id+'-engine'} go={handleNavigate}/>
      case 'engineMarket': return <EngineDesk key={company?.id+'-market'} go={handleNavigate} marketOnly/>
      case 'home': return <Home key={company?.id} focus={businessModule} pick={setBusinessModule} enter={openBusiness} go={handleNavigate} jump={jump} agenda={n=>agenda.current?.(n)} still={still} quiet={()=>setStill(!still)} blocked={!!(archived||ended||distressed||decision)}/>
      case 'overview': return <Overview onNavigate={handleNavigate} guide={openingGuide} />
      case 'market': return company?.organization?<BusinessSignals current={businessModule} go={handleNavigate}/>:<Market onNavigate={handleNavigate} />
      case 'employees': return <Employees />
      case 'hire': return <Hire onNavigate={handleNavigate} />
      case 'projects': return <Projects onNavigate={handleNavigate} />
      case 'projectDetail': return projectDetailId ? <ProjectDetail key={projectDetailId} projectId={projectDetailId} onNavigate={handleNavigate} /> : <Projects onNavigate={handleNavigate} />
      case 'newProject': return <NewProject key={predecessorProductId ?? prefillGenreId ?? 'new'} onNavigate={handleNavigate} initialGenreId={prefillGenreId} predecessorProductId={predecessorProductId} />
      case 'finance': return <Finance initialLoan={'page' in intent&&intent.page===3} onNavigate={handleNavigate} />
      case 'products': return <Products onNavigate={handleNavigate} />
      case 'productDetail': return productDetailId ? <ProductDetail productId={productDetailId} onNavigate={handleNavigate} /> : <Products onNavigate={handleNavigate} />
      case 'deliver': return deliverProjectId ? <Deliver projectId={deliverProjectId} onNavigate={handleNavigate} /> : <Projects onNavigate={handleNavigate} />
      case 'review': return <Review onNavigate={handleNavigate} />
      default: return <Overview onNavigate={handleNavigate} guide={openingGuide} />
    }
  }

  // CODE-07A 全局层：顶栏可用现金 + 公司级现金跑道（月），<2.0 红 <4.0 橙
  const runwayMonths = financial?.runwayMonths
  const runwayColor =
    runwayMonths === undefined ? '#9ab7d3'
      : runwayMonths < 2.0 ? '#b3423a'
        : runwayMonths < 4.0 ? '#e8912d'
          : '#9ab7d3'
  const runwayText =
    runwayMonths === undefined ? '—'
      : Number.isFinite(runwayMonths)
        ? t('topbar.runwayMonths').replace('{months}', runwayMonths.toFixed(1))
        : t('topbar.runwayInfinity')

  return (
    <div className="app-shell" data-kind={activeBusiness} data-route={route}>
      <header className="top-bar">
        <div className="studio-brand"><h1>{t('app.title')}</h1>{company?.organization&&<button className="lo-open home-entry" aria-current={route==='home'?'page':undefined} onClick={()=>handleNavigate('home')}><Glyph kind="company"/>总部</button>}<Headquarters initial={currentGroup==='business'&&company?.organization?.businesses.includes(activeBusiness)?activeBusiness:company?.organization?.founder??'game'} enter={openBusiness} go={handleNavigate} blocked={!!(archived||ended||distressed||decision)}/><StudioPulse kind={currentGroup==='business'&&company?.organization?.businesses.includes(activeBusiness)?activeBusiness:company?.organization?.founder??'game'}/></div>
        <div className="day-label">{formatDay(dayIndex)}</div>
        <div className="masthead-cash">{t('overview.cash')} <strong>{formatMoney(company?.cashBalanceCents ?? 0)}</strong></div>
        <div className="controls">
          {SPEEDS.map(s => (
            <button
              key={s} disabled={archived||!!ended||!!decision&&!distressed}
              className={`btn ${speed === s ? '' : 'btn-secondary'} btn-small`}
              aria-pressed={speed === s}
              onClick={() => setSpeed(s)}
            >
              {t(`gameCalendar.speed.${s}`)}
            </button>
          ))}
          <button className="btn btn-secondary btn-small" disabled={archived||!!ended||!!decision&&!distressed} onClick={() => advanceDays(30)}>+30d</button>
          <Schedule control={agenda} navigate={handleNavigate} jump={jump} blocked={!!(archived||ended||decision&&!distressed)}/>
          <button className="btn btn-secondary btn-small" title={store.saveFailed?'保存失败，点击重试':store.savedDay!=null?'最近成功保存 · '+formatDay(store.savedDay):'保存当前进度'} onClick={save}>{store.saveFailed?'重试保存':t('button.save')}</button>
          <button className="btn btn-secondary btn-small" onClick={()=>void load()}>{t('button.load')}</button>
        </div>
      </header>

      {/* 槽位 A：公司级横幅（全局唯一，不随页面切换消失，DESIGN-UI-LAYER §2.1）；四分支 + GAME OVER 重开 */}
      {!distressed && !ended && <CompanyAlertBanner
        company={company}
        crisis={financial}
        onNavigate={(r) => handleNavigate(r ?? 'finance')}
        onRestart={() => { void restartNewGame() }}
      />}

      <div className="main-layout">
        <nav className="sidebar" aria-label={navText('主要功能','Main navigation')}>
          <div className="masthead-nav">
            {groupedNavigation?([
              {key:'company',label:navText('企业','Company')},
              {key:'business',label:navText('业务','Business')},
              {key:'market',label:navText('市场','Market')},
              {key:'finance',label:t('nav.finance')},
            ] as const).map(item=><button key={item.key} aria-current={route!=='home'&&currentGroup===item.key?'page':undefined} onClick={()=>openGroup(item.key)}><Glyph kind={item.key}/>{item.label}</button>):
            PRIMARY_NAV.map(item => (
              <button key={item.key} aria-current={route === item.key || item.related.includes(route) ? 'page' : undefined} onClick={() => handleNavigate(item.key)}>
                {t(item.label)}
              </button>
            ))}
          </div>
          <div className="masthead-subnav" hidden={route==='home'}>
            {groupedNavigation&&<><Management go={handleNavigate} initial={currentGroup==='business'&&company?.organization?.businesses.includes(activeBusiness)?activeBusiness:company?.organization?.founder??'game'} grow={()=>handleNavigate('organization')}/><CircuitDesk initial={currentGroup==='business'&&company?.organization?.businesses.includes(activeBusiness)?activeBusiness:company?.organization?.founder??'game'}/><SeasonDesk/></>}
            {groupedNavigation&&currentGroup==='company'&&<>
              <button aria-current={route==='overview'?'page':undefined} onClick={()=>handleNavigate('overview')}>{t('nav.studio')}</button>
              {company?.organization&&<button aria-current={route==='organization'?'page':undefined} onClick={()=>handleNavigate('organization')}>{navText('企业管理','Management')} · {['创业期','成长期','扩张期','成熟期','集团化期'][company.organization.stage]}</button>}
              {(['employees','hire'] as const).map(key=><button key={key} aria-current={route===key?'page':undefined} onClick={()=>handleNavigate(key)}>{t('nav.'+key)}</button>)}
              <InnovationDesk initial={company?.organization?.founder??'game'}/><ImprintDesk initial={company?.organization?.founder??'game'}/>
              <button aria-current={route==='career'?'page':undefined} onClick={()=>handleNavigate('career')}>{navText('经营生涯','Career')}</button>
            </>}
            {groupedNavigation&&currentGroup==='business'&&route!=='home'&&<>
              <InnovationDesk initial={activeBusiness}/><ImprintDesk initial={activeBusiness}/>
              <select className="business-switch" aria-label={navText('选择业务','Select business')} value={activeBusiness} onChange={e=>openBusiness(e.target.value as BusinessDirection)}>
                <option value="game">{navText(canOperate(company,'game')?'游戏开发 · 已开放':gameAvailable?'游戏开发 · 待原型验证':'游戏开发 · 待解锁（扩张期＋原型）',canOperate(company,'game')?'Game development · Available':gameAvailable?'Game development · Prototype':'Game development · Locked (Expansion + prototype)')}</option>
                <option value="engine">{navText(canOperate(company,'engine')?'引擎开发 · 已开放':engineAvailable?'引擎开发 · 待作品验证':'引擎开发 · 待解锁（扩张期＋自研验证）',canOperate(company,'engine')?'Engine development · Available':engineAvailable?'Engine development · Internal':'Engine development · Locked (Expansion + validation)')}</option>
                {futureBusinessDirections.map(direction=><option key={direction.id} value={direction.id}>{navText(direction.name+(canOperate(company,direction.id)?' · 已开放':' · 待解锁（扩张期＋部门验证）'),direction.english+(canOperate(company,direction.id)?' · Available':' · Locked'))}</option>)}
              </select>
              {route!=='businessDevelopment'&&activeBusiness==='game'&&(['projects','newProject','products','review'] as const).filter(key=>canOperate(company,'game')||key==='projects'||key==='newProject').map(key=><button key={key} aria-current={route===key?'page':undefined} onClick={()=>handleNavigate(key)}>{t('nav.'+key)}</button>)}
              {route!=='businessDevelopment'&&activeBusiness==='engine'&&<button aria-current={route==='engine'?'page':undefined} onClick={()=>handleNavigate('engine')}>{navText('研发工作台','Workbench')}</button>}
              {route!=='businessDevelopment'&&(activeBusiness==='engine'||activeBusiness==='game')&&!canOperate(company,activeBusiness)&&<button onClick={()=>setRoute('businessDevelopment')}>{navText('开放条件','Requirements')}</button>}
            </>}
            {groupedNavigation&&currentGroup==='market'&&<>
              <Bulletin archive={()=>handleNavigate('industry')}/>
              <button aria-current={route==='market'?'page':undefined} onClick={()=>handleNavigate('market')}>{t('nav.market')}</button>
              <button aria-current={route==='engineMarket'?'page':undefined} onClick={()=>handleNavigate('engineMarket')}>{navText('引擎采购','Engine marketplace')}</button>
              <button aria-current={route==='industry'?'page':undefined} onClick={()=>handleNavigate('industry')}>{navText('产业档案','Industry archive')}</button>
            </>}
            {groupedNavigation&&currentGroup==='finance'&&<button aria-current="page" onClick={()=>handleNavigate('finance')}>{navText('公司账目','Company accounts')}</button>}
            {!groupedNavigation&&SECONDARY_NAV.map(key => (
              <button key={key} aria-current={route === key ? 'page' : undefined} onClick={() => handleNavigate(key)}>{t(`nav.${key}`)}</button>
            ))}
            {latest && company?.openingScenario && currentGroup==='business'&&activeBusiness==='game'&&route!=='businessDevelopment'&& <button className="sales-link" onClick={()=>handleNavigate('projectDetail',latest.sourceProjectId)}>《{latest.name}》近 7 天卖出 {latestSales?.toLocaleString()} {!latest.press?'笔（旧版）':tradeUnit(latest.supportedPlatformIds[0]??'')} →</button>}
            <div className="masthead-reserve">
              <span data-testid="topbar-available-cash">{t('topbar.availableCash')} {financial ? formatMoney(financial.availableCashCents) : '—'}</span>
              {!company?.openingScenario && <span data-testid="topbar-runway" data-risk={runwayColor !== '#9ab7d3'}>{t('topbar.runway')} {runwayText}</span>}
            </div>
          </div>
        </nav>

        <main className="content-area" data-route={route}>
          {distressed && <section className="panel" data-testid="rescue-window">
            <h2>{company.bankruptcyPhase==='winddown'?'清算准备期':'资金周转困难 · 可以重组'}</h2>
            <p>账上 {formatMoney(company.cashBalanceCents)}　恢复目标 {formatMoney(store.game?.recoveryTargetCents??0)}　近 30 天现金净流入须不低于零。</p>
            <p>{company.bankruptcyPhase==='winddown'?'最后恢复期限，届满后的月末结算':'下一次重组评估'}　{formatDay(company.restructuringDeadlineDay??dayIndex)}。{company.bankruptcyPhase==='restructuring' && !company.loan?.installments.some(i=>i.paidDay===undefined)?'可在财务页申请周转贷款，注意每月偿还本息。':'旧作收入仍可帮助恢复。'} 资金达标后次日结算时复核。</p>
            {route!=='finance'&&<button className="btn" onClick={()=>handleNavigate('finance')}>查看账目与还款计划</button>}
          </section>}
          {!ended&&!distressed&&decision&&(route!=='projectDetail'||projectDetailId!==decision.id)&&<button className="btn" onClick={()=>handleNavigate('projectDetail',decision.id)}>测试团队在等你决定自创模式的方向 →</button>}
          {!ended&&!distressed&&devDecisionProject&&(route!=='projectDetail'||projectDetailId!==devDecisionProject.id)&&<button className="btn btn-secondary" data-testid="dev-decision-prompt" onClick={()=>handleNavigate('projectDetail',devDecisionProject.id)}>《{devDecisionProject.name}》开发中出现了一个决定，去看看 →</button>}
          {!ended&&!distressed&&latestHonor&&<div className="honor-toast" data-testid="honor-notice"><b>产业年鉴 · {latestHonor.honor}</b>　{latestHonor.text}
            <button className="folio-link" onClick={()=>handleNavigate('industry')}>查看产业档案 →</button>
            <button className="folio-link" onClick={()=>setDismissedHonor(latestHonor.id)}>知道了</button></div>}
          {!ended&&!distressed&&latest&&reportAge>=7&&route==='overview'&&<button className="folio-link" onClick={()=>handleNavigate('projectDetail',latest.sourceProjectId)}>《{latest.name}》{reportAge>=30?'首月':'首周'}报告已出 · 查看口碑与回本情况 →</button>}
          {archived ? <Career go={handleNavigate}/> : ended ? <section className="panel" data-testid="terminal-summary"><small>经营档案 · {formatDay(dayIndex)}</small><h1>公司正式清算</h1>
          <p>重组期内未能达到恢复条件，经营已经结束。最后一笔清算前的账面余额 {formatMoney(store.transactions.filter(t=>t.status==='posted').reduce((s,t)=>s+t.amountCents,0))}。</p>
          {company.engineLab&&<p>共发布 {company.engineLab.releases.length} 个引擎版本，签署 {company.engineLab.deals.length} 份授权，收到 {formatMoney(company.engineLab.deals.reduce((s,d)=>s+d.fee,0))}。</p>}<Chronicle/><h2>留下了 {store.products.length} 部作品</h2>
          {store.products.map(g=><p key={g.id}>《{g.name}》 · {formatDay(g.launchDay)} 上市 · {g.salesByPeriod.reduce((s,r)=>s+r.grossUnits,0).toLocaleString()} 次成交</p>)}
          <Career go={handleNavigate}/><button className="btn" onClick={()=>{if(window.confirm('清除本局存档并重新开始？'))void restartNewGame()}}>重新开局</button></section> : distressed && route!=='finance' && route!=='career' && !(route==='engine'&&company.engineLab?.founder) ? null : <Destination.Provider value={intent}>{renderContent()}</Destination.Provider>}
        </main>
      </div>

      {store.pauseReport&&!(route==='projectDetail'&&devDecisionProject&&projectDetailId===devDecisionProject.id)&&<div className="lo-delay" role="status">{store.pauseReport}{store.stopTarget&&!ended&&!archived&&<button className="handle-now" onClick={()=>jump(store.stopTarget!.kind,store.stopTarget!.id)}>前往处理</button>}<button onClick={()=>useGameStore.setState({pauseReport:'',stopTarget:null})}>知道了</button></div>}
      <div className="message-overlay">
        {messages.filter((m,i)=>m.type==='error'||i===messages.length-1).map(m => (
          <div key={m.id} className={`message-toast ${m.type}`}>{m.text}</div>
        ))}
      </div>
    </div>
  )
}
