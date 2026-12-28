import React from 'react'
import {createPortal} from 'react-dom'
import {useGameStore,formatDay} from '@ui/state/game-store'
import {lineOf,designLine,pairLines,identity,threshold,candidates,proofNames} from '@content/imprint'
import type {Business} from '@content/organization'
import {sectorName,ventures,unitCost} from '@content/industry-network'
import './imprint.css'
import {HouseDesk} from './house-desk'
import {paths,planFor,reputation} from '@content/house'
const colors=['#93432e','#145753','#24486e','#673c60']
const names=['赤陶','松绿','靛蓝','桑紫']
const signs={game:'M10 12H54V47H10Z M17 28H31M24 21V35M41 29H44M36 35H39',engine:'M31 5L56 18V46L31 59L7 46V18Z M8 18L31 32L55 18M31 32V58M19 12L43 25',hardware:'M9 21H55V49H9Z M16 29H48M18 40H22M31 40H46M18 12H46',platform:'M5 24L32 8L59 24L32 40Z M6 34L32 49L58 34M6 43L32 58L58 43',publishing:'M8 24H21L52 10V50L21 37H8Z M21 25V37M13 38L20 54H30L24 39'}
const stamp=(d:number)=>formatDay(d).split(' ')[0]
const stars=(n:number)=>'★'.repeat(n)+'☆'.repeat(5-n)
export function ImprintDesk({initial}:{initial:Business}){
 const s=useGameStore(),{company:c,game:g,dayIndex:d}=s
 const ref=React.useRef<HTMLDialogElement>(null)
 const [open,show]=React.useState(false),[k,setK]=React.useState(initial),[name,setName]=React.useState(''),[mark,setMark]=React.useState('')
 const [mode,setMode]=React.useState<0|1>(0),[bold,risk]=React.useState(false),[auto,keep]=React.useState(true)
 const [ink,paint]=React.useState(0),[key,select]=React.useState(''),[msg,note]=React.useState(''),[tab,view]=React.useState(0)
 const [partner,link]=React.useState<Business>()
 React.useEffect(()=>{if(open)ref.current?.showModal()},[open])
 if(!g||!c?.organization)return null
 const org=c.organization,all=org.businesses,l=lineOf(c,k),starting=all.includes(initial)?initial:org.founder
 const choose=(b:Business)=>{
  const line=lineOf(c,b)
  setK(b);setName(line?.name??(c.name.slice(0,10)+sectorName[b].slice(0,2)));setMark(line?.mark??identity[b][0][0])
  setMode(line?.mode??0);risk(!!line?.bold);keep(line?.auto??true);paint(line?.ink??0);note('')
  const opts=candidates(g.world,c,b,d)
  select(opts.find(t=>!line?.items.some(x=>x.key===t.key&&x.closed===undefined))?.key??'')
  link(all.find(q=>q!==b&&lineOf(c,q)));view(line?.items.length?1:0)
 }
 const style=planFor(c,k)
 const first=lineOf(c,starting)
 const entry=<button aria-label="品牌工坊" className="imprint-open" title={(first?.name??'品牌工坊')+' · 企业特色'} onClick={()=>{s.setSpeed('paused');choose(starting);show(true)}}>{first?'◆ '+first.name:'品牌工坊'}</button>
 if(!open)return entry
 const opts=candidates(g.world,c,k,d).filter(t=>!l?.items.some(x=>x.key===t.key&&x.closed===undefined))
 const choice=opts.find(t=>t.key===key)
 const pair=c.imprints?.pair
 const peer=pair?.a===k?pair.b:pair?.b===k?pair.a:undefined
 const bonus=peer?Math.min(2,lineOf(c,peer)?.stars??0):0
 const effect=k==='hardware'?'每周需求':k==='engine'?'新签客户报价上限':'市场触达'
 const locked=c.status!=='active'||c.archivedDay!==undefined
 const duplicates=c.imprints?.lines.some(t=>t.kind!==k&&t.name===name.trim())
 const game=g.world.products.find(p=>p.id===key),hw=ventures(c).find(v=>v.id===key)
 const fit=k==='game'&&game?(game.designOptionIds?.filter(x=>x.endsWith('-advanced')).length??0)>=2:k==='hardware'&&hw?hw.price>1.6*(hw.console?.cost??unitCost(hw.tier)):undefined
 const valid=name.trim()&&mark.trim()&&!duplicates&&!locked
 const pairAction=(b?:Business)=>{
  if(pairLines(c,d,k,b)){s.refresh();note(b?'联名已确定，后续新品生效。':'已结束联名，已推出产品沿用原约定。')}
  else note('请检查业务、品牌与联名期限。')
 }
 return <>{entry}{createPortal(<dialog className="imprint" ref={ref} onClose={()=>show(false)} aria-label="品牌工坊">
 <header><b>品牌工坊</b><span>{c.name}　/　{stamp(d)}</span>
 <button aria-pressed={tab===3} onClick={()=>{view(3);note('')}}>企业特色</button>
 <button aria-pressed={tab===0} onClick={()=>{view(0);note('')}}>设计新品</button>
 <button aria-pressed={tab===1} onClick={()=>{view(1);note('')}}>产品履历</button>
 {org.stage===4&&<button aria-pressed={tab===2} onClick={()=>{view(2);note('')}}>集团联名</button>}
 <button onClick={()=>ref.current?.close()}>返回经营</button></header>
 <div className="imprint-layout"><aside>
 <div className="imprint-art" style={{backgroundColor:colors[ink]}}>
 <small>{sectorName[k]}　/　{tab===3?c.house?.history.filter(x=>x.kind===k).length??0:l?.items.length??0} 期</small>
 <svg width="82" height="82" viewBox="0 0 64 64" aria-hidden="true"><path d={signs[k]} stroke="currentColor" fill="none" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round"/></svg>
 <strong>{tab===3?c.name:tab===0?name||'未命名':l?.name??'等待创立'}</strong>
 <span>{tab===3?(style===undefined?'自由经营':paths[k][style]![2]):tab===0?mark:l?.mark}</span><b>{stars(tab===3?(style===undefined?0:reputation(c,k,style)):l?.stars??0)}</b></div>
 <div className="imprint-list">{all.map(b=><button key={b} aria-pressed={k===b} onClick={()=>{choose(b);if(tab===3)view(3)}}>{sectorName[b]}　{tab===3?(planFor(c,b)===undefined?'自由经营':paths[b][planFor(c,b)!]![0]):lineOf(c,b)?lineOf(c,b)!.stars+' 星':'待创立'}</button>)}</div>
 </aside>
 <section>{tab===3?<HouseDesk key={k} kind={k} note={note}/>:tab===0?<><div className="imprint-two">
 <label>品牌名 · 创立后固定<input aria-label="品牌名" maxLength={20} disabled={!!l} value={name} onChange={e=>setName(e.target.value)}/></label>
 <label>本期招牌 · 自由命名<input aria-label="招牌名称" maxLength={20} value={mark} onChange={e=>setMark(e.target.value)}/></label></div>
 <button className="folio-link" onClick={()=>{view(3);note('')}}>给后续产品选择长期特色 →</button>
 <div className="imprint-inks">{colors.map((v,i)=><button key={v} aria-pressed={i===ink} onClick={()=>paint(i)}><i style={{background:v}}/>{names[i]}</button>)}</div>
 <label>本次推出<select aria-label="品牌产品" value={key} onChange={e=>select(e.target.value)}><option value="">仅保存后续产品方案</option>{opts.map(t=><option value={t.key} key={t.key}>{t.title}</option>)}</select></label>
 <div className="imprint-two">{identity[k].map(([title,detail],i)=><button key={title} aria-pressed={mode===i} onClick={()=>{if(mark===identity[k][mode][0])setMark(title);setMode(i as 0|1)}}>{title}<small>{detail}</small></button>)}</div>
 <div className="imprint-two">{[false,true].map(b=><button key={String(b)} onClick={()=>risk(b)} aria-pressed={bold===b}>{b?'旗舰款 · 达标加 2 星':'常规款 · 达标加 1 星'}<small>{proofNames[k]} ≥ {threshold(k,b,l?.stars??0)}　未达标减 1 星</small></button>)}</div>
 <div className="imprint-estimate"><b>{fit===undefined?'定位效果':fit===!!mode?'当前匹配':'当前不匹配'}　{effect} +{(bold?15:8)+(l?.stars??0)*2+bonus*2}%（匹配）／ −{bold?14:6}%（不匹配）</b>
 <small>继承 {l?.stars??0} 星，联名额外 +{bonus*2}%。{k==='engine'?'同设备的后续版本沿用本期定位，受客户资金限制。':k==='hardware'?'售价变化会改变匹配度，销量受库存限制。':'多项品牌叠加后，触达增幅最高 35%，降幅最多 22%。'}</small></div>
 <label className="imprint-auto"><input type="checkbox" checked={auto} onChange={e=>keep(e.target.checked)}/> 后续新品自动沿用方案，已推出产品保持原样</label>
 <button className="imprint-go" disabled={!valid} onClick={()=>{
  if(designLine(g.world,c,d,k,name,mark,mode,bold,auto,key,ink)){
   s.refresh();select('');view(1);note(choice?'已推出，90 天后结算口碑。':auto?'方案已保存，新品推出时自动使用。':'已保存方案，等待你手动选择产品。')
  }else note('请重新确认产品是否可用。')
 }}>{choice?'推出品牌产品':'保存品牌方案'}</button>
 {duplicates&&<b> 其他业务已使用此名称。</b>}</>:tab===1?<><h2>{l?.name??sectorName[k]} · 产品履历</h2>
 <p>每期考核 90 天，只计推出后的实绩。星级越高，下期目标越高。口碑为 0 至 5 星，每星为下期匹配产品增加 2% 效果。{l?.auto?'新品自动沿用。':'新品需手动加入。'}</p>
 <button onClick={()=>{view(0);note('')}}>设计下一期 →</button>
 {!l?.items.length&&<p>还没有产品记录。可先定品牌，再推出首款产品。</p>}
 {l?.items.map((x,i)=>{
 const goal=threshold(k,x.bold,x.score)
 return <article key={x.key+x.start}><b style={{color:colors[x.ink??0]}}>{l.items.length-i}　{ x.title } · {x.mark}</b>
 <strong>{x.won===undefined?'考核至 '+stamp(x.start+90):x.won?'达标 · +'+(x.bold?2:1)+' 星':'未达标 · −1 星'}</strong>
 <small>{stamp(x.start)}　{identity[k][x.mode][0]} · {x.bold?'旗舰':'常规'} · 继承 {x.score} 星　{x.partner?'联名 '+lineOf(c,x.partner)?.name+' · +'+x.bonus*2+'%':''}</small>
 <progress max={goal} value={Math.min(goal,x.progress)}/> {proofNames[k]} {x.progress.toLocaleString()} / {goal}</article>
 })}</>:<><h2>集团联名</h2>
 <p>同时只保留一组联名，至少合作 90 天。双方后续新品继承对方最多 2 星的加成。如果考核失败，合作方也损失 1 星。原有产品不受切换影响。</p>
 <div className="imprint-estimate">{pair?lineOf(c,pair.a)?.name+' × '+lineOf(c,pair.b)?.name+'　可更换日 '+stamp(pair.day+90):'暂无联名，先创立两个品牌。'}</div>
 {l&&partner?<><label>{l.name} × <select aria-label="联名对象" value={partner} onChange={e=>link(e.target.value as Business)}>{all.filter(b=>b!==k&&lineOf(c,b)).map(b=><option key={b} value={b}>{lineOf(c,b)!.name} · {lineOf(c,b)!.stars} 星</option>)}</select></label>
 <p>{l.name} 的新品可获额外 {2*Math.min(2,lineOf(c,partner)?.stars??0)}%，对方新品可获额外 {2*Math.min(2,l.stars)}%。仅匹配时生效。</p>
 <button className="imprint-go" disabled={locked||!!pair&&pair.day+90>d} onClick={()=>pairAction(partner)}>{pair?'更换联名':'确认联名'}</button></>:<p>从左侧选择业务，再到「设计新品」保存品牌。</p>}
 {pair&&<button disabled={locked||pair.day+90>d} onClick={()=>pairAction()}>结束联名</button>}</>}
 </section></div><footer role="status">{msg||(tab===3?'企业特色长期保留，和品牌活动分别计算。点击左侧业务切换。':'每条业务一个品牌。设计不另收费，口碑取决于市场表现。同一产品考核结束后可再推出新一期。')}</footer>
 </dialog>,document.body)}</>
}
