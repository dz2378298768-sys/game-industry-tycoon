import React from 'react'
import {formatDay,useGameStore} from '@ui/state/game-store'
import {tradeUnit} from '@content/audience-economy'
import {adopt,feedback,gameFit,measure,paths,planFor,reputation,setPath,target,workOf} from '@content/house'
import type {Business} from '@content/organization'
import {sectorName,ventures} from '@content/industry-network'
import './house.css'

const verb={game:'发售',engine:'发布版本',hardware:'开始研发',platform:'开始筹建',publishing:'签订代理或投资合同'}
const impact={game:'作品触达',engine:'客户报价上限',hardware:'每周需求',platform:'上架游戏触达',publishing:'代理作品触达'}
const date=(d:number)=>formatDay(d).split(' ')[0]
export function HouseDesk({kind:k,note}:{kind:Business;note:(s:string)=>void}){
 const {game:g,company:c,dayIndex:d,refresh}=useGameStore()
 const [more,show]=React.useState(false)
 if(!g||!c)return null
 const plan=planFor(c,k)
 const live=k==='hardware'||k==='platform'
 const list=(c.house?.history??[]).filter(w=>w.kind===k).reverse()
 const legacy=ventures(c).filter(v=>v.kind===k&&live&&!v.closed&&v.ready<=d&&(!v.console||v.console.released!==undefined)&&!workOf(c,k,v.id))
 const studios=g.world.companies.filter(t=>!t.isPlayer&&t.status==='active'&&t.persona==='indie')
 const relevant=k==='engine'?g.engineProspects().filter(p=>p.device&&studios.some(t=>t.id===p.id)).length:studios.length
 const active=plan!==undefined?paths[k][plan]:undefined
 const change=(i?:number)=>{
  if(!setPath(c,k,i))return note('当前无法调整，请检查公司状态和业务权限。')
  refresh();note(i===undefined?'新产品不指定特色，旧产品保留原方向。':'已选「'+paths[k][i]![0]+'」，下次'+verb[k]+'时生效。')
 }
 return <div className="house-desk">
 <div className="house-heading"><strong>{sectorName[k]} · {active?active[0]:'自由经营'}</strong>
 {plan!==undefined&&<button onClick={()=>change()}>后续新品不指定</button>}</div>
 <div className="house-picks">{paths[k].map(([title,rule,audience],i)=>{
  const level=reputation(c,k,i)
  return <button key={title} aria-pressed={plan===i} onClick={()=>change(i)}>
  <small>{plan===i?'✓ 已选':audience}</small><b>{title}</b><span>{rule}</span>
  <em aria-label={'口碑 '+level+' 级'}>{'◆'.repeat(level)}{'◇'.repeat(5-level)}</em></button>
 })}</div>
 {(k==='engine'||k==='publishing')&&<div className="house-market">当前{ k==='engine'?'有目标设备的独立客户':'在营独立团队'} {relevant} 家。{!relevant?'暂时没有独立团队可选，建议等新公司入场。':'签约前留意团队类型和项目需求。'}</div>}
 {k==='hardware'&&!ventures(c).some(v=>v.console?.released!==undefined&&!v.closed)&&<div className="house-market">世代传承需要已上市的上一代原创主机，首款主机可先选择普及或旗舰。</div>}
 <p>在{verb[k]}时确定方向。符合条件的{impact[k]}更高，偏离时更低。口碑越高，两者差距越大。{live?'已启用的产品每年沿用当前选择，未指定时延续原方向。':''}</p>
 <div className="house-target"><b>{k==='engine'?'首 90 天签约':'90 天内'} · {k==='game'?'匹配玩法、媒体至少 6 分、':''}符合条件的{measure[k]}达到 {target[k]}</b>
 <div>{k==='engine'?'新版发布':k==='platform'?'平台开业':k==='publishing'?'上市或代理生效':'产品上市'}后开始。达标积累一级口碑，未达标失去一级。后续同方向产品继承，最高五级。{k==='engine'?'匹配客户可在本次授权到期前立项，取消的项目不计入。':''}</div></div>
 {active&&legacy.map(v=><button key={v.id} className="house-attach" onClick={()=>{if(adopt(c,v,d)){refresh();note('从今天开始，之前的成绩不计入。')}}}>让《{v.name}》从今天起采用「{active[0]}」</button>)}
 <div className="house-heading"><strong>市场验证 · {list.filter(w=>w.met).length} 次达标</strong>{list.length>4&&<button onClick={()=>show(!more)}>{more?'收起':'查看全部 '+list.length+' 期'}</button>}</div>
 {!list.length&&<p>选择任一方向，再{verb[k]}。第一份市场反馈会出现在这里。</p>}
 {list.slice(0,more?undefined:4).map(w=>{
  const [title,rule,audience]=paths[k][w.choice]!
  const v=ventures(c).find(x=>x.id===w.key)
  const pending=v&&(v.mandate?v.mandate.launched===undefined:v.console?v.console.released===undefined:v.ready>d)
  const result=w.met===undefined?feedback(w,c,g.world,d):w
  const count=result.amount??0
  const product=k==='game'?g.world.products.find(t=>t.id===w.key):undefined
  const unit=product?tradeUnit(product.supportedPlatformIds[0]??''):k==='engine'?' 项':k==='hardware'?' 台':' 笔'
  const same=product?list.filter(x=>x!==w&&x.start<w.start&&x.choice===w.choice&&x.met!==undefined&&g.world.products.some(p=>p.id===x.key&&tradeUnit(p.supportedPlatformIds[0]??'')===unit)):[] 
  const previous=same[0]
  const contracts=k==='engine'?c.engineLab?.deals.filter(t=>t.snapshot&&w.contracts?.includes(t.snapshot.id))??[]:[]
  const launches=k==='engine'?g.world.projects.filter(t=>t.phase!=='CANCELLED'&&contracts.some(a=>a.buyer===t.companyId&&t.createdAt>=a.start&&t.createdAt<a.until)):[]
  const response=product?(!gameFit(product,w.choice,g.world.products.find(t=>t.id===product.predecessorProductId))?'本作偏离了招牌玩法，目标受众的兴趣下降。':(product.reviewScore??0)<60?'玩法契合，但媒体评价低于 6 分。':count<target.game?'玩法和评分已达标，还需更多成交。':'玩法、评价和成交均达标。'):undefined
  const reason=w.met?'已达标':w.met===false?'未达标':pending?'等待上市':date(w.until??w.start+90)+' 考核'
  return <div className="house-record" key={w.key+'-'+w.start}>
    <div><b>{w.title} · {title}</b><strong>{reason}</strong></div>
    {k==='engine'&&<small>签约 {c.engineLab?.deals.filter(t=>String(t.version)===w.key&&t.start<w.start+90).length??0} 份 · 其中匹配客户 {w.buyers?.length??0} 家 · {w.buyers?.length?'采用需要对方在考核期内立项':'查看研发工作台的客户需求'}</small>}
    <progress max={target[k]} value={count}/>
    <small>{audience} · {measure[k]} {count.toLocaleString()} / {target[k]} {unit}　继承 {w.standing} 级</small>
    {response&&<p>{response}{previous&&w.met!==undefined?' 上次同方向的《'+previous.title+'》首 90 天为 '+(previous.amount??0).toLocaleString()+' '+unit+'。':''}</p>}
    {k==='engine'&&contracts.length>0&&<p>{contracts.slice(0,2).map(t=>t.name).join('、')} · 共 {contracts.length} 份匹配合同。{count?'已有客户采用本版。':launches.length?'匹配客户有新作，但未采用这份授权。':'授权期内尚无有效新项目。'}</p>}
    {!response&&(w.met===false?<p>{v?.closed&&v.closed<w.start+90?'经营提前结束。':!result.fit?(k==='game'?'检查媒体评价与玩法搭配。':'没有满足条件的记录。')+'下次留意'+rule+'。':'已有目标受众响应，但数量未达标。'}</p>:w.met===true?<small>　{audience}认可了这条路线。</small>:null)}
  </div>
 })}
 </div>
}
