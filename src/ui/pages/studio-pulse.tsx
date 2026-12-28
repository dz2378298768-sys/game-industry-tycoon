import {projectHistory} from '@content/innovation'
import {tradeUnit} from '@content/audience-economy'
import {signatures} from '@content/innovation'
import {verdict} from '@content/circuit'
import React from 'react'
import {createPortal} from 'react-dom'
import {formatDay,formatMoney,useGameStore} from '@ui/state/game-store'
import {stageNames,type Business} from '@content/organization'
import {sectorName,ventures} from '@content/industry-network'
import {Atelier,Glyph} from './atelier-art'

const tips={
 game:'发售后先看评分，再对照销量和玩家评价，给下一作找方向。',
 engine:'签约后留意工作室的实际采用情况，再决定下一版补哪项能力。',
 hardware:'把库存和售出量一起看。缺货时及时补产，也要留钱给开发套件。',
 platform:'用户增长后看成交和佣金，补充兼容作品，给玩家留下来的理由。',
 publishing:'签约后关注发售日期和分成。对照预付款，判断还需多久回本。'
}
function snapshot(s:ReturnType<typeof useGameStore.getState>){
 const c=s.game?.world.companies.find(x=>x.isPlayer)??s.company
 const games=s.game?.world.products.filter(x=>x.companyId===c?.id)??[]
 const last=games[games.length-1]
 const work=ventures(c)
 const day=s.game?.calendar.currentDayIndex??s.dayIndex
 const third=s.game?.world.products.filter(p=>p.companyId!==c?.id)??[]
 const projects=s.game&&c?.engineLab?.deals.length?projectHistory(s.game.world).filter(p=>p.companyId!==c.id&&p.phase!=='CANCELLED'&&p.technicalPlan?.engine.origin==='license'&&p.technicalPlan.engine.seller===c.id):[]
 const match=c?.circuit?.[0]
 const labs=(c?.innovations??[]).map(x=>({id:x.business+':'+x.target,title:x.title,ready:x.ready,passed:x.prototype?.passed,label:x.prototype?signatures[x.business][x.prototype.choice][0]:x.name}))
 const office=(c?.office?.rules??[]).map(r=>({kind:r.kind,count:r.count,status:r.status}))
 const brands=c?.imprints?.lines.map(l=>({name:l.name,stars:l.stars,size:l.items.length,closed:l.items.filter(x=>x.closed!==undefined).length,latest:l.items[0]?.mark}))??[]
 return {day,brands,statement:c?.centers?.lines[0]?.last,outsourced:c?.centers?.lines.reduce((n,t)=>n+t.lastPaid,0),investment:c?.capital?.[0]?{...c.capital[0]}:undefined,rival:c?.rivalry?.log[0]?{...c.rivalry.log[0]}:undefined,issue:c?.legacy?.chronicle?.issues[0],office,labs,match:match?{...match}:undefined,adoptions:projects.map(p=>({id:p.id,name:p.name})),
  customers:third.filter(p=>p.technicalPlan?.engine.origin==='license'&&p.technicalPlan.engine.seller===c?.id).map(p=>({id:p.id,name:p.name,date:p.launchDay})),
  launches:games.filter(p=>day>p.launchDay).map(p=>({id:p.id,name:p.name,units:p.salesByPeriod.filter(r=>r.dayIndex===p.launchDay+1).reduce((n,r)=>n+r.grossUnits,0),unit:tradeUnit(p.supportedPlatformIds[0]??'')})),cash:c?.cashBalanceCents??0,stage:c?.organization?.stage??0,
  games:games.length,last:last?.name,score:last?.reviewScore,
  deals:c?.engineLab?.deals.length??0,tools:c?.engineLab?.releases.length??0,
  letters:c?.legacy?.letters.length??0,reviews:c?.legacy?.reviews.length??0,
  work:work.map(v=>({name:v.name,id:v.id,kind:v.kind,cost:v.cost,income:v.income,users:v.users,units:v.units,ready:v.ready,closed:v.closed,stock:v.stock,hardware:v.console?.released,
    launch:v.mandate?v.mandate.launched:v.ready,slot:v.mandate?.slot,
    titles:v.console?third.filter(p=>p.technicalPlan?.deviceId===v.id).map(p=>({id:p.id,name:p.name})):[],
    catalog:v.kind==='platform'?s.game?.world.products.filter(p=>p.status==='active'&&(p.technicalPlan?.store===v.id||p.storefront?.venture===v.id&&p.storefront.until>=day)).length:undefined}))}
}
type Shot=ReturnType<typeof snapshot>
const precise=(value:number)=>(value/100).toLocaleString('en-US',{style:'currency',currency:'USD'})
function highlights(a:Shot,b:Shot){
 const notes:string[]=[]
 for(const l of b.brands){
  const old=a.brands.find(x=>x.name===l.name)
  if(l.closed>(old?.closed??0))notes.push('品牌考核 · '+l.name+'　'+(old?.stars??0)+' → '+l.stars+' 星')
  if(l.size>(old?.size??0))notes.push(l.name+' 推出「'+l.latest+'」 · 新品开始考核')
 }
 if(b.issue&&a.issue?.end!==b.issue.end)notes.push('市场 · 产业季报发布'+(b.issue.firms[0]?' · '+b.issue.firms[0].name+' 领跑':''))
 for(const r of b.office){
  const old=a.office.find(t=>t.kind===r.kind)
  const n=r.count-(old?.count??0)
  if(n>0)notes.push(sectorName[r.kind]+'托管 · 执行 '+n+' 次，详见执行记录')
  else if(r.status!==old?.status&&/周转金|额度不足/.test(r.status))notes.push(sectorName[r.kind]+'托管 · '+r.status)
 }
 for(const x of b.labs){
  const old=a.labs.find(t=>t.id===x.id)
  if(x.passed!==undefined&&old?.passed===undefined)notes.push('★ 技术突破 · '+x.label+' · '+x.title+' · '+formatDay(x.passed))
  else if(x.ready>a.day&&x.ready<=b.day)notes.push('工坊完工 · '+x.title+' · '+x.label)
 }
 if(b.rival?.verdict&&(!a.rival?.verdict||a.rival.from!==b.rival.from))notes.push('商业博弈 · '+b.rival.name+' · '+b.rival.verdict)
 if(b.investment&&b.investment.start===a.investment?.start){
  if(!a.investment.reason&&b.investment.reason)notes.push('战略投资 · '+b.investment.reason+' · 累计支付 '+formatMoney(b.investment.paid))
  else if(b.investment.rounds>a.investment.rounds)notes.push('战略投资 · 第 '+b.investment.rounds+' 期续投 '+formatMoney(b.investment.fee))
 }
 if(b.statement!==a.statement&&b.outsourced)notes.push('本期外包费 '+formatMoney(b.outsourced)+' · 经营托管 → 战略投资 → 设施与外包')
 const t=b.match
 if(t){
  const label=t.studio+' · '
  if(t.result&&!a.match?.result)notes.push(label+verdict[t.result]+(t.mode==='race'?' '+t.left+' : '+t.right+' '+t.unit:''))
  else if(t.start!==a.match?.start)notes.push(label+(t.mode==='race'?'作品对决 · '+t.opponent:'联合推广开始'))
  else if(t.comeback&&!a.match?.comeback)notes.push(label+'半程追赶 · 《'+(t.comeback===t.mine?t.title:t.opponent)+'》')
 }
 if(b.stage>a.stage)notes.push('企业迈入'+stageNames[b.stage])
 if(b.games>a.games)notes.push('《'+b.last+'》发售'+(b.score==null?'':' · 媒体评分 '+(b.score/10).toFixed(1)))
 for(const g of b.launches)if(!a.launches.some(x=>x.id===g.id))notes.push('《'+g.name+'》首日成交 '+g.units.toLocaleString()+' '+g.unit)
 for(const p of b.adoptions)if(!a.adoptions.some(x=>x.id===p.id))notes.push('客户采用引擎 · 《'+p.name+'》')
 for(const p of b.customers)if(!a.customers.some(x=>x.id===p.id))notes.push('授权作品上市 · 《'+p.name+'》 '+formatDay(p.date))
 if(b.tools>a.tools)notes.push('研发完成 · 已发布 '+b.tools+' 个版本')
 if(b.deals>a.deals)notes.push('引擎授权签约 · 新增 '+(b.deals-a.deals)+' 份合同')
 for(const v of b.work){
  const old=a.work.find(x=>x.id===v.id)
  const label=v.name+' · '
  if(!old)notes.push(label+({hardware:'研发立项',platform:'平台筹备',publishing:'发行签约'}[v.kind]))
  else if(!old.closed){
   if(v.kind==='publishing'){
    if(v.launch!==undefined&&b.day>=v.launch&&(old.launch===undefined||a.day<old.launch))
     notes.push(label+(v.slot===undefined?'代理生效':'正式上市')+' · '+formatDay(v.launch))
    else if(v.launch===undefined&&!v.closed&&v.slot!==undefined&&a.day<v.slot&&b.day>=v.slot)notes.push(label+'已延期，待完工')
   }else if(a.day<v.ready&&b.day>=v.ready)notes.push(label+(v.kind==='hardware'?'研发完成':'正式开放'))
   if(v.hardware!==undefined&&old.hardware===undefined)notes.push(label+'主机上市')
   for(const p of v.titles)if(!old.titles.some(t=>t.id===p.id))notes.push(label+'第三方游戏《'+p.name+'》上市')
   if(!v.closed&&old.stock>0&&!v.stock&&v.hardware!==undefined)notes.push(label+'库存售罄')
   if(!v.closed&&old.catalog&&v.catalog===0)notes.push(label+'在售作品已清空，需补签')
   if(!old.income&&v.income>0)notes.push(label+'首次回款 · 本期合计 '+precise(v.income))
   if(old.income<=old.cost&&v.income>v.cost)notes.push(label+'已收回直接投入')
   if(v.closed)notes.push(label+(v.kind==='publishing'?'合约结束':'结束经营'))
  }
 }
 if(b.reviews>a.reviews)notes.push('行业专刊 · 年度评选结果已公布')
 if(b.letters>a.letters)notes.push('行业专刊 · 收到新来信')
 return notes
}
type Entry={day:number;delta:number;notes:string[];days:number}
export function StudioPulse({kind}:{kind:Business}){
 const s=useGameStore()
 const [open,toggle]=React.useState(false)
 const ref=React.useRef<HTMLDialogElement>(null)
 const [rows,set]=React.useState<Entry[]>([])
 const [unread,mark]=React.useState(false)
 const [toast,show]=React.useState('')
 React.useEffect(()=>{
  let state=useGameStore.getState(),before=snapshot(state)
  return useGameStore.subscribe(next=>{
   const fresh=next.loadRevision!==state.loadRevision||next.game!==state.game||(next.game?.calendar.currentDayIndex??next.dayIndex)<before.day||next.company?.id!==state.company?.id
   state=next
   const now=snapshot(next)
   const old=before
   before=now
   if(fresh){set([]);show('');mark(false);return}
   const notes=highlights(old,now)
   const delta=now.cash-old.cash,days=now.day-old.day
   if(!notes.length&&!delta)return
   if(notes.length){
    const main=notes.find(n=>!n.includes('托管 · 执行')&&!n.startsWith('本期外包费'))
    if(main)show(main)
    mark(true)
   }
   set(list=>{
    // Keep individual decisions and milestones. Combine daily ticks within one week.
    const top=list[0]
    if(!notes.length&&days&&top?.days&&!top.notes.length&&days+top.days<=7)
     return [{day:now.day,delta:top.delta+delta,days:days+top.days,notes},...list.slice(1)]
    return [{day:now.day,delta,days,notes},...list].slice(0,32)
   })
  })
 },[])
 React.useEffect(()=>{
  if(!toast)return
  const timer=setTimeout(()=>show(''),3800)
  return ()=>clearTimeout(timer)
 },[toast])
 const c=s.company
 if(!c?.organization)return null
 const snap=open?snapshot(s):null
 const items=snap?.work.filter(v=>v.kind===kind)??[]
 const sum=(key:'units'|'users'|'income')=>items.reduce((n,v)=>n+(key==='users'&&v.closed?0:v[key]),0)
 const figures=snap&&{game:'已发售 '+snap.games+' 款'+(snap.last?' · 最新《'+snap.last+'》':''),engine:'已发布 '+snap.tools+' 版 · 累计授权 '+snap.deals+' 份',hardware:'累计售出 '+sum('units')+' 台',platform:'各平台活跃合计 '+sum('users')+' 人次',publishing:'累计签约 '+items.length+' 份 · 分成 '+formatMoney(sum('income'))}
 return <><button className="pulse-trigger" aria-haspopup="dialog" aria-label="经营动态" onClick={()=>{s.setSpeed('paused');toggle(true);ref.current?.showModal();mark(false);show('')}}>
 <Glyph kind={kind}/>经营动态{unread&&<i/>}{toast&&<span className="pulse-notice" role="status">{toast}</span>}</button>
 {createPortal(<>
 <dialog ref={ref} aria-label="经营动态" className="pulse-log" onClose={()=>toggle(false)}>{snap&&figures&&<>
 <header><strong>经营动态</strong><button className="btn" onClick={()=>ref.current?.close()}>返回经营</button></header>
 <div className="pulse-columns"><section><Atelier kind={kind}/><h2>{c.name}</h2><b>{stageNames[snap.stage]}　/　{sectorName[kind]}</b>
 <p>{figures[kind]}</p><p>{tips[kind]}</p><strong>账面现金　{formatMoney(snap.cash)}</strong></section>
 <div><h3>公司现金变化 · 按结算日</h3><small>本次开局或读档后最近 32 条 · 包含所有业务收支</small>
 <div className="pulse-list" tabIndex={0}>{!rows.length&&<p>签约、投入或推进时间后，可在这里回看资金变化与里程碑。</p>}
 {rows.map((r,i)=><article key={i}><time>{formatDay(r.day)}{r.days>1?' · '+r.days+' 天':''}</time><b className={r.delta<0?'negative':'positive'}>{r.delta>0?'+':''}{r.delta?precise(r.delta):'—'}</b>
 <span>{r.notes.join('　·　')||(r.days?'过去 '+r.days+' 天净变化':'当日资金变动')}</span></article>)}</div></div></div>
 </>}</dialog></>,document.body)}</>
}
