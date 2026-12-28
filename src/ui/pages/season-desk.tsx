import React from 'react'
import {createPortal} from 'react-dom'
import {useGameStore,formatDay,formatMoney} from '@ui/state/game-store'
import {activeDays,ambitions,annual,challenge,effects,honors,lastDay,measure,score,themes,valid} from '@content/legacy'
import {sectorName} from '@content/industry-network'
import {dayIndexToGregorian,gregorianToDayIndex} from '@domain/value-objects/day-index'
import './season.css'

const stamp=(d:number)=>formatDay(d).split(' ')[0]
const invitations={
 game:['编辑希望把你的作品做成专题。寄出攻略，或买下更多版面。','社团想用一场持续两个月的玩家赛，看看作品能否留住人气。','杂志临时空出封底。如果赶上这一期，发布初期会有更多玩家看到你的作品。'],
 engine:['采购团队希望看到一段能在目标设备上运行的演示。','工具专栏想用真实订单验证你的技术能否走出实验室。','技术交流会临时开放主舞台。尽快报价，现场的热度不会持续太久。'],
 hardware:['经销商愿意把主机摆上体验台。先看看在售阵容和库存够不够。','社区愿意组织公开体验，能否把围观的人变成真正的买家？','商店刚腾出临街橱窗。前两周人流集中，断货会错失机会。'],
 platform:['社群准备为在售作品编一份导览。先检查游戏库与服务容量。','俱乐部想举办推荐周，用真实订单检验玩家的选择。','老用户约好集中回访，近期到期的游戏可能撑不到活动结束。'],
 publishing:['店主提议为签约作品联合展销。看看剩余合同期是否值得投入。','玩家社团想在活动后公开成交成绩，借此判断你的选品眼光。','零售渠道腾出了一批展位。合同快到期时，开场两周尤其重要。']
}
const pages=['行业来信','年度荣誉','生涯目标']
export function SeasonDesk(){
 const s=useGameStore()
 const {company:c,game,dayIndex:day}=s
 const modal=React.useRef<HTMLDialogElement>(null)
 const [tab,show]=React.useState(-1)
 const [selection,select]=React.useState(-1)
 const [warning,warn]=React.useState('')
 const [confirm,ask]=React.useState(false)
 React.useEffect(()=>{if(tab>=0&&!modal.current?.open)modal.current?.showModal()},[tab])
 if(!c?.organization||!game)return null
 const log=c.legacy,letters=log?.letters??[],reviews=log?.reviews??[],records=log?.records??[]
 const unseen=log?.seen??-1
 const offered=letters.map((x,i)=>({x,i})).reverse()
 const pending=offered.filter(({x})=>!x.reply&&day<=lastDay(x)&&valid(game.world,c,x))
 const news=(log?.reports??[]).some(r=>r.day>unseen)
 const fresh=letters.some(x=>x.answered!==undefined&&x.result!==undefined&&x.answered+activeDays>unseen)
 const year=dayIndexToGregorian(day).year
 const awards=reviews.length>0&&unseen<gregorianToDayIndex(reviews.at(-1)!.year,12,31)
 const milestone=records.some(r=>r.day>unseen)
 const track=c.organization.businesses.find(b=>log?.pin===b||log?.pin===b+'_award')
 const tracking=track?(log?.pin?.endsWith('_award')?honors[track][0]+' '+reviews.filter(r=>r.kind===track&&r.won).length+'届':ambitions[track][0]+' '+records.filter(r=>r.kind===track).length+'/3'):'荣誉与目标'
 const tag=pending.length?'来信 '+pending.length:news?'行业快讯':awards?'年度揭晓':fresh?'活动回报':milestone?'目标达成':tracking
 const locked=c.status!=='active'||c.archivedDay!==undefined
 const reset=(i:number)=>{select(i);warn('');ask(false)}
 const launch=<button className={'season-open'+(pending.length||fresh||awards||milestone||news?' hot':'')} aria-label="行业专刊" title="行业来信、年度荣誉与生涯目标" onClick={()=>{
   s.setSpeed('paused')
   show(pending.length?0:news||awards?1:fresh?0:milestone||track?2:0)
   reset(pending[0]?.i??offered.find(({x})=>x.result!==undefined)?.i??letters.length-1)
 }}>✦ {tag}</button>
 if(tab<0)return launch
 const x=letters[selection],k=x?.kind
 const kinds=c.organization.businesses
 const completed=reviews.filter(r=>r.won)
 const remaining=x&&k&&x.answered!==undefined?Math.max(0,x.answered+activeDays-day):0
 const answer=(choice:'local'|'tour'|'pass')=>{
   warn(game.answerLetter(selection,choice));ask(false);s.refresh()
 }
 const pin=log?.pin??c.organization.founder
 return <>{launch}{createPortal(<dialog className="season" aria-label="行业专刊" ref={modal} onClose={()=>{show(-1);game.readLegacy();s.refresh()}}>
  <header><div><small>{year} 年卷　/　{c.name}</small><h2>行业专刊</h2></div>
  <nav>{pages.map((page,i)=><button key={page} onClick={()=>{show(i);ask(false);warn('')}} aria-pressed={tab===i}>{page}{i===0&&pending.length?' · '+pending.length:''}</button>)}</nav>
  <button onClick={()=>modal.current?.close()}>回到游戏</button></header>
  {tab===0?<section className="postbox"><aside><small>按收到时间排列 · {letters.length} 封</small>
    {offered.map(({x:l,i})=><button key={i} aria-pressed={i===selection} onClick={()=>reset(i)}>
      <small>{stamp(l.day)}　{l.reply==='pass'?'已婉拒':l.result!==undefined?'已结算':l.reply?'进行中':day>lastDay(l)||!valid(game.world,c,l)?'已结束':'待答复'}</small>
      {themes[l.kind][l.variant]}<small>{l.title}</small></button>)}
    {!letters.length&&<p>经营有了进展，行业才会注意到你。</p>}</aside>
    <article>{x&&k?<><small>{sectorName[k]}　/　{x.title}　·　{stamp(x.day)}</small>
      <h2>{themes[k][x.variant]}</h2>
      <p>{x.hook}{invitations[k][x.variant]}</p>
      <p>{x.variant===1?'对方发来一项挑战。60 天内'+effects[k][1]+'达到 '+challenge[k]+'，公司信任提升 1 点，最高 100。':x.variant===2?'付费参与的效果集中在前 14 天，后续热度回落。':'可以免费参与，也可以自费扩大规模。'}</p>
      {!x.reply&&day<=lastDay(x)&&valid(game.world,c,x)?<>
       <div className="season-choices"><button disabled={locked} onClick={()=>answer('local')}><b>免费参与</b>60 天 · {effects[k][0]} +10%</button>
       <button disabled={locked} onClick={()=>ask(true)}><b>扩大活动 · {formatMoney(effects[k][2]*100)}</b>{effects[k][0]}{x.variant===2?'前 14 天 +70%，后 46 天 +17%':' 60 天 +32%'}</button></div>
       {confirm?<div className="season-confirm">可用 {formatMoney(game.getFinancialOverview()?.availableCashCents??0)}　<button onClick={()=>answer('tour')}>确认投入 {formatMoney(effects[k][2]*100)}</button> <button onClick={()=>ask(false)}>取消</button></div>:<><button disabled={locked} onClick={()=>answer('pass')}>婉拒邀请</button>　{stamp(lastDay(x))} 当天仍可回复，放弃不扣钱。</>}
       <p><small>次日开始。曝光和估值不等于实际收入。活动不延长合同或产品寿命。</small></p></>:x.reply==='pass'?<p>你婉拒了邀请，未发生费用。</p>:!x.reply?<p>邀请已结束，未发生费用。</p>:<>
       <div className="season-award"><small>{x.reply==='local'?'免费参与':'活动支出 '+formatMoney(effects[k][2]*100)} · {remaining?'还剩 '+remaining+' 天':'活动已结束'}</small>
       <h2>{effects[k][1]}　{(x.result??Math.max(0,measure(game.world,c,x)-(x.base??0))).toLocaleString()}</h2>
       {x.variant===1&&x.result!==undefined&&(x.result>=challenge[k]?'挑战达成 · 赢得行业信任':'未达成挑战，信任不变')}</div>
       <p>这里统计活动期间的实际变化。同一时期的其他经营选择也会影响结果。</p></>}
       {warning&&<p role="alert">{warning}</p>}</>:<><small>第一封信</small><h2>让产品走进市场</h2><p>每周查看新机会。自制游戏需要付费玩家，引擎需要签下首份授权，原创主机、平台或发行项目需要完成成交。</p><p>不想错过年度评选？先看看今年有哪些参评条件。</p><button onClick={()=>show(1)}>查看评选</button></>}</article>
  </section>:tab===1?<section className="season-scroll">
    <div className="season-award"><div aria-hidden="true" className="season-medal">{completed.length?'★':'☆'}</div><small>公司荣誉室　/　累计 {completed.length} 次获奖</small>
    <h2>{completed.length?completed.at(-1)!.year+' · '+honors[completed.at(-1)!.kind][0]:'第一座奖杯，等你来拿'}</h2>
    每年 12 月 31 日结算。按本局记录评选，允许空缺。品类先驱与历史贡献另见行业年鉴。</div>
    {!!log?.reports?.length&&<details open><summary>行业快讯 · {log.reports.length} 条</summary>{[...log.reports].reverse().slice(0,3).map(r=><p key={r.kind+r.day}>{stamp(r.day)}　{r.text}</p>)}<small>完整报道见行业年鉴。</small></details>}
    <h3>{year} 年评选进度</h3>
    {kinds.map(b=>{const status=reviews.find(a=>a.year===year&&a.kind===b)??annual(game.world,c,b,year)
      return <div key={b} className="season-line"><b>{honors[b][0]}</b><div>{honors[b][1]}<br/><strong>{status.detail}</strong></div></div>})}
    <h3>历届评语</h3>{!reviews.length&&<p>首次年末结算后，获奖和未达标的记录都会保留。</p>}
    {[...reviews].reverse().map(a=><div key={a.kind+a.year} className="season-line"><b>{a.year} · {a.won?'★ 获奖':'未获奖'}</b><div>{honors[a.kind][0]}　{a.detail}</div></div>)}
  </section>:<section className="season-scroll"><h2>选择你的代表成就</h2><p>可以随时换目标，其他方向仍累计。每周记录业务里程碑，获奖按不同年份累计。达成后可以继续经营。</p>
    {kinds.flatMap(b=>[false,true].map(isAward=>{
      const id=b+(isAward?'_award':'')
      const marks=isAward?[1,3,6]:ambitions[b][2]
      const earned=completed.filter(a=>a.kind===b)
      const count=isAward?earned.length:score(game.world,c,b)
      const passed=records.filter(r=>r.kind===b)
      const best=Math.max(count,isAward?0:Math.max(0,...passed.map(r=>marks[r.step]??0)))
      const next=marks.find(t=>t>best)
      return <div className="season-goal" key={id}><button disabled={locked||pin===id} onClick={()=>{game.pinLegacy(b,isAward);s.refresh()}}>{pin===id?'正在追踪':'设为目标'}</button>
      <h3>{isAward?honors[b][0]+' · 常胜者':ambitions[b][0]}　{next?best+' / '+next:'三阶达成'}</h3>
      {isAward?'累计获奖年份':ambitions[b][1]}<progress max={next??marks[2]} value={best}/>
      {marks.map((mark,i)=><span key={mark}>{best>=mark?'★ ':'◇ '}{mark}　{isAward&&earned[mark-1]?earned[mark-1]!.year+' 年':!isAward&&passed.find(a=>a.step===i)?stamp(passed.find(a=>a.step===i)!.day):''}　</span>)}</div>
    }))}</section>}
 </dialog>,document.body)}</>
}
