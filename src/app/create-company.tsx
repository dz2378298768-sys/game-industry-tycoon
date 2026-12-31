import {hasBackup} from '@infrastructure/storage/save-service'
import React, { useEffect, useState } from 'react'
import { useGameStore, t, formatMoney, formatDay, getI18nLocale } from '@ui/state/game-store'
import { TUNING } from '@content/tuning'
import { isMarketOpen } from '@content/market-inputs'
import marketRegions from '@content/market_regions.json'
import {availablePlatforms} from '@content/queries'
import {platformAvailability} from '@content/c1-content'
import { OPENING_DAY, OPENING_YEAR, OPENING_SCENARIOS, RESCUE_STARTING_CASH_CENTS } from '@content/opening-scenarios'
import type { OpeningScenario } from '@content/opening-scenarios'
import {futureBusinessDirections} from '@content/business-directions'

const openingMarkets = marketRegions.filter(region => isMarketOpen(region.id, OPENING_DAY))

import {goal,type Sector} from '@content/industry-network'
const futureRoles = futureBusinessDirections

/**
 * P-01 创建公司（S01，批次 07A）：
 *  - 固定条件摘要：起始资金和游戏日期与模拟数据保持一致。
 *  - 城市与难度控件不开放（ADJ-12 S1-3 / §1.5-3；ADJ-16 R-3：隐藏入口保留代码，cities 下拉逻辑不删除仅不渲染）
 *  - 覆盖警告：已有存档时进入创建页需确认，不静默清档（M-03 模板）
 *  - 引导文案三问可答（CODE-07 §2）：拥有什么 / 能做什么 / 下一步
 */
import {Emblem} from '@ui/pages/loft'
import {Atelier,dreams} from '@ui/pages/atelier-art'
export const CreateCompany: React.FC = () => {
  const { createCompany, init, getHasSave, load } = useGameStore()
  const [name, setName] = useState('')
  const [marketId, setMarketId] = useState('north_america')
  const [engine,chooseEngine]=useState(false)
  const [sector,setSector]=useState<Sector>()
  const setEngine=(value:boolean)=>{setSector(undefined);chooseEngine(value)}
  const guide={founder:'授权收入超过研发投入，并让客户实际采用。',competition:'赢得两家不同的开发商客户。',rescue:'从现金紧张的工作室起步，签约并恢复到 $6,000 可用现金。',free:'自行选择技术、定价与客户，没有教程目标。'}
  const [seed,setSeed]=useState(()=>String(1+Math.floor(Math.random()*999999)))
  const [scenario, setScenario] = useState<OpeningScenario>('founder')
  const openingCash = scenario === 'rescue' ? RESCUE_STARTING_CASH_CENTS : TUNING.company.startingCashCents
  const softwarePlatforms=availablePlatforms(OPENING_DAY).filter(p=>p.platformType!=='pinball'&&platformAvailability(p.id,OPENING_DAY)>0)
  const selectedMarket = openingMarkets.find(market => market.id === marketId)
  const marketName = getI18nLocale() === 'zh-CN' ? selectedMarket?.displayNameZh : selectedMarket?.displayName
  // ADJ-16 R-3：城市选择控件 P1 隐藏；保留 cityId 固定默认值与既有 createCompany 签名（代码保留，恢复时按 ADJ-16 R-3 处理）
  const [cityId] = useState('san_francisco')
  const [error, setError] = useState('')
  const [overwriteConfirm, setOverwriteConfirm] = useState(false)
  const [backup,setBackup]=useState(false)
  const [checked, setChecked] = useState(false)

  useEffect(() => {
    void hasBackup().then(setBackup).catch(()=>{})
    void getHasSave().then((has) => {
      setOverwriteConfirm(has)
      setChecked(true)
    })
  }, [getHasSave])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) { setError(t('error.requiredField')); return }
    if (overwriteConfirm || !checked || !selectedMarket) return
    init(scenario==='free'?Number(seed)||42:42,OPENING_DAY)
    if(sector) createCompany(name.trim(),cityId,marketId,scenario,false,sector)
    else if(engine) createCompany(name.trim(), cityId, marketId, scenario,true)
    else createCompany(name.trim(), cityId, marketId, scenario)
  }

  const kind=sector??(engine?'engine':'game')
  return (
    <div className="welcome-screen" data-kind={kind}>
      <div className="welcome-card">
        <div className="atelier-hero"><Atelier kind={kind}/><div><small>★　{OPENING_YEAR}　 /　 GAME INDUSTRY TYCOON</small><h1>{t('app.title')}</h1><p>{dreams[kind]}</p></div></div>

        {/* 覆盖警告（M-03 禁态）：已有存档时必须显式确认，不静默清档 */}
        {overwriteConfirm && (
          <div className="panel" style={{ borderColor: '#e8912d', background: 'rgba(232,145,45,0.10)', marginBottom: 16 }} data-testid="overwrite-warning">
            <p className="alert-title" style={{ color: '#c46f13', fontSize: 13, margin: '0 0 6px' }}>
              ⚠ {t('company.create.overwrite.title')}
            </p>
            <p className="muted" style={{ fontSize: 12, margin: '0 0 8px' }}>{t('company.create.overwrite.hint')}</p>
            <button
              className="btn btn-secondary btn-small"
              data-testid="overwrite-confirm"
              onClick={() => setOverwriteConfirm(false)}
            >
              {t('company.create.overwrite.confirm')}
            </button>
            {/* 自动保存后，“继续”是已有存档时的主路径；新建公司仍是次路径并需显式确认 */}
            <button className="btn" onClick={() => { void load() }}>{t('opening.resumeSave')}</button>
            {backup&&<button className="btn btn-secondary" onClick={()=>void load(true)}>恢复上一次保存</button>}
          </div>
        )}

        <form className="opening-layout" onSubmit={handleSubmit}>
          <div className="opening-choices">
          <section className="opening-roles" aria-labelledby="opening-role-title">
            <h2 id="opening-role-title">选择创业身份</h2>
            <div className="eng-role" role="group" aria-label="企业身份">
              <button type="button" aria-pressed={!sector&&!engine} onClick={()=>setEngine(false)}>
                <span className="opening-role-status"><span className="lo-icon"><Emblem kind={'game'}/></span></span>
                <strong>游戏开发商</strong>
                <small>制作游戏赚取销售收入，扩张后可自研引擎。</small>
              </button>
              <button type="button" data-testid="engine-founder" aria-pressed={engine} onClick={()=>setEngine(true)}>
                <span className="opening-role-status"><span className="lo-icon"><Emblem kind={'engine'}/></span></span>
                <strong>引擎开发商</strong>
                <small>向同行授权开发工具，扩张后可自己做游戏。</small>
              </button>
            </div>
            <div className="opening-future-roles" role="group" aria-label="其他创业身份">
              {futureRoles.map(role => (
                <button key={role.name} type="button" data-testid={role.id+"-founder"} aria-pressed={sector===role.id} onClick={()=>{chooseEngine(false);setSector(role.id)}} className="opening-future-role">
                  <span className="opening-role-status"><span className="lo-icon"><Emblem kind={role.id}/></span></span>
                  <strong>{role.name}</strong>
                  <small>{role.description}</small>
                </button>
              ))}
            </div>
          </section>
          <fieldset className="opening-scenarios">
            <legend>{t('opening.select').replace('{year}',String(OPENING_YEAR))}</legend>
            {OPENING_SCENARIOS.map(option => (
              <label key={option} className={scenario === option ? 'opening-scenario selected' : 'opening-scenario'}>
                <input type="radio" name="opening" value={option} checked={scenario === option} onChange={() => setScenario(option)} />
                <span><strong>{t(`opening.${option}.title`)}</strong><small>{sector?goal(sector,option):engine?guide[option]:t(`opening.${option}.intro`)}</small></span>
              </label>
            ))}
          </fieldset>
          </div>
          <div className="opening-setup">
          <h2 className="opening-setup-title">企业设定</h2>
          <div className="form-row">
            <label htmlFor="founder-name">{t('company.field.name')}</label>
            <input id="founder-name" value={name} onChange={e => setName(e.target.value)} placeholder="My Game Studio" autoFocus />
          </div>
          <div className="form-row">
            <label htmlFor="starting-market">{t('company.create.market.select')}</label>
            <select id="starting-market" value={marketId} onChange={e => setMarketId(e.target.value)}>
              {openingMarkets.map(market => (
                <option key={market.id} value={market.id}>{getI18nLocale() === 'zh-CN' ? market.displayNameZh : market.displayName}</option>
              ))}
            </select>
          </div>
          {sector?<p className="muted">起始地区决定可接入的设备，发行签约跟随作品所在市场。</p>:engine?<p className="muted">起始地区用于后续发行游戏。技术授权可面向所有已入场的同行。</p>:selectedMarket && (
            <p className="muted" data-testid="starting-market-profile">
              {t('company.create.platforms').replace('{platforms}',softwarePlatforms.map(p=>getI18nLocale()==='zh-CN'?p.displayNameZh:p.displayName).join('、'))}
            </p>
          )}

          {error && <p className="negative mb-16">{error}</p>}

          <button
            className="btn"
            style={{ width: '100%' }}
            type="submit"
            disabled={overwriteConfirm}
            aria-disabled={overwriteConfirm}
            title={overwriteConfirm ? t('company.create.overwrite.confirm') : undefined}
          >
            {t('button.startGame')}
          </button>

          {/* 固定条件摘要（只读，无选择控件；日期经 formatDay 单源 §1.5） */}
          <table className="data-table" style={{ marginTop: 16 }} data-testid="p01-fixed-summary">
            <tbody>
              <tr>
                <td>{t('company.create.summary.cash')}</td>
                <td>{formatMoney(openingCash)}</td>
              </tr>
              <tr>
                <td>{t('company.create.summary.startDay')}</td>
                <td>{formatDay(OPENING_DAY,OPENING_DAY)}{scenario==='free'&&<label title="相同编号与操作可重玩同一世界"> · 世界 <input aria-label="世界编号" style={{width:76,padding:2,display:'inline'}} value={seed} maxLength={6} inputMode="numeric" onChange={e=>setSeed(e.target.value.replace(/\D/g,''))} onBlur={()=>setSeed(String(Number(seed)||42))}/></label>}</td>
              </tr>
              <tr>
                <td>{t('company.create.summary.region')}</td>
                <td>{marketName}</td>
              </tr>
              <tr>
                <td>{t('company.create.summary.team')}</td>
                <td>{t('company.create.team.founder')}</td>
              </tr>
            </tbody>
          </table>

          <div className="opening-note" data-testid="p01-guide">
            {sector?goal(sector,scenario):engine
              ? t(scenario==='rescue'?'company.create.note.engineRescue':'company.create.note.engine')
              : t(scenario==='rescue'?'company.create.note.gameRescue':'company.create.note.game')}
          </div>
          </div>
        </form>
      </div>
    </div>
  )
}
