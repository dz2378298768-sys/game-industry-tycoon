import React from 'react'
import {useGameStore,formatDay,formatMoney} from '@ui/state/game-store'
import {status,styles,negotiate,willingness} from '@content/rivalry'
import type {Business} from '@content/organization'
import {labels} from '@content/chronicle'
import {sectorName} from '@content/industry-network'
import {field,sales} from '@content/circuit'

const metric={game:'自研游戏',engine:'获本公司引擎授权的作品',hardware:'原创主机上的作品',platform:'平台签约作品',publishing:'发行代理作品'}
const date=(d:number)=>formatDay(d).split(' ')[0]
export function RivalBoard({kind}:{kind:Business}){
 const {company:c,game:g,dayIndex:d,refresh}=useGameStore()
 const [id,choose]=React.useState(''),[note,set]=React.useState('')
 if(!c||!g)return null
 const f=field(g.world,c,kind,d),log=c.rivalry?.log??[],x=log[0],running=x&&!x.verdict
 const peers=f.peers.map(a=>{
  const titles=f.live.filter(t=>t.companyId===a.id)
  const volume=titles.reduce((v,t)=>v+sales(t,d),0)
  const r=c.rivalry?.firms.find(t=>t.id===a.id)
  return {a,volume,r,titles,shared:titles.filter(t=>f.own.includes(t)).length}
 }).sort((a,b)=>Number(!!running&&b.a.id===x?.peer)-Number(!!running&&a.a.id===x?.peer)||Number(b.volume>0)-Number(a.volume>0)||b.shared-a.shared||b.volume-a.volume)
 const row=peers.find(t=>t.a.id===id)??peers[0]
 const decide=(side:'share'|'push')=>{
  if(row&&negotiate(g.world,c,d,kind,row.a.id,side)){refresh();set('');choose(row.a.id)}
  else set('当前不可签订，请核对企业状态和上次到期日。')
 }
 const history=log.map(z=><div className="circuit-card" key={z.from}>
 <div>{date(z.from+1)} — {date(z.end)}　{z.name} · {sectorName[z.kind]} · {z.side==='push'?'竞争':'共营'}<b>{z.verdict??'剩余 '+(z.end-d)+' 天'}</b></div>
 <small>我方独立 {formatMoney(z.left)}　对方独立 {formatMoney(z.right)}　共同 {formatMoney(z.common)}</small></div>)
 if(!row)return <section>暂无活跃对手。{history}</section>
 const {a,r}=row,rate=Math.round(willingness(c,a.id,d+1)*100)
 const ours=f.own.filter(t=>t.companyId!==a.id&&sales(t,d)>0).length
 const theirs=row.titles.filter(t=>!f.own.includes(t)&&sales(t,d)>0).length
 const common=row.titles.filter(t=>f.own.includes(t)&&sales(t,d)>0).length
 const busy=!!running||c.status!=='active'||c.archivedDay!==undefined
 return <main className="rival-board"><aside>{peers.map(t=><button key={t.a.id} aria-pressed={a.id===t.a.id} onClick={()=>{choose(t.a.id);set('')}}>{t.a.name}
 <small>{t.r?status(t.r):'初识'} · {t.shared?'合作中 '+t.shared+' 款':t.titles.length+' 款在售'} · {t.volume?'近期有成交':'近期无成交'}</small></button>)}</aside>
 <section key={a.id}>
 {running&&history[0]}
 <div className="rival-profile"><b>{a.name}　/　{r?status(r):'初识'}</b><span>信任 {r?.trust??0}　敌意 {r?.heat??0}</span>
 <div>{r?styles[r.strategy]:'观察市场'} · {r?.genre?labels[r.genre]??r.genre:'等待选题'}　{r?'下次复盘 '+date(r.until):''}</div>
 <small>{r?.last??'暂无交集'}　·　成功合作 {r?.allies??0} 次　交手 {r?.races??0} 次　我方 {r?.wins??0} 胜 {r?.losses??0} 负</small>
 </div>
 <div style={{margin:'9px 0',lineHeight:1.5}}>
 <b>近 30 天有成交的游戏</b>　我方独立 {ours}　对方独立 {theirs}　共同 {common}
 <small>{metric[kind]}按游戏流水比较，{kind==='hardware'?'不含主机销量。':kind==='engine'?'不含授权费。':'共同作品单列。'}{(!ours||!theirs)&&'有一方缺少独立成交，竞争可能无奖励。'}</small>
 <small>明日对方的引擎估价 {rate>=0?'+':''}{rate}%，选用我方主机的评估分 {rate>=0?'+':''}{rate}。关系影响全公司。</small></div>
 <div className="rival-options">
 <div><button disabled={busy} onClick={()=>decide('share')}>共营 · 180 天</button>
 <small>{kind==='game'?'双方作品触达各增 6%，双方都有流水才增加信任。':'共同作品触达增 18%，对方独立增 4%，我方独立减 4%。共同作品有流水才增加信任。'}引擎估价另加 9%，主机评估另加 9 分。</small></div>
 <div><button disabled={busy} onClick={()=>decide('push')}>正面竞争 · 180 天</button>
 <small>立即增加敌意。独立作品我方触达 +12%，对方 +7%，共同作品 −11%。引擎估价另减 9%，主机评估另减 9 分。</small></div>
 </div>
 {note&&<p role="alert">{note}</p>}
 <p>全公司共用一个名额。双方独立作品都有成交时，竞争胜方独立作品随后 90 天触达 +10%。</p>
 <details><summary>对手如何调整策略</summary><p>每 360 天及重要交涉后复盘。敌意会促使对方跟进我方畅销类型，匹配作品触达 +7%。其他企业通常每三次立项有两次优先考虑自家招牌、共同作品或行业热门，匹配触达 +3%。信任与敌意每级影响引擎估价 2 个百分点、主机评估 2 分，三点起成为长期伙伴或宿敌。</p></details>
 <h3>交涉记录 · 最近 20 期</h3>{history.slice(running?1:0)}
 </section></main>
}
