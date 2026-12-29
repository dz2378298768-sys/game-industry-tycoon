import React from 'react'
import {industry,historyAvailable,industrySource,industryLabel,referenceDevices} from '@content/industry-reference'
import {useGameStore,formatDay} from '@ui/state/game-store'
import {availablePlatforms} from '@content/queries'
import {platformAvailability} from '@content/c1-content'
import {Chronicle} from './studio-history'

type Section='firms'|'systems'|'works'|'tech'|'events'|'metrics'
type RecordView={id:string;title:string;subtitle:string;detail:string;refs:string[];urls?:string[];simulation?:string|undefined}

const tabs:{id:Section;label:string}[]=[
  {id:'firms',label:'企业与参与者'},{id:'systems',label:'设备与平台'},{id:'works',label:'作品档案'},
  {id:'tech',label:'技术与渠道'},{id:'events',label:'历史事件'},{id:'metrics',label:'统计依据'}
]
const access:Record<string,string>={software:'软件发行',negotiated:'需合作或渠道授权',uncertain:'准入待核',trial:'局部试销',kit:'开发套件',other:'场地竞争设备',fixed:'固定内容设备',reference:'历史平台参照'}

export function IndustryDesk(){
  const {dayIndex,game,company}=useGameStore()
  const [section,setSection]=React.useState<Section>('firms')
  const [query,setQuery]=React.useState('')
  const [selected,setSelected]=React.useState('')
  const facts=historyAvailable(dayIndex)
  const snapshot=facts.opening
  const currentCompanies=game?.world.companies??[]
  const currentProducts=game?.world.products??[]
  const livePlatforms=availablePlatforms(dayIndex).filter(p=>platformAvailability(p.id,dayIndex)>0)
  const companyNote=(ref:string)=>{
    const simulated=currentCompanies.find(c=>c.industryRef===ref)
    return simulated?'模拟企业 · '+simulated.name+' · '+(simulated.status==='active'?'经营中':simulated.status==='bankrupt'?'破产重组':'已退出'):'历史参与者 · 当前没有独立模拟公司'
  }
  const deviceNote=(ref:string)=>{
    const link=industry.devices.find(d=>d.ref===ref)
    if(!link)return '历史设备 · 尚未关联市场模型'
    const platform=livePlatforms.find(p=>p.id===link.bucket)
    return [access[link.access]??'历史参照',platform?'模拟市场分类 · '+platform.displayNameZh:'当前无独立可发行市场'].join('　·　')
  }
  const productNote=(ref:string)=>{
    const product=currentProducts.find(p=>p.industryRef===ref)
    return product?'对应模拟作品 · '+product.name:'历史作品资料 · 无独立模拟作品'
  }
  const collectEntities=(kind:string,exclude:Set<string>):RecordView[]=>facts.entities.filter(e=>e.kind===kind&&!exclude.has(e.id)).map(e=>({
    id:e.id,title:e.label,subtitle:String(e.source_year)+' 年 · 资料节点',
    // Payload notes can summarize later events. The source is available without
    // inserting those future events into the in-game historical feed.
    detail:'已核对的历史索引。资料年份的具体含义、地区及限制见原始来源。',
    refs:e.sources,simulation:kind==='companies'?companyNote(e.id):kind==='platforms'?deviceNote(e.id):undefined
  }))
  let records:RecordView[]=[]
  if(section==='firms'){
    const rows=snapshot?.firms??[]
    records=[...rows.map(f=>({id:f.ref,title:f.label,subtitle:f.region+' · '+f.role,detail:f.detail,refs:f.sources,simulation:companyNote(f.ref)})),...collectEntities('companies',new Set(rows.map(f=>f.ref)))]
  }else if(section==='systems'){
    const rows=snapshot?.systems??[]
    records=[...rows.map(p=>({id:p.ref,title:p.label,subtitle:p.region+' · '+(p.known_by??'开局已知')+' · '+p.channel,detail:p.detail,refs:p.sources,simulation:deviceNote(p.ref)})),...collectEntities('platforms',new Set(rows.map(p=>p.ref)))]
  }else if(section==='works'){
    const rows=snapshot?.works??[]
    records=[...rows.map(w=>({id:w.ref,title:w.title,subtitle:w.date_ref+' · '+(snapshot?.systems.find(p=>p.id===w.system)?.label??w.system),detail:[snapshot?.firms.find(f=>f.id===w.party)?.label??w.party,w.format,w.evidence].filter(Boolean).join(' · '),refs:w.sources,simulation:productNote(w.ref)})),...collectEntities('games',new Set(rows.flatMap(w=>w.historyId?[w.historyId]:[])))]
  }else if(section==='tech'){
    const rows=snapshot?.tech??[]
    records=[...rows.map(t=>({id:t.ref,title:t.label,subtitle:'1980 年开局资料 · '+(t.systems??''),detail:t.detail,refs:t.sources,simulation:'技术实例 · 需通过游戏内研究或授权获得能力'})),...collectEntities('technology',new Set(rows.map(t=>t.ref)))]
  }else if(section==='events'){
    records=[...facts.events.map((e,i)=>({id:'event_'+i,title:e.label,subtitle:e.date_ref+' · '+e.region,detail:e.detail,refs:e.sources})),...collectEntities('company_events',new Set()),...facts.annual.filter(a=>a.kind.includes('史实')||a.disposition==='背景').map(a=>({id:'event_'+a.id,title:a.area+' · '+a.metric,subtitle:a.year+' · 年鉴资料',detail:a.notes??'历史资料',refs:[],urls:a.urls}))]
  }else{
    records=[
      ...(snapshot?.evidence??[]).map((e,i)=>({id:'opening_evidence_'+i,title:e.label,subtitle:e.date_ref+' · '+e.region+' · '+e.kind,detail:[e.amount,e.unit,e.detail].filter(Boolean).join(' '),refs:e.sources})),
      ...facts.observations.map(o=>({id:o.id,title:industryLabel(o.subject)+' · '+o.metric,subtitle:[o.as_of,o.scope,o.period].join(' · '),detail:[o.value,o.unit,o.qualifier].join(' · '),refs:o.sources})),
      ...facts.annual.map(a=>({id:a.id,title:a.area+' · '+a.metric,subtitle:a.year+' · '+a.period+' · '+a.disposition,detail:[a.raw_value,a.unit,a.notes].filter(x=>x!==null).join(' '),refs:[],urls:a.urls}))
    ]
  }
  const term=query.trim().toLowerCase()
  const filtered=records.filter(r=>!term||[r.title,r.subtitle,r.detail,r.simulation].some(x=>x?.toLowerCase().includes(term)))
  const item=filtered.find(r=>r.id===selected)??filtered[0]
  return <section className="industry-desk" data-testid="industry-desk">
    <header className="industry-head"><div><small>产业数据库 {industry.version} · {formatDay(dayIndex)}</small><h2>产业档案</h2></div><p>历史资料与当前模拟企业、作品和平台关联。资料按游戏日期开放，统计口径保留来源。{company?.industryVersion!=='R03'&&' 当前为旧存档，模拟企业保持原名单。'}</p></header>
    <div className="dashboard-tabs industry-tabs" role="group" aria-label="产业资料分类">{tabs.map(t=><button key={t.id} aria-pressed={t.id===section} onClick={()=>{setSection(t.id);setQuery('');setSelected('')}}>{t.label}</button>)}</div>
    <div className="industry-body">
      <section className="industry-list"><label>搜索本类资料<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="名称、地区、年份"/></label><small>{filtered.length} 条已到时点的记录</small>
        <div className="industry-list-items">{filtered.map(r=><button key={r.id} aria-pressed={item?.id===r.id} onClick={()=>setSelected(r.id)}><b>{r.title}</b><small>{r.subtitle}</small></button>)}</div>
        {!filtered.length&&<p>当前没有符合条件的记录。</p>}
      </section>
      <section className="industry-detail">
        {item?<><small>{item.subtitle}</small><h2>{item.title}</h2><p>{item.detail}</p>
        {item.simulation&&<p className="industry-match">{item.simulation}</p>}
        <h3>资料来源</h3>
        {item.refs.map(ref=>{const source=industrySource(ref);return source?<p key={ref}><a href={source.url} target="_blank" rel="noreferrer">{source.title}</a></p>:null})}
        {item.urls?.map(url=><p key={url}><a href={url} target="_blank" rel="noreferrer">{url}</a></p>)}
        <small>资料标识 {item.id}</small></>:<p>选择一条档案查看资料。</p>}
      </section>
    </div>
    {company&&<Chronicle/>}
    <footer className="industry-footer">R03 研究库 · {industry.counts.history_entities} 个历史实体 · {industry.counts.sales_reference.toLocaleString()} 条历史销量样本 · {industry.counts.regional_catalog.toLocaleString()} 条地区目录 · {industry.counts.sources} 个来源。历史销量样本保存在工程数据库中，模拟经营流水由游戏生成。</footer>
  </section>
}

export function PlatformReference({platformId,dayIndex,go}:{platformId:string;dayIndex:number;go:(route:string)=>void}){
  const market=useGameStore(s=>s.company?.startingMarketId)
  const refs=referenceDevices(platformId,dayIndex,market)
  const all=referenceDevices(platformId,dayIndex)
  if(!all.length)return null
  return <div className="platform-reference"><small>{refs.length?'历史设备参照 · '+refs.map(d=>d.label).join('、'):'本地区设备资料待核 · 其他地区参照 '+all.map(d=>d.label).join('、')}</small><button className="folio-link" type="button" onClick={()=>go('industry')}>查产业档案 →</button></div>
}

