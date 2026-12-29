import React from 'react'
import {useGameStore,formatDay} from '@ui/state/game-store'
import {eraReview} from '@content/era-review'
import {industryTimeline} from '@content/industry-history'
export function Chronicle(){
 const {game,company}=useGameStore()
 const [query,setQuery]=React.useState('')
 if(!game||!company)return null
 const catalog=game.world.products.filter(g=>(g.originalStudio??g.companyId)===company.id)
 const series=catalog.filter(g=>g.predecessorProductId)
 const best=catalog.filter(g=>g.press).sort((a,b)=>(b.reviewScore??0)-(a.reviewScore??0))[0]
 const era=eraReview(game.calendar.currentDayIndex,company,game.world.companies,game.world.products)
 const log=game.world.historyLog
 const stories=log??industryTimeline(game.world).map(s=>({id:'t'+s.day+'-'+s.text.length+'-'+s.text.slice(0,8),day:s.day,text:s.text}))
 const honors=log?.filter(e=>e.honor&&e.day>=company.foundingDay)??[]
 const shown=query.trim()?stories.filter(s=>s.text.includes(query.trim())):stories
 return <section className="history-book" data-testid="chronicle"><h3>产业年鉴</h3>
 <p>{company.name}　·　知名度 {company.brand}　·　玩家信任 {company.trust??50}</p>
 {honors.length>0&&<div data-testid="chronicle-honors"><b>行业荣誉 · {honors.length} 项</b><ul>{honors.slice(0,8).map(h=><li key={h.id}><b>{h.honor}</b> · {formatDay(h.day)}　{h.text}</li>)}</ul></div>}
 <details><summary>{era.year} · {era.future?'未来推演':'时代对照'} · 查看产业变化</summary>
 <p>历史参照 · R03 已收录截至本日的事件 {era.annotations} 条。{era.yearbook?'最近可查年度数据为 '+era.yearbook+' 年。':''}{era.future?'2026 年之后的市场变化由模拟产生。':''}</p>
 {era.source&&<p>企业 · {era.source} 在本局的对应企业为 {era.firm}，实际经营由本局决定。</p>}
 {era.device&&<p>设备 · {era.device} {era.since?'· 资料日期 '+era.since:'· 模拟设备'}。本局硬件条件支持「{era.tech}」{era.condition?'，可用于'+era.condition:''}。实际开发仍需兼容工具。</p>}
 <p>本局发生 · 你参与制作、提供引擎或主机的作品共 {era.shipped} 款。{era.latest?'最近一款《'+era.latest+'》采用 '+era.engine+'。':''}</p></details>
 <details><summary>本局经营回顾 · 从 {formatDay(company.foundingDay)} 至今</summary>
 <p>已推出 {catalog.length} 款作品，其中 {series.length} 款续作。已掌握 {company.technologies?.length??0} 项研究成果。</p>
 {best&&<p>媒体评价最高的作品　《{best.name}》 · {((best.reviewScore??0)/10).toFixed(1)} / 10</p>}
 <p>{company.status==='dissolved'?'公司已经退出，作品仍留在年鉴里。':'可继续经营，或把今天作为这一局的纪念日。'}</p></details>
 {stories.length?<details open={!!query}><summary>查阅本局产业记录 · {shown.length} 条</summary>
  <input aria-label="检索产业记录" placeholder="按作品、公司或荣誉检索" value={query} onChange={e=>setQuery(e.target.value)}/>
  <ol>{shown.map(s=><li key={s.id}><b>{formatDay(s.day)}</b>　{('honor' in s&&s.honor)?'【'+s.honor+'】':''}{s.text}</li>)}</ol></details>:<p>第一款作品问世时，故事就开始了。</p>}
 </section>
}
