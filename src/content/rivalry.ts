import {z} from 'zod'
import type {Company} from '@domain/entities/company'
import type {Product} from '@domain/entities/product'
import type {WorldState} from '@simulation/services/world-state'
import {businessSchema,type Business} from './organization'
import {linked,sales} from './circuit'
import {RELEASE_DESIGNS} from './release-design'

const n=z.number().int().nonnegative()
const plan=z.object({id:z.string(),name:z.string(),since:n,trust:n,heat:n,allies:n,races:n,wins:n,losses:n,
 genre:z.string(),strategy:z.enum(['defend','attack','pact','trend']),until:n,starts:n,changes:n,last:z.string(),lastDay:n})
const mandate=z.object({peer:z.string(),name:z.string(),kind:businessSchema,from:n,end:n,
 side:z.enum(['share','push']),left:n,right:n,common:n,verdict:z.string().optional()})
export const rivalrySchema=z.object({firms:z.array(plan),log:z.array(mandate).max(20)})
export type Rivalry=z.infer<typeof rivalrySchema>
type Rival=z.infer<typeof plan>
type Move=z.infer<typeof mandate>
export const styles={defend:'深耕招牌',attack:'跟进我方',pact:'联合拓客',trend:'追逐热门'}
export const status=(a:Rival)=>a.heat>=3?'宿敌':a.trust>=3?'长期伙伴':a.heat?'戒备':a.trust?'友好':'观望'
const rival=(c:Company|undefined,id:string)=>c?.rivalry?.firms.find(a=>a.id===id)
function remember(a:Rival,ok:boolean,d:number,event:string){
 if(ok){a.trust=Math.min(5,a.trust+1);a.heat=Math.max(0,a.heat-1)}
 else{a.heat=Math.min(5,a.heat+1);a.trust=Math.max(0,a.trust-1)}
 a.last=event;a.lastDay=d;a.until=Math.min(a.until,d)
}
function recall(a:Rival,x:NonNullable<Company['circuit']>[number]){
 if(!x.result||x.result==='void'||x.result==='miss')return
 if(x.result==='joint'){a.allies++;remember(a,true,x.end,'联合推广成交')}
 else{a.races++;if(x.result==='win')a.wins++;if(x.result==='loss')a.losses++
 remember(a,false,x.end,x.result==='win'?'我方对决胜出':x.result==='loss'?'对方赢得对决':'对决平局')}
}
function review(w:WorldState,c:Company,a:Rival,d:number){
 const titles=w.products.filter(p=>p.status==='active'&&Object.hasOwn(RELEASE_DESIGNS,p.genreId))
 const best=(mine:boolean)=>titles.filter(p=>mine?c.organization?.businesses.some(k=>linked(c,p,k,d)):p.companyId===a.id)
 .map(p=>({id:p.genreId,value:sales(p,d)})).sort((x,y)=>y.value-x.value)[0]?.id
 const common=titles.find(p=>p.companyId===a.id&&c.organization?.businesses.some(k=>linked(c,p,k,d)))?.genreId
 const hot=c.legacy?.chronicle?.issues[0]?.genres[0]?.id
 const target=best(true),own=best(false)
 const chase=[...a.id].reduce((s,x)=>s+x.charCodeAt(0),0)%2===0
 const old=a.strategy,prior=a.genre
 a.strategy=a.heat&&target?'attack':a.trust?'pact':chase&&hot?'trend':'defend'
 a.genre=(a.strategy==='attack'?target:a.strategy==='trend'?hot:a.strategy==='pact'?common??own:own)??own??hot??''
 if(prior&&(old!==a.strategy||prior!==a.genre))a.changes++
 a.until=d+360
}
export function assess(w:WorldState,c:Company,d:number){
 const book=c.rivalry??(c.rivalry={firms:[],log:[]})
 for(const company of w.companies){
  if(company.isPlayer||company.status!=='active')continue
  let a=rival(c,company.id)
  if(!a){
   a={id:company.id,name:company.name,since:d,trust:0,heat:0,allies:0,races:0,wins:0,losses:0,genre:'',strategy:'defend',until:0,starts:0,changes:0,last:'初次接触',lastDay:d}
   book.firms.push(a)
   for(const x of [...c.circuit??[]].reverse())if(x.peer===a.id)recall(a,x)
  }
  if(d>=a.until)review(w,c,a,d)
 }
 return book
}
export function strategicPitch(c:Company|undefined,id:string,base:string){
 const a=rival(c,id)
 return a?.genre&&Object.hasOwn(RELEASE_DESIGNS,a.genre)&&(a.strategy==='attack'||a.starts%3!==2)?a.genre:base
}
export function recordPitch(c:Company|undefined,id:string,genre:string){
 const a=rival(c,id)
 if(a){a.starts++;if(!a.genre)a.genre=genre}
}
export function negotiate(w:WorldState,c:Company,d:number,kind:Business,id:string,side:Move['side']){
 if(c.status!=='active'||c.archivedDay!==undefined||!c.organization?.businesses.includes(kind)||!w.companies.some(a=>!a.isPlayer&&a.id===id&&a.status==='active')||c.rivalry?.log.some(x=>!x.verdict))return false
 const b=assess(w,c,d),a=rival(c,id)!
 b.log=[{kind,peer:id,name:a.name,side,from:d,end:d+180,left:0,right:0,common:0},...b.log.slice(0,19)]
 if(side==='push'){remember(a,false,d,'我方发起正面竞争');review(w,c,a,d)}
 return true
}
export function policy(c:Company|undefined,d:number){
 const x=c?.rivalry?.log[0]
 return x&&!x.verdict&&x.from<d&&x.end>=d?x:undefined
}
export function willingness(c:Company|undefined,id:string,d:number){
 const a=rival(c,id),x=policy(c,d)
 return ((a?.trust??0)-(a?.heat??0))*.02+(x?.peer===id?(x.side==='share'?.09:-.09):0)
}
export function rivalReach(c:Company,p:Product,d:number){
 const a=rival(c,p.companyId),x=policy(c,d)
 let base=a?.genre===p.genreId?(a.strategy==='attack'?1.07:1.03):1
 {
  const prev=c.rivalry?.log.find(t=>!!t.verdict)
  if(prev&&prev.side==='push'&&prev.verdict&&d>prev.end&&d<=prev.end+90&&prev.verdict!=='对方退出市场'){
   const winner=prev.left>prev.right?linked(c,p,prev.kind,d)&&p.companyId!==prev.peer:prev.right>prev.left&&p.companyId===prev.peer&&!linked(c,p,prev.kind,d)
   if(winner&&prev.left&&prev.right)base*=1.1
  }
  if(!x)return base
 }
 const ours=linked(c,p,x.kind,d),theirs=p.companyId===x.peer
 if(x.side==='push')return base*(theirs?(ours?.89:1.07):ours?1.12:1)
 if(x.kind==='game')return base*(ours||theirs?1.06:1)
 return base*(theirs?(ours?1.18:1.04):ours?.96:1)
}
export function resolveRivals(w:WorldState,c:Company,d:number){
 const prior=!!c.rivalry
 assess(w,c,d)
 const t=c.circuit?.[0],peer=t&&rival(c,t.peer)
 if(prior&&peer&&t?.result&&t.end===d){recall(peer,t);review(w,c,peer,d)}
 const x=policy(c,d)
 if(!x)return
 const a=rival(c,x.peer)!
 if(!w.companies.some(y=>y.id===x.peer&&y.status==='active')){x.end=d;x.verdict='对方退出市场';return}
 for(const p of w.products){
  const theirs=p.companyId===x.peer,ours=linked(c,p,x.kind,d)
  if(!ours&&!theirs)continue
  let value=0
  for(let i=p.salesByPeriod.length-1;i>=0;i--){
   const r=p.salesByPeriod[i]!
   if(r.dayIndex<d)break
   if(r.dayIndex===d)value+=r.grossRevenueCents
  }
  if(ours&&theirs)x.common+=value
  else if(ours)x.left+=value
  else x.right+=value
 }
 if(d!==x.end)return
 if(x.side==='share'){
  const ok=x.kind==='game'?x.left>0&&x.right>0:x.common>0
  x.verdict=ok?'共营成功':'未促成共营'
  if(ok){a.allies++;remember(a,true,d,x.verdict)}
 }else{
  x.verdict=!x.left||!x.right?'单方或双方无独立成交':x.left===x.right?'势均力敌':x.left>x.right?'我方领先':'对方领先'
  a.races++
  if(x.right&&x.left>x.right)a.wins++
  if(x.left&&x.left<x.right)a.losses++
  a.last=x.verdict;a.lastDay=d
 }
 review(w,c,a,d)
}
