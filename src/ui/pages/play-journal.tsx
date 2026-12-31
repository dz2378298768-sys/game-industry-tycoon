import React from 'react'
import {createPortal} from 'react-dom'
import {type Business} from '@content/organization'
import {sectorName} from '@content/industry-network'
import {emptyEntry,feelings,highlights,interests,journalText,prompt,ratings,type Entry} from '@content/play-journal'
import {useGameStore,formatDay} from '@ui/state/game-store'
import './play-journal.css'

function load(key:string){
 try{
  const e=JSON.parse(localStorage.getItem(key)??'null')
  if(Array.isArray(e?.scores)&&e.scores.length===5&&e.scores.every(Number.isInteger)&&typeof e.reason==='string'&&typeof e.choice==='string')return e as Entry
 }catch{ /* Writing and downloading are still available without local storage. */ }
 return emptyEntry()
}
export function PlayJournal({focus}:{focus:Business}){
 const s=useGameStore()
 const [open,setOpen]=React.useState(false)
 return <><button type="button" className="journal-open" onClick={()=>{s.setSpeed('paused');setOpen(true)}}>试玩手记</button>
 {open&&s.company&&createPortal(<JournalSheet key={s.company.id+focus} focus={focus} close={()=>setOpen(false)}/>,document.body)}</>
}
function JournalSheet({focus,close}:{focus:Business;close:()=>void}){
 const {company,dayIndex,products}=useGameStore()
 const c=company!
 const [group,toggle]=React.useState(false)
 const topic=group?'group':focus
 const title=group?'集团经营':sectorName[focus]
 const prefix='git-journal-319-'+c.id+'-'
 const works=products.filter(p=>p.companyId===c.id&&p.launchDay>=c.foundingDay&&p.launchDay<=dayIndex)
 const code=(isGroup:boolean)=>prefix+(isGroup?'group':focus+(focus==='game'?'-'+works.length:''))
 const key=code(group)
 const ref=React.useRef<HTMLDialogElement>(null)
 const [entry,set]=React.useState(()=>load(key))
 const [message,notice]=React.useState('')
 React.useEffect(()=>{ref.current?.showModal()},[])
 const rules=c.office?.rules.filter(r=>r.enabled)??[]
 const facts=group?['经营 '+c.organization!.businesses.length+' 项业务 · 托管 '+rules.length+' 项 · 受阻 '+rules.filter(r=>r.blocked).length+' 项',c.organization!.businesses.map(b=>sectorName[b]).join(' / ')]:highlights(c,works,focus,dayIndex)
 const question=group?'你还想继续经营这个集团吗？':prompt(focus,works.length)
 const history=React.useMemo(()=>{
  try{
   const old:string[]=[]
   for(const id of Object.keys(localStorage).filter(k=>k.startsWith(prefix)&&k!==key)){
    const text=JSON.parse(localStorage.getItem(id)??'null')?.snapshot
    if(typeof text==='string')old.push(text)
   }
   return old
  }catch{return []}
 },[key,prefix])
 const date=formatDay(dayIndex).split(' ')[0]!
 function update(change:Partial<Entry>){
  const next={...entry,...change}
  set(next)
  try{localStorage.setItem(key,JSON.stringify({...next,snapshot:journalText(topic,date,facts,question,next)}));notice('已保存在此浏览器')}
  catch{notice('浏览器无法保存，请下载手记后再关闭。')}
 }
 function download(){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob(['\ufeff'+[journalText(topic,date,facts,question,entry),...history].join('\n\n')],{type:'text/plain;charset=utf-8'}))
  a.download='试玩手记-'+title+'-'+date+'.txt'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1000)
 }
 return <dialog ref={ref} className="journal319" aria-label="试玩手记" onClose={close}>
  <header><b>试玩手记　/　{title}</b>{c.organization?.stage===4&&<button onClick={()=>{toggle(!group);set(load(code(!group)));notice('')}}>{group?'返回'+sectorName[focus]:'记录集团体验'}</button>}<span>{date}</span><button onClick={()=>ref.current?.close()}>返回游戏</button></header>
  <main>
   <small>下载包含本公司其他业务和历次作品的手记。仅留在本机，不上传。打开手记会暂停游戏。</small>
   {!!facts.length&&<div className="j-facts">{facts.map((f,i)=><div key={i}>{f}</div>)}</div>}
   <div className="j-vote"><b>{question}</b>{interests.map(x=><button key={x} aria-pressed={entry.choice===x} onClick={()=>update({choice:x===entry.choice?'':x})}>{x}</button>)}</div>
   {feelings.map((label,i)=><div className="j-vote" role="group" aria-label={label} key={label}><span>{label}</span>{ratings.map((x,j)=><button key={x} aria-pressed={entry.scores[i]===j} onClick={()=>update({scores:entry.scores.map((n,m)=>i===m?n===j?-1:j:n)})}>{x}</button>)}</div>)}
   <textarea aria-label="试玩感受" placeholder="哪个瞬间让你想继续，或决定停下来？" value={entry.reason} onChange={e=>update({reason:e.target.value})}/>
   {!!history.length&&<details><summary>其他手记 · {history.length} 份</summary>{history.map((x,i)=><p style={{whiteSpace:'pre-wrap'}} key={i}>{x}</p>)}</details>}
   <footer><small role="status">{message||'全部选填，再点一次可取消。'}</small><button onClick={download}>下载手记</button></footer>
  </main>
 </dialog>
}
