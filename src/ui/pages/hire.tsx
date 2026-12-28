import {monthlyRent} from '@content/rent'
import {citySalaryMultiplier} from '@content/queries'
import {candidateName} from '@domain/value-objects/personnel-candidates'
import {getLocale} from '@i18n'
const pay=(c:number)=>getLocale()==='zh-CN'?'$'+(c/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}):formatMoney(c)
import React, { useMemo, useState } from 'react'
import { useGameStore, t, formatMoney } from '@ui/state/game-store'
import type { Candidate } from '@domain/entities/personnel'

interface Props {
  /** 保留签名兼容（顶栏导航注入）；P-05 候选池流程内无页面跳转 */
  onNavigate?: (route: string) => void
}

const DISCIPLINE_LABELS: Record<Candidate['discipline'], string> = {
  design: 'employee.role.designer',
  code: 'employee.role.programmer',
  art: 'employee.role.artist',
  qa: 'employee.role.qa',
  // S5-1：候选池固定 4 学科，audio 不参与；枚举兜底文案（不应出现）
  audio: 'employee.discipline.audio',
}

/**
 * P-05 招聘与人才配置（S05，批次 07A）：
 *  - 候选池卡片列表（D-03 Candidate，S5-1 每日刷新 5 名 / 4 学科 / 档位 0..5）；
 *    手填姓名/薪资表单移除（代码保留见 git 历史，ADJ-12 §S5 两档）。
 *  - 池空 → "本周无候选"（fail-closed，不伪造候选）。
 *  - 确认卡：中介费 $Y（一次性，= 月薪 × recruitFeeMonths，ADJ-12 S5-3）+ 月薪承诺 $Z/月。
 *  - 招聘后影响预览：可用现金 前→后、跑道 前→后（同源领域公式，game-world.previewRecruitImpact）。
 *  - 破产 → aria-disabled + finance.bankrupt.blocked.hire（沿用）。
 */
export const Hire: React.FC<Props> = ({ onNavigate }) => {
  const store=useGameStore()
  const {
    company, employees,
    listCandidates, recruitFromCandidate, previewRecruitImpact,
  } = useGameStore()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)

  const candidates = listCandidates()
  const preview = selectedId === null ? null : previewRecruitImpact(selectedId)
  const selected = candidates.find((c) => c.candidateId === selectedId) ?? null

  const hiredCount = employees.filter((e) => e.status === 'hired').length
  const capacity = company?.managementCapacity ?? 0
  const isBankrupt = company?.status === 'bankrupt'
  const atCapacity = hiredCount >= capacity

  const grouped = useMemo(() => {
    const map = new Map<Candidate['discipline'], Candidate[]>()
    for (const c of candidates) {
      const arr = map.get(c.discipline) ?? []
      arr.push(c)
      map.set(c.discipline, arr)
    }
    return [...map.entries()]
  }, [candidates])

  const handleConfirm = () => {
    if (!selected) return
    if (!confirming) { setConfirming(true); return }
    const r = recruitFromCandidate(selected.candidateId)
    if (r.success) {
      setSelectedId(null)
      setConfirming(false)
    }
  }

  const blocked = isBankrupt || atCapacity
  if (company?.studioEstablished === false) {
    return <section className="panel"><h2>{t('hire.title')}</h2><p>{t('studio.hireLocked')}</p>
      <button className="btn btn-secondary" onClick={() => onNavigate?.('overview')}>{t('nav.overview')}</button>
    </section>
  }

  return (
    <div className="panel">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <h2>{t('hire.title')}</h2>
        <span className={atCapacity ? 'negative' : 'muted'} style={{ fontSize: 12 }}>
          {t('employee.capacity')}: {hiredCount} / {capacity}
        </span>
      </div>

      {company?.organization&&<div className="eng-status"><b>管理与制作岗位</b>
        <p>负责人可以承担部门排期、协作任务和业务管理。聘用费用和月薪均进入公司账目。</p>
        <div className="flex-gap">{([{role:'producer',name:'制作人',salary:125000},{role:'manager',name:'经理',salary:150000}] as const).map(job=><button key={job.role} className="btn btn-secondary" disabled={blocked} onClick={()=>{
          const result=store.game?.hireEmployee({name:job.name+' '+(employees.length+1),role:job.role,skillLevel:3,salaryMonthlyCents:job.salary})
          store.refresh()
          store.toast(result?.success?'已聘用'+job.name:result?.message??'招聘失败',result?.success?'success':'error')
        }}>招聘{job.name} · 月薪及入职费各 {pay(Math.round(job.salary*citySalaryMultiplier(company.cityId)))}</button>)}</div>
      </div>}
      {company?.openingScenario&&getLocale()==='zh-CN'&&<div className="eng-status">
        <b>招人后能做什么？</b>
        {company.organization?<p>员工默认参加主营业务，成立部门后按部门分工。制作、引擎研发和协作任务会占用对应员工工时。</p>:<><p>员工自动加入下一款游戏，按专长加快制作或测试。发售后 90 天内，团队能安排试玩，让更多顾客接触新作。能卖多少仍看价格和口碑。</p>
        <p>引擎团队可缩短研发时间。每位员工能同时为 3 位客户提供接入服务，报价时可选。接入服务会占用试玩推广的人手。</p></>}
      </div>}
      {isBankrupt && (
        <p className="negative" style={{ fontSize: 12, marginBottom: 12 }} role="alert">
          ⛔ {t('finance.bankrupt.blocked.hire')}
        </p>
      )}

      {candidates.length === 0 && (
        <p className="muted" style={{ fontSize: 13 }}>{t('hire.pool.empty')}</p>
      )}

      {grouped.map(([discipline, list]) => (
        <div key={discipline} style={{ marginBottom: 16 }}>
          <h3 style={{ fontSize: 14, margin: '8px 0' }}>{t(DISCIPLINE_LABELS[discipline])}</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 12 }}>
            {list.map((c) => (
              <button
                key={c.candidateId}
                type="button"
                className={`panel ${selectedId === c.candidateId ? '' : 'btn-secondary'}`}
                style={{ textAlign: 'left', cursor: 'pointer', borderColor: selectedId === c.candidateId ? 'var(--gold)' : undefined }}
                data-testid="candidate-card"
                onClick={() => { setSelectedId(c.candidateId); setConfirming(false) }}
                disabled={blocked}
                aria-disabled={blocked}
              >
                <div style={{ fontWeight: 600, fontSize: 13 }}>{candidateName(c.candidateId.replace('d03-cand-entry-', ''))}</div>
                <div className="muted" style={{ fontSize: 12 }}>
                  {t('hire.candidate.skill')}: {c.skillLevel}
                </div>
                <div style={{ fontSize: 12 }}>
                  {t('hire.candidate.salary')}: {pay(c.askingSalaryCents)}
                </div>
              </button>
            ))}
          </div>
        </div>
      ))}

      {selected && preview && (
        <div className="panel" style={{ marginTop: 16, borderColor: 'var(--gold)' }} data-testid="recruit-confirm-card">
          <h3 style={{ fontSize: 15, margin: '0 0 8px' }}>{t('hire.confirm.title')}</h3>
          {company?.openingScenario&&getLocale()==='zh-CN'&&<div className="eng-status">
            <b>未来四个月多支出约 {pay(preview.feeCents+4*selected.askingSalaryCents)}</b>，含招聘费和四份月薪。
            <p>入职后每月租金和工资约 {pay(monthlyRent(company)+employees.filter(e=>e.companyId===company.id&&e.status==='hired').reduce((s,e)=>s+e.salaryMonthlyCents,0)+selected.askingSalaryCents)}。未接到订单也要发工资。</p>
          </div>}
          {/* 中介费明示（ADJ-12 S5-3：一次性 = 月薪 × recruitFeeMonths）+ 月薪承诺 */}
          <p style={{ margin: '4px 0', fontSize: 13 }}>
            {t('hire.confirm.fee')
              .replace('{fee}', pay(preview.feeCents))
              .replace('{feeCents}', String(preview.feeCents))}
          </p>
          <p style={{ margin: '4px 0', fontSize: 13 }}>
            {t('hire.confirm.salary').replace('{salary}', pay(preview.salaryMonthlyCents))}
          </p>
          {/* 招聘后影响预览（可用现金/跑道 前→后，ADJ-11 §5.4-6 同源） */}
          <table className="data-table" style={{ margin: '8px 0' }} data-testid="recruit-impact-preview">
            <thead>
              <tr>
                <th>{t('hire.preview.metric')}</th>
                <th>{t('hire.preview.before')}</th>
                <th>{t('hire.preview.after')}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>{t('topbar.availableCash')}</td>
                <td>{formatMoney(preview.before.availableCashCents)}</td>
                <td style={{ color: preview.after.availableCashCents < preview.before.availableCashCents ? '#e8912d' : undefined }}>
                  {formatMoney(preview.after.availableCashCents)}
                </td>
              </tr>
              <tr>
                <td>{t('topbar.runway')}</td>
                <td>{formatRunwayMonths(preview.before.runwayMonths)}</td>
                <td style={{ color: preview.after.runwayMonths < preview.before.runwayMonths ? '#e8912d' : undefined }}>
                  {formatRunwayMonths(preview.after.runwayMonths)}
                </td>
              </tr>
            </tbody>
          </table>

          <div className="flex-gap">
            <button
              className="btn btn-small"
              onClick={handleConfirm}
              disabled={blocked}
              aria-disabled={isBankrupt}
              title={isBankrupt ? t('finance.bankrupt.blocked.hire') : undefined}
              data-testid="recruit-confirm"
            >
              {confirming ? t('hire.confirm.again') : t('hire.confirm.submit')}
            </button>
            <button className="btn btn-secondary btn-small" onClick={() => { setSelectedId(null); setConfirming(false) }}>
              {t('common.cancel')}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

/** 跑道展示：+∞ → ∞；否则 1 位小数月 */
function formatRunwayMonths(months: number): string {
  return Number.isFinite(months) ? `${months.toFixed(1)}` : '∞'
}
