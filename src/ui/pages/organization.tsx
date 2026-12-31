import {portExpenses} from '@content/edition-ledger'
import {qualificationsCount,sectors,sectorName,delivered,isSector,teamName} from '@content/industry-network'
import React from 'react'
import {useGameStore,formatMoney,formatDay} from '@ui/state/game-store'
import {monthlyRent} from '@content/rent'
import {organizationMonthlyCost,departmentCost,taskBonus,runningTasks} from '@content/organization'
import {activeDepartments,businessUnit,canOperate,departmentEligible,departmentPeople,departments,departmentSpec,stageNames,type Business} from '@content/organization'

export function OrganizationDesk({go}:{go:(route:string)=>void}){
 const store=useGameStore()
 const {game,company}=store
 const [type,setType]=React.useState('')
 const [leader,setLeader]=React.useState('founder')
 const [member,setMember]=React.useState('')
 const [editing,setEditing]=React.useState<string>()
 const [partners,setPartners]=React.useState<Record<string,string>>({})
 const [budget,setBudget]=React.useState<Record<string,string>>({})
 const [groupSelection,setGroupSelection]=React.useState<string[]|undefined>()
 const [panel,show]=React.useState('企业晋升与业务')
 const [message,setMessage]=React.useState('')
 const p=game?.organizationProgress()
 if(!game||!company||!p)return <section className="panel"><h2>企业管理</h2><p>从新版开局建立企业组织。</p></section>
 const {org,staff}=p
 const active=activeDepartments(company)
 const possible=departments.filter(d=>departmentEligible(company,d.id,org.stage===1?2:org.stage)&&(!active.some(x=>x.type===d.id)||editing&&active.find(x=>x.id===editing)?.type===d.id))
 const chosen=possible.find(d=>d.id===type)??possible[0]
 const selectedMember=staff.find(e=>e.id===member)
 const selectedLeader=staff.find(e=>e.id===leader)
 const occupied=new Set(active.filter(d=>d.id!==editing).flatMap(departmentPeople))
 const apply=(result:{success:boolean;message?:string|undefined})=>{setMessage(result.message??(result.success?'操作完成。':'条件尚未满足。'));store.setSpeed('paused');store.refresh()}
 const update=(success:boolean,successText:string)=>apply({success,message:success?successText:'当前条件尚未满足，请检查人员、资金或在研任务。'})
 const prepare=(id:string)=>{const d=active.find(x=>x.id===id)!;setEditing(id);setType(d.type);setLeader(staff.some(e=>e.id===d.leader)?d.leader:'founder');setMember(staff.find(e=>e.id===d.members[0])?.id??'')}
 const vacant=active.filter(d=>departmentPeople(d).some(id=>!staff.some(e=>e.id===id)))
 /** P2-1 部门缺员一键补齐：按专业匹配优先复用空闲员工，逐次交由领域命令校验占用/角色/现金；补不齐时如实说明原因。 */
 const autoFill=()=>{
  const used=new Set(active.flatMap(departmentPeople))
  let filled=0
  for(const d of vacant){
   const spec=departmentSpec(d.type)
   const ownValid=new Set(departmentPeople(d).filter(id=>id==='founder'||staff.some(e=>e.id===id)))
   const pool=staff.filter(e=>!used.has(e.id)||ownValid.has(e.id))
   const preferred=[...pool].sort((a,b)=>
    Number(!!spec&&(spec.roles as readonly string[]).includes(b.role))-Number(!!spec&&(spec.roles as readonly string[]).includes(a.role)))
   const keepLeader=d.leader==='founder'||staff.some(e=>e.id===d.leader)?d.leader:undefined
   const keepMember=staff.find(e=>e.id===d.members[0])?.id
   const leaders=keepLeader?[keepLeader]:['founder',...preferred.map(e=>e.id)]
   const members=keepMember?[keepMember]:preferred.map(e=>e.id)
   let done=false
   for(const leader of leaders){
    for(const member of members){
     if(!member||leader===member)continue
     if(game.configureDepartment(d.type,leader,member,d.id).success){
      used.add(leader);used.add(member);filled++;done=true;break
     }
    }
    if(done)break
   }
  }
  const remaining=activeDepartments(company).filter(dept=>departmentPeople(dept).some(id=>!staff.some(e=>e.id===id))).length
  setMessage(filled
   ?'已自动补齐 '+filled+' 个部门'+(remaining?'；仍有 '+remaining+' 个部门缺少合适人选（缺人、专业不匹配或人员被项目占用）。':'。')
   :'没有可自动补齐的空缺：请招聘员工、核对专业或等待在研项目结束。')
  store.setSpeed('paused');store.refresh()
 }
 const businessName=(b:Business)=>sectorName[b]
 return <article className="folio" data-testid="organization-desk">
   <header className="issue-head"><div><small>{company.name} · {sectorName[org.founder]}</small><h1>企业管理 · {stageNames[org.stage]}</h1><p>{org.businesses.map(businessName).join(' / ')}　·　已设 {active.length} 个部门　·　每月固定开支 {formatMoney(p.monthly)}</p></div></header>
   {!!vacant.length&&<div className="vacancy-strip"><b>人员空缺</b>
   {vacant.map(d=><button key={d.id} className="btn btn-secondary" onClick={()=>{show('部门与协作');prepare(d.id);setMessage('选择在职人员后保存调整。')}}>{departmentSpec(d.type)?.name} · 补位</button>)}
   <button className="btn btn-secondary" data-testid="autofill-vacancies" onClick={autoFill}>一键补齐空缺</button>
   <button className="btn" onClick={()=>go('hire')}>招聘员工</button></div>}
   <nav className="flex-gap">{['企业晋升与业务','部门与协作','扩张评估',...(org.units.length?['集团经费']:[])].map(n=><button className={panel===n?'btn':'btn btn-secondary'} aria-pressed={panel===n} key={n} onClick={()=>{show(n);setMessage('')}}>{n}</button>)}<label title="主机断货、平台独占或入驻到期前一周、发行合约续作权窗口最后一周"><input type="checkbox" checked={store.pauseBusiness} onChange={e=>useGameStore.setState({pauseBusiness:e.target.checked})}/> 断货或合约临期时暂停</label></nav>
   {message&&<p role="status">{message}</p>}
   {panel==='扩张评估'&&<div className="stack-engine-columns">
    <section className="panel"><h2>扩张要多赚多少</h2>
     <p>近一年经营净现金 {formatMoney(p.cashYear)} · 现有固定支出每月 {formatMoney(p.monthly)}</p>
     <p>工资 {formatMoney(p.monthly-monthlyRent(company))} · 租金 {formatMoney(monthlyRent(company)-organizationMonthlyCost(company))} · 部门和业务单位 {formatMoney(organizationMonthlyCost(company))}</p>
     <p>现有人员组建新部门，每月再支出 {formatMoney(departmentCost)}。若需新招员工，还要加上他们的工资。{staff.length?'按当前平均月薪估算，增加一名员工和一个部门每年需多赚 '+formatMoney(Math.round(12*(departmentCost+(p.monthly-monthlyRent(company))/staff.length)))+'。':'可到招聘页查看工资报价。'}</p>
     <button className="btn" onClick={()=>show('部门与协作')}>查看人员安排</button>
    </section>
    <section className="panel"><h2>团队能省下什么</h2>
    {org.businesses.map(b=><p key={b}>{businessName(b)} · 近期任务减免 {Math.round(100*(1-taskBonus(company,b,store.dayIndex)))}% {b==='game'?'基础工作量':b==='publishing'?'在售代理签约费':'新项目启动投入'}</p>)}
    <p>本业任务完成后有效 180 天，最多减免 8%。不追溯已开工项目。</p>
    {runningTasks(company).map(t=><p key={t.id}>{t.leader==='founder'?'创始人':staff.find(e=>e.id===t.leader)?.name}带队 · 占用 {t.people.length} 名员工 · 还需 {t.remaining} 天</p>)}
    <p>员工带队已交付 {org.tasks.filter(t=>t.finished!==undefined&&!t.cancelled&&t.leader!=='founder').length} 次。{org.stage>=3?'已达到单业成熟。可保持专营，集团化为可选方向。':'成熟期需员工负责人完成至少两次任务。'}</p>
    </section></div>}
   {panel==='企业晋升与业务'&&
   <div className="stack-engine-columns">
   <section className="panel"><h2>企业晋升</h2><p>{stageNames.map((s,i)=>i===org.stage?'【'+s+'】':s).join(' → ')}</p>
   {p.checks.map(k=><p key={k.label}>{k.ok?'✓':'○'} {k.label}</p>)}
   <p>已成交作品 {p.sold} · 回本 {p.profitable}　|　客户采用 {p.adopted} · 客户上市 {p.launched}</p>
   {org.founder==='platform'?<p>平台盈利进度 {qualificationsCount(company,'platform')} · 回本后可用同一平台的盈利结算期晋升，扩张需 2 期，成熟需 4 期。</p>:isSector(org.founder)&&<p>{sectorName[org.founder]}已盈利 {delivered(company,org.founder).length} 项 · 扩张需 2 项，成熟需 4 项，人才要求见{teamName[org.founder]}。</p>}
   {org.stage===2&&<p>本业目标 · {org.founder==='game'?'三款回本，或前作与续作都回本':org.founder==='engine'?'客户作品上市三款，并获续签或两家客户采用':'四次盈利交付或平台盈利结算'}。员工带队 {org.tasks.filter(t=>!t.cancelled&&t.finished!==undefined&&t.leader!=='founder').length} / 2 次。</p>}
   {org.stage===3&&<p>单业经营已成熟，可继续专营。以下为可选集团化条件。</p>}
   {org.stage===3&&p.distinctUnits.length>=2&&<fieldset><legend>选择首批业务单位（至少两个）</legend>{p.distinctUnits.map(d=>{
     const selected=groupSelection??p.distinctUnits.slice(0,2).map(x=>x.id)
     return <label key={d.id} className="project-choice"><input type="checkbox" checked={selected.includes(d.id)} onChange={e=>setGroupSelection(e.target.checked?[...selected,d.id]:selected.filter(x=>x!==d.id))}/>{departmentSpec(d.type)?.name}</label>
   })}</fieldset>}
   {org.stage!==1&&org.stage<4&&<button className="btn" disabled={!p.ready||org.stage===3&&groupSelection!==undefined&&groupSelection.length<2} onClick={()=>update(game.advanceOrganization(groupSelection),'企业已晋升。')}>进入{stageNames[org.stage+1]}</button>}
   {org.stage===1&&<button className="btn btn-secondary" onClick={()=>show('部门与协作')}>满足条件后成立首个部门 →</button>}
   {!p.ready&&org.stage>0&&<button className="btn btn-secondary" onClick={()=>go('hire')}>招聘人才</button>}
   </section>
   <section className="panel"><h2>企业业务</h2>
   {(['game','engine'] as const).map(b=><div key={b}><h3>{businessName(b)}　{canOperate(company,b)?'已开放':'待开放'}</h3>
     {canOperate(company,b)?<button className="btn btn-secondary" onClick={()=>go(b==='game'?'projects':'engine')}>进入业务</button>:b==='game'?<>
       <p>{p.internalGame?'✓':'○'} 游戏制作部　{p.prototype?'✓':'○'} 完成可测试原型</p>
       {p.internalGame&&<button className="btn btn-secondary" onClick={()=>go(p.prototype?'projects':'newProject')}>查看或制作内部原型</button>}
       <button className="btn" disabled={!p.internalGame||!p.prototype} onClick={()=>update(game.unlockBusiness(b),'已开放商业游戏制作和发售。')}>申请商业游戏业务</button>
     </>:<>
       <p>{p.internalEngine?'✓':'○'} 引擎研发部　{p.engineValidated?'✓':'○'} 自家上市作品使用自有版本</p>
       <button className="btn btn-secondary" onClick={()=>go('engine')}>{p.internalEngine?'研发内部引擎':'采购引擎'}</button>
       <button className="btn" disabled={!p.internalEngine||!p.engineValidated} onClick={()=>update(game.unlockBusiness(b),'已开放对外引擎授权。')}>申请引擎授权业务</button>
     </>}
   </div>)}
   {sectors.map(k=><p key={k}><button className="btn btn-secondary" onClick={()=>go(k)}>{sectorName[k]} · {canOperate(company,k)?'进入业务':'查看开放条件'}</button></p>)}</section></div>}
   {panel==='部门与协作'&&<><section className="panel"><h2>{editing?'调整部门':'成立部门'}</h2>
     {org.stage===0?<p>先完成本业首笔回本，再成立工作室和招聘人员。</p>:<>
     <div className="flex-gap"><label>部门<select aria-label="部门" value={chosen?.id??''} disabled={!!editing} onChange={e=>setType(e.target.value)}>{possible.map(d=><option key={d.id} value={d.id}>{d.name} · {d.task}</option>)}</select></label>
     <label>负责人<select aria-label="负责人" value={leader} onChange={e=>setLeader(e.target.value)}><option value="founder">创始人兼任</option>{staff.filter(e=>!occupied.has(e.id)).map(e=><option key={e.id} value={e.id}>{e.name} · {e.role}</option>)}</select></label>
     <label>执行人员<select aria-label="执行人员" value={member} onChange={e=>setMember(e.target.value)}><option value="">选择员工</option>{staff.filter(e=>!occupied.has(e.id)&&e.id!==leader).map(e=><option key={e.id} value={e.id}>{e.name} · {e.role}</option>)}</select></label>
     <button className="btn" disabled={!chosen||!selectedMember||leader!=='founder'&&!selectedLeader||org.stage===1&&!p.ready} onClick={()=>{apply(game.configureDepartment(chosen!.id,leader,member,editing));setEditing(undefined);setMember('');setLeader('founder')}}>{editing?'保存调整':'成立'} </button>
     {editing&&<button className="btn btn-secondary" onClick={()=>setEditing(undefined)}>取消调整</button>}</div>
     <p>每个部门新增月运营费 $150，人员工资依照实际合同结算。负责人和执行员工需要空闲。</p>
     </>}

   </section>
   <section className="panel"><h2>部门与协作任务</h2>
   {!active.length&&<p>暂无正式部门。</p>}
   <div className="eng-grid">{active.map(d=>{
     const spec=departmentSpec(d.type)!
     const task=org.tasks.find(t=>!t.cancelled&&t.finished===undefined&&(t.department===d.id||t.partner===d.id))
     return <article key={d.id} className="panel"><h3>{spec.name}</h3>
       <p>负责人 {d.leader==='founder'?'创始人':staff.find(e=>e.id===d.leader)?.name??'空缺'} · {d.members.map(id=>staff.find(e=>e.id===id)?.name??'空缺').join('、')}</p>
       <p>{task?'工作中 · 剩余 '+task.remaining+' 天':spec.task}</p>
       <label>协作部门<select value={partners[d.id]??''} onChange={e=>setPartners({...partners,[d.id]:e.target.value})}><option value="">本部门独立执行</option>{active.filter(x=>x.id!==d.id).map(x=><option key={x.id} value={x.id}>{departmentSpec(x.type)?.name}</option>)}</select></label>
       <div className="flex-gap"><button className="btn" disabled={!!task} onClick={()=>apply(game.startDepartmentTask(d.id,partners[d.id]||undefined))}>发起任务</button><button className="btn btn-secondary" disabled={!!task} onClick={()=>prepare(d.id)}>调整人员</button><button className="btn btn-secondary" disabled={!!task} onClick={()=>update(game.closeDepartment(d.id),'部门已关闭，员工回到待分配状态。')}>关闭</button></div>
     </article>
   })}</div>
   </section>
   </>}
   {panel==='集团经费'&&org.units.length>0&&<section className="panel"><h2>集团业务单位经费</h2>{org.units.map(u=>{
     const projectIds=new Set(store.projects.filter(pr=>pr.organizationUnitId===u.id).map(pr=>pr.id))
     const work=store.products.filter(pr=>projectIds.has(pr.sourceProjectId))
     const sales=work.reduce((n,g)=>n+g.salesByPeriod.reduce((a,r)=>a+r.netSalesRevenueCents,0)+store.transactions.filter(t=>t.referenceId===g.id&&(t.category==='customer_refund'||(t.category==='platform_fee'&&t.amountCents>0))).reduce((a,t)=>a+t.amountCents,0),0)
     const portCost=work.reduce((n,p)=>n+portExpenses(p,company.ports),0)
     const development=store.projects.filter(p=>projectIds.has(p.id)).reduce((n,p)=>n+p.budgetSpentCents,0)
     const licenses=company.engineLab?.deals.filter(d=>d.unitId===u.id).reduce((n,d)=>n+d.fee,0)??0
     const business=departmentSpec(org.departments.find(d=>d.id===u.department)?.type??'')?.business
     const selected=business&&business!=='shared'&&businessUnit(company,business)?.id===u.id
     return <div key={u.id}><h3>{u.name} {u.closed!==undefined?'（已关闭）':selected?'· 当前业务执行单位':''}</h3><p>累计经费已承诺 {formatMoney(u.spent)} / {formatMoney(u.budget)}　·　可追溯到本单位的产品及授权收入 {formatMoney(sales+licenses+(org.ventures??[]).filter(v=>v.unitId===u.id).reduce((n,v)=>n+v.income,0))}</p>
     {!!work.length&&<p>游戏到账 {formatMoney(sales)} · 项目支出（含在研） {formatMoney(development)} · 已付移植 {formatMoney(portCost)} · 扣两项后 {formatMoney(sales-development-portCost)}</p>}
     {u.closed===undefined&&<><label>累计经费（美元）<input type="number" min="0" value={budget[u.id]??u.budget/100} onChange={e=>setBudget({...budget,[u.id]:e.target.value})}/></label><button className="btn" onClick={()=>update(game.assignUnitCapital(u.id,Math.round(Number(budget[u.id]??u.budget/100)*100)),'经费已分配。')}>确认经费</button><button className="btn btn-secondary" disabled={!!selected} onClick={()=>update(game.selectBusinessUnit(u.id),'后续业务交由该单位执行。')}>设为执行单位</button></>}
     </div>
   })}{p.distinctUnits.filter(d=>!org.units.some(u=>u.department===d.id&&u.closed===undefined)).map(d=><button key={d.id} className="btn btn-secondary" onClick={()=>update(game.createBusinessUnit(d.id),'已设立新业务单位。')}>设立{departmentSpec(d.type)?.name}业务单位</button>)}</section>}
   {org.tasks.length>0&&<section className="panel"><h2>任务成果</h2>{org.tasks.slice(-12).reverse().map(t=><p key={t.id}>{formatDay(t.finished??t.started)} · {departmentSpec(org.departments.find(d=>d.id===t.department)?.type??'')?.name} · {t.result??'进行中'} · {formatMoney(t.cost)}</p>)}</section>}
 </article>
}
