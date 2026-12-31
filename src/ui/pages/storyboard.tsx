import {board,names} from '@content/storyboard'
import type {Product} from '@domain/entities/product'
import {wordOfMouth} from '@content/product-critics'
import {openingUnits,weekEnd} from '@content/industry-history'
import {tradeUnit} from '@content/audience-economy'
import {useGameStore,formatDay,formatMoney} from '@ui/state/game-store'
import {proceeds} from '@content/following'
import {useState} from 'react'
import './storyboard.css'

const sprites:Record<string,string[]>={
 action:['00100100','01111110','11011011','11111111','01111110','10111101','01000010'],
 racing:['00011000','01111110','11011011','01111110','01111110','11111111','11000011'],
 shooter:['00011000','00011000','00111100','10111101','11111111','11011011','10000001'],
 sports:['00111100','01001010','11000111','10111001','10111001','01000110','00111100'],
 adventure:['00111000','01111100','01010100','00111000','11111110','00101000','01101100'],
 strategy:['10101010','11111110','01111100','01101100','01101100','11111110','11111110'],
 puzzle:['01100000','11110110','01111111','00110110','11111100','11110000','01100000'],
 simulation:['00100100','01111110','11011011','11000011','11011011','01111110','00100100']
}
export function Panels({genre,theme,options}:{genre:string;theme:string;options:string[]}){
 const b=board(genre,theme,options)
 const icon=sprites[genre]??sprites.action!
 const ink=['#56c9bd','#ffcc62','#f69869']
 const y=b.core?12:27
 return <div className="paper-strip" aria-label="玩法三格预览">
 {[b.danger,names(genre,options)[0],b.risky?'冒险兑现':'稳住局面'].map((title,i)=><div key={i}>
 <svg viewBox="0 0 112 58" shapeRendering="crispEdges" aria-hidden="true">
 <rect width="112" height="58" fill="#102941"/>
 {Array.from({length:17},(_,j)=><rect key={j} x={j*31%110} y={j*19%43} width="1" height="1" fill="#5287a2"/>)}
 <path fill="#29536c" d="M0 52h112v3H0zM0 48h10v4H0zM92 45h20v7H92z"/>
 <g transform={'translate('+[12,b.core?45:21,b.core?78:26][i]+' '+(i===1?y:26)+')'}>
 {icon.map((line,r)=>[...line].map((v,c)=>v==='1'&&<rect key={r*8+c} x={c*3} y={r*3} width="3" height="3" fill={ink[i]}/>))}</g>
 {!i?<path d="M92 22H52m9-7-9 7 9 7" stroke="#ef7758" strokeWidth="3" fill="none"/>:i===1?<path d={b.core?'M8 40h16L40 17m30 0 19 23h16':'M97 40H50L91 7'} stroke="#f7c966" strokeDasharray="5 3" strokeWidth="3" fill="none"/>:
 <path transform={b.core?'translate(-52 0)':''} d={b.risky?'M80 7 85 18 97 20 88 28 91 40 80 33 69 40 72 28 63 20 75 18Z':'M75 10h10v10h10v10H85v10H75V30H65V20h10Z'} fill="#ffcf69"/>}
 </svg><span>{title}</span></div>)}</div>
}
export function Observation({p,prior}:{p:Product;prior:Product|undefined}){
 const {dayIndex:d,company:c}=useGameStore()
 const saved=c?.notebook?.entries[p.sourceProjectId]
 const age=d-p.launchDay
 const unit=tradeUnit(p.supportedPlatformIds[0]??'')
 const comparable=prior&&prior.launchMarketId===p.launchMarketId&&prior.technicalPlan?.deviceId===p.technicalPlan?.deviceId&&unit===tradeUnit(prior.supportedPlatformIds[0]??'')
 const days=age>=30?30:d>=weekEnd(p)?7:1
 const same=prior&&prior.technicalPlan?.deviceId===p.technicalPlan?.deviceId&&prior.launchMarketId===p.launchMarketId
 const a=prior&&wordOfMouth(prior),b=wordOfMouth(p)
 return <div className="observe308">
 {saved&&p.sceneVersion!==2&&<><b>开工时 · {saved.question}</b><small>{saved.evidence}　/　{formatDay(saved.day)}</small></>}
 {saved&&p.sceneVersion===2&&<small>开工参照 · {p.decisionLog?.length&&c?saved.evidence.split(' · '+c.name+' · ')[0]:saved.evidence}</small>}
 {p.sceneVersion===1&&!p.salesByPeriod.some(r=>r.grossUnits>0)&&<p>还没有成交，不能判断「{board(p.genreId,p.themeId!,p.designOptionIds??[]).rule}」是否受欢迎。</p>}
 {prior&&p.sceneVersion!==2&&<><b>系列对照 · 《{prior.name}》 → 《{p.name}》</b>
 <p>{comparable?'前 '+days+' 天 '+openingUnits(prior,days).toLocaleString()+' → '+openingUnits(p,days).toLocaleString()+' '+unit:'市场、设备或计价不同，不比较成交量'}{a!=null&&b!=null?'　各作当前口碑 '+a+' → '+b:''}</p>
 <p>{!same?'地区或设备不同，客群可能变化。':p.reception?.repeat?'近两代设计相似，可能降低购买意愿。':'同期价格与竞争也会改变成交。'}</p></>}
 {prior&&p.sceneVersion===2&&<p>对照《{prior.name}》 · {p.reception?.repeat?'系列玩法相似，可能影响购买。':'市场时机与竞争也会影响成交。'}</p>}
 {age>=30&&<p>首月作品实收 {formatMoney(proceeds([p],p.companyId,p.launchDay+30).studio)} · 已扣分成及实际退款</p>}
 {age<7?<small>首周还没结束。现在开工，后续发现会送到项目里。</small>:openingUnits(p)>0&&<p>{openingUnits(p)>openingUnits(p,1)?'首日之后又成交 '+(openingUnits(p)-openingUnits(p,1)).toLocaleString()+' '+unit+'。重复成交不等于独立人数。':'首周成交集中在第一天。'}</p>}
 </div>
}
export function Keepsake({p,active,go}:{p:Product;active:boolean;go:(r:string,id?:string)=>void}){
 const s=useGameStore(),c=s.company
 const [message,tell]=useState('')
 if(!c||!p.designOptionIds?.length||!s.game)return null
 const core=p.designOptionIds[0]!,label=names(p.genreId,p.designOptionIds)[0]
 const marked=c.notebook?.mark?.source===p.id
 const save=()=>{
   const book=c.notebook??(c.notebook={entries:{}})
   if(marked)delete book.mark
   else book.mark={source:p.id,genre:p.genreId,core,title:p.name}
   c.learnedFromReview=true;c.version++
   tell(marked?'已取消保留。':'新作选择同类型时可带入「'+label+'」。')
   s.refresh()
 }
 return <div className="keep308">
 {!active&&<button className="btn" onClick={()=>go('sequel',p.id)}>构思下一款 →</button>}
 <button className="btn btn-secondary" onClick={save} aria-pressed={marked}>{marked?'取消招牌':'记为招牌'} · {label}</button>
 {!active&&<button className="btn btn-secondary" onClick={()=>go('newProject')}>另做新作</button>}
 <small role="status">{message||'招牌只保留设计偏好，无额外加成。'}</small></div>
}
