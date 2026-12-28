import {ModernEngineDesk} from './modern-engine-desk'
import {STACK_VERSION} from '@content/platform-tech'
import {studioWork} from '@content/studio-work'
import {EnginePreview} from './engine-preview'
import React from 'react'
import {useGameStore,formatDay,formatMoney} from '@ui/state/game-store'
import {discoveries,discovery} from '@content/company-research'
import { monthlyRent } from '@content/rent'
import {suggestedOffer,engineering,engineTools,labTotals,marketRate,newLab,ownModules,term} from '@content/engine-business'

const tech=(id:string)=>discovery(id)?.tech??'—'
export function EngineDesk({go,marketOnly=false}:{go:(route:string,id?:string)=>void;marketOnly?:boolean}){
 const modern=useGameStore(s=>s.company?.stackVersion===STACK_VERSION)
 return modern?<ModernEngineDesk go={go} marketOnly={marketOnly}/>:<LegacyEngineDesk go={go} marketOnly={marketOnly}/>
}
function LegacyEngineDesk({go,marketOnly}:{go:(route:string)=>void;marketOnly:boolean}){
  const store=useGameStore()
  const {game,company:c,dayIndex:day,employees}=store
  const [title,setTitle]=React.useState('')
  const [focus,select]=React.useState('action')
  const [packages,setPackages]=React.useState<Record<string,boolean>>({})
  const [prices,setPrices]=React.useState<Record<string,string>>({})
  const [error,setError]=React.useState('')
  const [market,setMarket]=React.useState(marketOnly||!c?.engineLab?.founder&&!c?.engineLab?.releases.length)
  if(!game||!c)return null
  const lab=c.engineLab??newLab(c.name)
  const team=studioWork(c,employees,game.world.products,day)
  const prospects=game.engineProspects()
  const v=lab.releases.length,build=lab.build,ready=build&&build.finish<=day
  const d=discovery(build?.module??focus)!
  const staff=employees.filter(x=>x.status==='hired').length
  const estimate=engineering(c,d.id,staff)
  const totals=labTotals(lab)
  const active=lab.deals.filter(x=>x.until>day)
  const tutorial=lab.founder?game.getOpeningTutorialProgress():null
  const own=ownModules(lab)
  const tools=engineTools(c,day)
  function act(cmd:Parameters<NonNullable<typeof game>['engineAction']>[0]){
    store.setSpeed('paused')
    const r=game!.engineAction(cmd)
    setError(r.success?'':r.message??'操作失败')
    store.refresh()
    if(r.success&&cmd.kind==='offer')setPrices(old=>Object.fromEntries(Object.entries(old).filter(([id])=>id!==cmd.id)))
    if(r.success&&r.message)store.toast(r.message,'success')
  }
  const needs=prospects.filter(p=>p.needs.includes(d.id)&&!p.live)
  const rent=monthlyRent(c)
  const overhead=rent+employees.filter(x=>x.status==='hired'&&x.companyId===c.id).reduce((s,x)=>s+x.salaryMonthlyCents,0)
  const recent=lab.deals.filter(x=>x.start>day-term).reduce((s,x)=>s+x.fee,0)
  const versionName=lab.name+' v'+v
  const advance=(days:number)=>{store.setSpeed('paused');store.advanceDays(days);setError('')}
  return <div className="eng" data-testid="engine-desk">
    {!marketOnly&&<div className="eng-head">
      <EnginePreview id={d.id}/><div className="eng-title"><small>{c.name}　 /　{lab.founder?'引擎开发商':'技术业务'}</small>
      <h2>{v?versionName:build?lab.name+' · 首版研发':'引擎工坊'}</h2>
      <div>{own.length?own.map(tech).join('　·　'):'从一项技术起步，把可复用的工具卖给其他工作室。'}</div></div>
      <div className="eng-metrics"><span>有效客户<b>{active.length}</b></span><span>授权收入<b>{formatMoney(totals.earned)}</b></span><span>研发投入<b>{formatMoney(totals.spent)}</b></span></div>
    </div>}
    {!marketOnly&&tutorial&&!tutorial.completed&&<section className="eng-goal"><strong>本局目标　</strong>
      {tutorial.scenario==='competition'?'签下两家不同工作室':tutorial.scenario==='rescue'?'拿到首单，并让可用现金恢复至 $6,000':'让授权收入超过引擎研发总投入'}
      <span>{tutorial.ready?<button className="btn" onClick={()=>store.completeOpeningTutorial()}>完成教程，继续经营</button>:!v?'① 研发并发布首版':!lab.deals.length?'② 报价签约':'③ 争取更多订单'}</span></section>}
    {!marketOnly&&<div className="eng-tabs">
      <button aria-pressed={!market} onClick={()=>{setMarket(false);setError('')}}>我的引擎</button>
      <button aria-pressed={market} onClick={()=>go('engineMarket')}>采购同行工具</button>
      <button onClick={()=>go('finance')}>查账 ↗</button>
      {game.canEstablishStudio()&&<button onClick={store.establishStudio}>成立工作室</button>}
      {c.studioEstablished&&<button onClick={()=>go('hire')}>招聘员工</button>}
    </div>}
    {!market&&<div className="eng-status">
      <b>近 {term} 天签单 {formatMoney(recent)}</b>　每月房租和工资 {formatMoney(overhead)}，约四个月需 {formatMoney(overhead*4)}。
      {recent<overhead*4?'仅靠这批订单还差 '+formatMoney(overhead*4-recent)+'。':'这批订单已覆盖约四个月固定开支。'}研发费另计。
      {game.canEstablishStudio()&&<div>成立工作室后月租将从 {formatMoney(rent)} 升至 {formatMoney(monthlyRent({...c,studioEstablished:true}))}。</div>}
    </div>}
    {(error||lab.feedback)&&<p role="status" className={error?'eng-status negative':'eng-status'}>{error||lab.feedback}</p>}
    {market?<section className="panel"><h2>为下一款游戏购买技术</h2><p>每份授权有效 {term} 天。签约期间立项可在「用上研究成果」选择对应机制。到期不影响已立项作品，不转让技术所有权。</p>
      <div className="eng-grid">{prospects.map(p=>{
        const tool=discovery(p.market)!
        const current=lab.purchased.find(t=>t.focus===p.market&&day<t.until)
        return <article key={p.id}><small>{p.name} · 技术包</small><h3>{tool.tech}</h3><p>可加入「{tool.feature}」</p>
        <button className="btn" disabled={tools.includes(p.market)} onClick={()=>act({kind:'buy',id:p.id})}>{current?'有效至 '+formatDay(current.until):tools.includes(p.market)?'已有同类能力':'购买授权 '+formatMoney(marketRate(p.market))}</button></article>})}</div>
      {!prospects.length&&<p>暂时没有可合作的同行。<button className="btn" onClick={()=>advance(1)}>推进一天，查看新公司</button></p>}
      {lab.purchased.map(x=><p key={x.seller+x.start+x.focus}>{x.name} · {tech(x.focus)}　{day<x.until?'到期日 ':'已到期 '}{formatDay(x.until)}</p>)}
      <button className="btn btn-secondary" onClick={()=>go('newProject')}>去设计游戏 →</button>
    </section>:<div className="engine-workspace">
      <section className="panel engine-development">
        <h2>{build?ready?'验证完成 · 等待发布':'正在研发':'研发 v'+(v+1)}　{d.tech}</h2>
        {build?<><p>集成「{d.feature}」 · 已支付 {formatMoney(build.cost)} · {ready?'可以发给客户了':'预计 '+formatDay(build.finish)+' 完成'}</p>
          <progress max={build.finish-build.started} value={Math.min(day,build.finish)-build.started}/>
          {ready?<button className="btn" data-testid="publish-engine" onClick={()=>act({kind:'publish',id:build.module})}>发布 {lab.name} v{v+1}</button>:
          <button className="btn" onClick={()=>advance(build.finish-day)}>推进至研发完成 · 剩 {build.finish-day} 天</button>}</>:
          <>{!v&&<label>引擎名称<input aria-label="引擎名称" maxLength={32} placeholder={lab.name} value={title} onChange={e=>setTitle(e.target.value)}/></label>}
          <div className="eng-modules">{discoveries.map(t=>{
            const count=prospects.filter(p=>!p.live&&p.needs.includes(t.id)).length
            return <button key={t.id} aria-pressed={d.id===t.id} onClick={()=>select(t.id)}>{t.tech}<small>{own.includes(t.id)?'升级':'新增'} · {count?count+' 家有意向':'暂无意向'}</small></button>
          })}</div>
          <p>{estimate.level>1?'升级能提高有此需求的客户下次报价，已签合同不补差价。':'支持「'+d.feature+'」。'}{needs.length?'可向 '+needs.map(x=>x.name).join('、')+' 推介。':'目前没有未签约客户提出此需求。'}{staff>0?'团队协助可缩短研发时间。':''}</p>
          {estimate.level>6?<p>这项能力已达到当前版本上限，请选择其他模块。</p>:c.research?<p>待公司当前研究完成后可开工。</p>:<button className="btn" data-testid="build-engine" onClick={()=>act({kind:'build',id:d.id,name:title.trim()||lab.name})}>开始研发 · {estimate.days} 天 · 支付 {formatMoney(estimate.cost)}</button>}
          </>}
      </section>
      <section className="panel engine-clients"><h2>开发商需求　·　{prospects.length} 家</h2>
        <p>每家满足一项需求即可报价，匹配多项时客户愿意多付。一次收取 {term} 天的使用费，到期手动续签。客户会按项目、已有技术与现金选择。报价过高可调整后重谈。</p>
        {c.studioEstablished&&<div className="eng-status"><b>接入服务　{team.free} / {team.capacity} 个空位</b>　每位员工可同时支持 3 家客户，签约后占用 120 天。空余人手可为新游戏做试玩推广。{team.installed>team.capacity?'有员工离开，补招后才能承接更多服务。':!staff?'请先招聘员工。':''}</div>}
        {!prospects.length&&<p>本地同行还未入场，推进一天后再看。</p>}
        <div className="eng-grid">{prospects.map(p=>{
          const integrate=!!p.integration&&!!packages[p.id]
          const rate=suggestedOffer(p.cap+(integrate?p.integration:0))
          const amount=prices[p.id]??String(rate)
          return <article key={p.id} className={p.live?'signed':''}>
            <small>{p.live?'已签约 · v'+p.live.version:p.previous?'合同到期':'潜在客户'}</small><h3>{p.name}</h3>
            {p.project&&<div>在研《{p.project}》</div>}
            <p>关注 {p.needs.map(tech).join('、')}</p>
            {p.live?<><b>{tech(p.live.focus)}{p.live.integration?' · 含接入服务':''} · 已付 {formatMoney(p.live.fee)}</b><p>{p.applied?'采用作品《'+p.applied+'》':'下一次立项可采用'}<br/>{formatDay(p.live.until)} 到期</p><button className="btn btn-secondary" onClick={()=>advance(p.live!.until-day)}>推进至到期</button></>:!p.focus?
            <button className="btn btn-secondary" disabled={!!build} onClick={()=>{select(p.target);document.querySelector('.eng-modules')?.scrollIntoView({block:'center'})}}>{build?'待新版发布':'选研 '+tech(p.target)}</button>:
            p.cap<100?<b>对方暂时没有采购资金</b>:<>
            {p.integration>0&&<button className="btn btn-secondary" aria-pressed={integrate} onClick={()=>{
              setPackages({...packages,[p.id]:!integrate})
              setPrices(old=>Object.fromEntries(Object.entries(old).filter(([id])=>id!==p.id)))
            }}>{integrate?'✓ 已含接入服务 · 取消':'加接入服务 · 建议价多 '+formatMoney((suggestedOffer(p.cap+p.integration)-suggestedOffer(p.cap))*100)}</button>}
            <label>报价（美元）<input type="number" min="1" step="1" aria-label={p.name+'报价'} value={amount} onChange={e=>setPrices({...prices,[p.id]:e.target.value})}/></label>
            <button className="btn" data-testid="offer-engine" onClick={()=>act({kind:'offer',id:p.id,integrate,fee:Number(amount)*100})}>{p.previous?'洽谈续签':'提交报价'} · {tech(p.focus)}</button>
            {Number(amount)!==rate&&<button className="folio-link" onClick={()=>setPrices({...prices,[p.id]:String(rate)})}>采用建议价 ${rate}</button>}</>}
            {error?.includes(p.name)&&<p className="negative">{error}</p>}
          </article>
        })}</div>
      </section>
      <details className="panel engine-history"><summary>经营记录</summary>{lab.deals.length>0&&<p>共服务 {new Set(lab.deals.map(x=>x.buyer)).size} 家开发商，续签 {lab.deals.length-new Set(lab.deals.map(x=>x.buyer)).size} 次。</p>}
      <p>授权收入扣除引擎研发后　<b>{formatMoney(totals.net)}</b>　不含日常开支</p>
      {!v&&<p>发布后可以在这里回顾版本和合同。</p>}
      {[...lab.deals].reverse().map(x=><p key={x.buyer+x.start}>{formatDay(x.start)}　{x.name} · v{x.version}　{tech(x.focus)}{x.integration?" · 含接入服务":""}　+{formatMoney(x.fee)} · {day>=x.until?'已到期':'生效中'}</p>)}
      {lab.releases.map((x,i)=><p key={i}>{formatDay(x.published)}　v{i+1}　{tech(x.module)}　−{formatMoney(x.cost)}</p>)}
      {v>0&&<button className="btn btn-secondary" onClick={()=>go('newProject')}>用自有引擎制作游戏</button>}</details>
    </div>}
  </div>
}
