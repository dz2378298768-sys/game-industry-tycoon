import {sectorName} from '@content/industry-network'
import {Loft} from './loft'
import {dayIndexToGregorian} from '@domain/value-objects/day-index'
import {studioWork} from '@content/studio-work'
import { monthlyRent } from '@content/rent'
import {StudioLab} from './studio-lab'
import {Shelf} from './studio-shelf'
import React from 'react'
import { useGameStore, t, formatMoney } from '@ui/state/game-store'
import { content } from '@infrastructure/loading/content-loader'
import { completionRatio, developmentStageProgress } from '@simulation/systems/project-progress'
import { developmentBaselineCents } from '@simulation/systems/development-plan'
import marketRegions from '@content/market_regions.json'

interface Props { onNavigate: (route: string, id?: string) => void; guide?: React.ReactNode }

const workshopArt = new URL('../art/arcade-workshop.jpg', import.meta.url).href
const officeArt = new URL('../art/studio-office.jpg', import.meta.url).href

export const Overview: React.FC<Props> = ({ onNavigate, guide }) => {
  const [section,setSection]=React.useState<'operations'|'research'|'games'|'staff'>('operations')
  const { company, employees, projects, products, game, establishStudio, locale } = useGameStore()
  const team=company?.studioEstablished&&game?studioWork(company,employees,game.world.products,game.calendar.currentDayIndex):null
  const canEstablish = game?.canEstablishStudio() ?? false

  const project = projects.find(p => p.phase !== 'LAUNCHED' && p.phase !== 'CANCELLED')
  const progress = project ? Math.round((project.founderLed ? developmentStageProgress(project) : completionRatio(project, 'programming')) * 100) : 0
  const hiredEmployees = employees.filter(e => e.status === 'hired')

  const city = content.cities.find(c => c.id === company?.cityId)
  const market = marketRegions.find(region => region.id === company?.startingMarketId)
  const location = locale === 'zh-CN' ? market?.displayNameZh ?? city?.displayNameZh : market?.displayName ?? city?.displayName
  const hasOffice = company?.studioEstablished ?? hiredEmployees.length > 0

  const modern=!!company?.openingScenario && locale==='zh-CN'
  const visible=(key:typeof section)=>!modern||section===key
  return (
    <div className={modern?'overview-dashboard':undefined}>
      <div className="overview-main">
      {company && (
        <section className="studio-folio" aria-label={t('overview.title')}>
          <figure className="studio-scene" data-scene={hasOffice ? 'office' : 'workshop'}>
            {modern&&company.organization&&game&&<div className="lo-live"><Loft kind={company.organization.founder} stage={company.organization.stage} people={hiredEmployees.length} year={dayIndexToGregorian(game.calendar.currentDayIndex).year} seed={Math.floor(game.calendar.currentDayIndex/30)}/></div>}
            <img src={hasOffice ? officeArt : workshopArt} alt={t(hasOffice ? 'folio.office' : 'folio.workshop')} />
            {company.organization&&<button className="lo-tour" onClick={()=>document.querySelector<HTMLButtonElement>('.home-entry,.lo-exhibit')?.click()}>参观总部 ↗</button>}
            <figcaption><strong>{company.name}</strong>{location && <span>{location}</span>}</figcaption>
          </figure>
          <div className="studio-operations">
            {modern&&company.organization&&!company.organization.businesses.includes('game')&&!project?<><h2>{sectorName[company.organization.founder]}</h2>
              <button className="btn folio-action" onClick={()=>onNavigate(company.organization!.founder)}>继续经营 →</button></>:<>
            <div className="folio-kicker">{t('folio.currentProject')}</div>
            <h2>{project?.productName || project?.name || t(products.length ? 'folio.nextProject' : 'folio.firstProject')}</h2>
            {project ? (
              <>
                <div className="folio-progress-label">
                  <span>{t(project.isPaused ? 'project.filter.paused' : `phase.${project.phase}`)}</span>
                  <strong>{progress}%</strong>
                </div>
                <progress max={100} value={progress} aria-label={t('project.fields.progress')} />
                <button className="btn folio-action" onClick={() => onNavigate('projectDetail', project.id)}>{t('folio.openProject')}</button>
                <dl className="folio-spend">
                  <div><dt>{t('project.fields.budgetSpent')}</dt><dd>{formatMoney(project.budgetSpentCents)}</dd></div>
                  <div><dt>{t(project.developmentPlan ? 'development.baseline' : 'project.fields.budget')}</dt><dd>{formatMoney(project.developmentPlan ? developmentBaselineCents(project.developmentPlan) : project.budgetTotalCapCents)}</dd></div>
                </dl>
              </>
            ) : (
              <button className="btn folio-action" onClick={() => onNavigate('newProject')}>{t('folio.startProject')}</button>
            )}
            </>}
            <div className="folio-links">
              <button className="folio-link" onClick={() => onNavigate('market')}>{t('folio.viewMarket')} <span aria-hidden="true">→</span></button>
              {hasOffice && <button className="folio-link" onClick={() => onNavigate('hire')}>{t('folio.hireTeam')} <span aria-hidden="true">→</span></button>}
            </div>
          </div>
        </section>
      )}

      </div>
      <aside className="overview-side">
      {modern&&<div className="dashboard-tabs" role="group" aria-label="工作室面板">
        {([['operations','经营'],['research','研究'],['games','作品'],['staff','团队']] as const).map(([id,label])=><button key={id} type="button" aria-pressed={section===id} onClick={()=>setSection(id)}>{label}</button>)}
      </div>}
      <div className="dashboard-body">
      {visible('operations')&&guide}
      {visible('operations')&&team&&company&&locale==='zh-CN'&&<section className="panel">
        <h2>工作室经营　·　{team.staff.length} 人在职</h2>
        <p>每月固定开支 {formatMoney(monthlyRent(company)+team.staff.reduce((s,e)=>s+e.salaryMonthlyCents,0))}　包含房租和员工工资。</p>
        {project&&<p>《{project.name}》 · {project.teamAssignments.length} 人协助开发</p>}
        <p>试玩推广　{!team.creative.length?'暂无可用的游戏制作人员。':!company.organization&&!team.free?'团队正在服务引擎客户。':team.recent.length?team.recent.map(p=>'《'+p.name+'》').join('、')+' 共享推广人手。':'暂时没有发售 90 天内的新作。'}</p>
        <p>引擎接入　{team.installed} 份服务合同 · 还能接 {team.free} 份。{team.installed>team.capacity?'有人离职，需要补招。':''}</p>
        <button className="btn btn-secondary" onClick={()=>onNavigate('hire')}>查看招聘成本</button>{' '}
        <button className="btn btn-secondary" onClick={()=>onNavigate('finance')}>查看收支</button>
      </section>}
      {visible('research')&&company?.openingScenario && locale==='zh-CN' && <StudioLab go={onNavigate}/>}
      {visible('games')&&company?.openingScenario && locale==='zh-CN' && products.length>0 && <Shelf products={products} go={onNavigate} busy={Boolean(project)}/>}
      {modern&&visible('games')&&!products.length&&<p className="panel">首款游戏上市后，作品与市场反馈会出现在这里。</p>}
      {modern&&visible('staff')&&!hiredEmployees.length&&<p className="panel">目前没有员工。成立工作室后可以招聘。</p>}
      {visible('operations')&&company?.studioEstablished === false && (
        <section className="panel">
          <h2>{t('studio.title')}</h2>
          <p>{company.engineLab?.founder?(canEstablish?'授权收入已经覆盖研发投入，可以成立工作室了。':'授权收入超过引擎研发投入后，即可组建工作室。'):t(canEstablish ? 'studio.ready' : 'studio.hireLocked')}</p>
          {locale==='zh-CN'&&<p>当前月租 {formatMoney(monthlyRent(company))}，成立工作室后为 {formatMoney(monthlyRent({...company,studioEstablished:true}))}。招聘后另付工资。</p>}
          {canEstablish && <button className="btn" onClick={establishStudio}>{t('studio.establish')}</button>}
        </section>
      )}

      {visible('staff')&&hiredEmployees.length > 0 && <div className="panel">
        <h2>{t('overview.recentEmployees')}</h2>
        {hiredEmployees.length === 0 ? (
          <p className="muted">—</p>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>{t('employee.fields.name')}</th>
                <th>{t('employee.fields.role')}</th>
                <th>{t('employee.fields.skillLevel')}</th>
                <th>{t('employee.fields.salary')}</th>
              </tr>
            </thead>
            <tbody>
              {hiredEmployees.slice(0, 8).map(emp => (
                <tr key={emp.id}>
                  <td>{emp.name}</td>
                  <td>{t(`employee.role.${emp.role}`)}</td>
                  <td>{emp.skillLevel}</td>
                  <td>{formatMoney(emp.salaryMonthlyCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {hiredEmployees.length > 0 && (
          <button className="btn btn-secondary btn-small mt-16" onClick={() => onNavigate('employees')}>
            {t('common.back')} → {t('nav.employees')}
          </button>
        )}
      </div>}

      {!(company?.openingScenario && locale==='zh-CN') && projects.length > 0 && <div className="panel">
        <h2>{t('overview.recentProjects')}</h2>
        {projects.length === 0 ? (
          <p className="muted">—</p>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>{t('project.fields.name')}</th>
                <th>{t('project.fields.phase')}</th>
                <th>{t('project.fields.progress')}</th>
              </tr>
            </thead>
            <tbody>
              {projects.slice(0, 10).map(p => {
                const ratio = p.founderLed ? developmentStageProgress(p) : completionRatio(p, 'programming')
                return (
                  <tr key={p.id}>
                    <td>{p.name}</td>
                    <td>
                      <span className={`badge ${p.isPaused ? 'paused' : p.phase === 'CANCELLED' ? 'danger' : 'active'}`}>
                        {t(`phase.${p.phase}`)}
                      </span>
                    </td>
                    <td style={{ width: 200 }}>
                      <div className="progress-bar">
                        <div className="fill" style={{ width: `${Math.round(ratio * 100)}%` }} />
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>}

      {!(company?.openingScenario && locale==='zh-CN') && products.length > 0 && <div className="panel">
        <h2>{t('overview.products')}</h2>
        {products.length === 0 ? (
          <p className="muted">—</p>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>{t('overview.product.name')}</th>
                <th>{t('overview.product.genre')}</th>
                <th>{t('overview.product.designQuality')}</th>
                <th>{t('overview.product.implementationQuality')}</th>
                <th>{t('overview.product.completeness')}</th>
              </tr>
            </thead>
            <tbody>
              {products.map(p => (
                <tr key={p.id}>
                  <td>{p.name}</td>
                  <td>{p.genreId}</td>
                  {/* FIX-1：不合成平均分，五维逐项展示；D-02 产品五维向量尚未接线 → fail-closed '—' */}
                  <td data-testid="quality-design">—</td>
                  <td data-testid="quality-implementation">—</td>
                  <td data-testid="quality-completeness">—</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>}
      </div>
      </aside>
    </div>
  )
}
