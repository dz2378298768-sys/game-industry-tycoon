import {useState} from 'react'
import {useGameStore,formatMoney,formatDay,t} from '@ui/state/game-store'
import {gameplayName,advancedFor,advancedThemes,hasTheme,discoveries,discovery,studyQuote} from '@content/company-research'
import {themeOf} from '@content/theme-market'
import type {Product} from '@domain/entities/product'

export function StudioLab({release,go}:{release?:Product;go:(r:string,id?:string)=>void}){
  const store=useGameStore()
  const {company:c,dayIndex,game,products,employees}=store
  const [message,setMessage]=useState('')
  if(!game||!c?.openingScenario||store.locale!=='zh-CN')return null
  const owned=c.technologies??[]
  const job=c.research
  const advanced=advancedFor(release?.themeId)
  const unlocked=advancedThemes.filter(x=>hasTheme(x.id,c.id,products))
  const rivals=game.world.companies.filter(x=>!x.isPlayer && x.status==='active' && (x.technologies?.length || x.research))
  const choices=discoveries.map(x=>studyQuote(c,x.id,products,employees)!).filter(x=>!owned.includes(x.id))
  const available=choices.filter(x=>x.eligible)
  const availableCash=store.financial?.availableCashCents??0
  const active=store.projects.some(x=>!['LAUNCHED','CANCELLED'].includes(x.phase))
  const show=(q:typeof choices[number])=><div className="lab-row" key={q.id}>
    <div><b>{c.stackVersion===2?gameplayName(q.id):q.tech}　·　{q.feature}</b>
      <small>{q.prior?'来自《'+q.prior.name+'》的开发经验。':''}{q.expert?q.expert.name+' 参与，缩短 4 天。':''}{q.saved>0 && '技术积累再省 '+q.saved+' 天。'}研究后可用在{q.name}或其他类型里。</small>
    </div>
    <button disabled={availableCash<q.cost||c.status!=='active'} className="btn btn-secondary" onClick={()=>{
      const result=game.startResearch(q.id)
      setMessage(result.success?'':result.message??'未能开始研究')
      store.refresh()
    }}>{availableCash<q.cost?'资金不足':'研究'} · {formatMoney(q.cost)} / {q.days} 天</button>
  </div>
  const source=release && available.find(x=>x.id===release.genreId)
  const first=release && !products.some(x=>x.id!==release.id && x.themeId===release.themeId && x.launchDay<=release.launchDay)
  return <section className="lab">
    <h3>{release?'这款作品留下了什么？':c.stackVersion===2?'玩法研究':'工作室研发'}</h3>
    {advanced && <p>{first?'解锁新题材':'已掌握题材'}　<b>{advanced.name}</b>　下一款可以尝试{advanced.hook}。</p>}
    {release?.techId && <p>这次用到了 {discovery(release.techId)?.tech}，加入了「{discovery(release.techId)?.feature}」。</p>}
    {!release && <p>已掌握 {owned.length} 项{c.stackVersion===2?'玩法知识':'技术'}　·　解锁 {unlocked.length} 种进阶题材</p>}
    {!release && unlocked.length>0 && <small>{unlocked.map(x=>x.name).join('、')}</small>}
    {!!owned.length && <p><b>{c.stackVersion===2?'玩法知识':'可复用技术'}</b>　{owned.map(id=>c.stackVersion===2?gameplayName(id):discovery(id)?.tech).join('、')}。立项时选择一项，搭配不同类型可做混合玩法。</p>}
    {job?<div className="lab-row">
      <div><b>正在研究「{discovery(job.id)?.tech}」</b>
      <small>{job.staffName?'由 '+job.staffName+' 负责，占用其工时。':job.ownerNote??'创始人兼任研究。'}
        {'预计 '+formatDay(job.finish)+' 完成，进度 '+Math.min(100,Math.round((dayIndex-job.started)/Math.max(1,job.finish-job.started)*100))+'%。若该成员被派进项目，研究进度会停下。'}</small></div>
      <button className="btn" disabled={job.finish<=dayIndex} onClick={()=>{store.setSpeed('paused');store.advanceDays(job.finish-dayIndex)}}>快进 {Math.max(0,job.finish-dayIndex)} 天</button>
    </div>:<>
      {available.length>0 && <small>研究投入一次付清，并占用一名专业人员的工期。成果可以反复使用，也可以暂时跳过。</small>}
      {source && show(source)}
      {!release && available.map(show)}
      {release && !source && !owned.includes(release.genreId) && <p>更多研究方向可在工作室查看。</p>}
      {!release && choices.some(q=>!q.eligible) && <details><summary>如何获得其他研究机会？</summary>
        {choices.filter(x=>!x.eligible).map(x=><p key={x.id}><b>{c.stackVersion===2?gameplayName(x.id):x.tech}</b>　发售一款{x.name}游戏，或招聘 3 级及以上{t('employee.role.'+x.role)}。</p>)}
      </details>}
    </>}
    {message && <p role="alert">{message}</p>}
    {release && !active && advanced && dayIndex-release.launchDay>=7 && <button className="folio-link" onClick={()=>go('newProject',[release.genreId,release.supportedPlatformIds[0],release.audienceSegmentIds[0],0,advanced.id].join('|'))}>用「{advanced.name}」构思新作 →</button>}
    {!release && <details><summary>进阶题材从哪里来？</summary>
      {advancedThemes.map(x=><p key={x.id}>{themeOf(x.base)?.name}作品 → {x.name}　{unlocked.includes(x)?'已解锁':'发售后解锁'}</p>)}
    </details>}
    {!release && rivals.length>0 && <details><summary>同行研发动态 · {rivals.length} 家</summary>
      {rivals.map(x=><p key={x.id}>{x.name}　{(x.technologies??[]).map(id=>discovery(id)?.tech).join('、')}{x.research?'　正在研究 '+discovery(x.research.id)?.tech:''}</p>)}
    </details>}
  </section>
}
