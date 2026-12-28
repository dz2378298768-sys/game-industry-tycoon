import {z} from 'zod'
import type {Company} from '@domain/entities/company'
import type {Product} from '@domain/entities/product'
import type {WorldState} from '@simulation/services/world-state'
import {businessSchema,canOperate,type Business} from './organization'
import {ventures} from './industry-network'
const n=z.number().int().nonnegative()
const text=z.string().trim().min(1).max(20)
const side=z.union([z.literal(0),z.literal(1)])
const record=z.object({ink:n.max(3).optional(),key:z.string(),title:z.string(),start:n,base:n,score:n.max(5),mode:side,mark:text,bold:z.boolean(),
 progress:n,closed:n.optional(),won:z.boolean().optional(),partner:businessSchema.optional(),bonus:n})
const series=z.object({ink:n.max(3).optional(),kind:businessSchema,name:text,mark:text,mode:side,bold:z.boolean(),auto:z.boolean(),stars:n.max(5),items:z.array(record)})
export const imprintSchema=z.object({lines:z.array(series).max(5),pair:z.object({a:businessSchema,b:businessSchema,day:n}).optional()})
export type LineBook=z.infer<typeof imprintSchema>
export type Line=z.infer<typeof series>
export type Edition=z.infer<typeof record>
export const identity={
 game:[['轻松上手','进阶玩法少于两项'],['深度玩法','进阶玩法至少两项']],
 engine:[['独立套件','独立团队客户'],['专业套件','非独立团队客户']],
 hardware:[['亲民机型','售价不超过单位成本的 1.6 倍'],['旗舰机型','售价超过单位成本的 1.6 倍']],
 platform:[['新游首映','上架作品发售不足 30 天'],['经典长廊','作品发售满 30 天']],
 publishing:[['首发攻势','作品发售不足 30 天'],['长销精选','作品发售满 30 天']]
} as const
export const proofNames={game:'新增流水（美元）',engine:'新签及续约合同',hardware:'新售设备',platform:'新增平台成交',publishing:'新增分账成交'}
export function threshold(kind:Business,bold:boolean,stars=0){
 const goal={game:1500+1250*stars,engine:1+Math.floor(stars/3),hardware:18+stars*5,platform:700+800*stars,publishing:180+65*stars}
 return goal[kind]*(bold?2:1)
}
export const lineOf=(c:Company|undefined,k:Business)=>c?.imprints?.lines.find(x=>x.kind===k)
export function candidates(w:WorldState,c:Company,k:Business,d:number){
 if(k==='game')return w.products.filter(p=>p.companyId===c.id&&p.status==='active').map(p=>({key:p.id,title:p.name,base:0})).reverse()
 if(k==='engine'){
  const lab=c.engineLab
  return (lab?.releases??[]).flatMap((r,i)=>r.deviceId?[{key:r.deviceId,title:(lab?.name??'引擎')+' v'+(i+1),base:lab!.deals.filter(x=>x.snapshot?.deviceId===r.deviceId).length}]:[]).reverse().filter((r,i,a)=>a.findIndex(t=>t.key===r.key)===i)
 }
 return ventures(c).filter(v=>v.kind===k&&v.closed===undefined&&v.ready<=d&&
   (k!=='hardware'||!v.console||v.console.released!==undefined)&&
   (k!=='publishing'||!v.mandate||v.mandate.launched!==undefined))
  .map(v=>({key:v.id,title:v.name,base:v.units})).reverse()
}
function sign(c:Company,line:Line,item:{key:string;title:string;base:number},d:number){
 const pair=c.imprints?.pair
 const partner=pair?.a===line.kind?pair.b:pair?.b===line.kind?pair.a:undefined
 const bonus=partner?Math.min(2,lineOf(c,partner)?.stars??0):0
 line.items.unshift({...item,ink:line.ink??0,start:d,score:line.stars,mode:line.mode,mark:line.mark,bold:line.bold,progress:0,bonus,...(partner?{partner}:{})})
}
export function designLine(w:WorldState,c:Company,d:number,k:Business,name:string,mark:string,mode:0|1,bold:boolean,auto:boolean,key='',ink?:number){
 if(ink!==undefined&&(!Number.isInteger(ink)||ink<0||ink>3))return false
 if(!Number.isSafeInteger(d)||d<0||!c.organization||!c.isPlayer||c.status!=='active'||c.archivedDay!==undefined||!businessSchema.safeParse(k).success||!canOperate(c,k)||
 !text.safeParse(name).success||!text.safeParse(mark).success||!side.safeParse(mode).success||typeof bold!=='boolean'||typeof auto!=='boolean')return false
 const old=lineOf(c,k)
 if(old&&old.name!==name.trim()||c.imprints?.lines.some(x=>x.kind!==k&&x.name===name.trim()))return false
 const item=key?candidates(w,c,k,d).find(x=>x.key===key):undefined
 if(key&&(!item||old?.items.some(x=>x.key===key&&x.closed===undefined)))return false
 const book=c.imprints??(c.imprints={lines:[]})
 const line:Line=old??{kind:k,name:name.trim(),mark:mark.trim(),mode,bold,auto,stars:0,items:[]}
 if(!old)book.lines.push(line)
 if(ink!==undefined)line.ink=ink
 Object.assign(line,{mark:mark.trim(),mode,bold,auto})
 if(item)sign(c,line,item,d)
 c.version++
 return true
}
export function pairLines(c:Company,d:number,a:Business,b?:Business){
 const book=c.imprints
 if(!Number.isSafeInteger(d)||d<0||!c.isPlayer||!book||c.organization?.stage!==4||c.status!=='active'||c.archivedDay!==undefined||!lineOf(c,a)||!canOperate(c,a)||
   (book.pair&&book.pair.day+90>d))return false
 if(b===undefined){if(!book.pair)return false;delete book.pair}
 else{
  if(a===b||!lineOf(c,b)||!canOperate(c,b))return false
  book.pair={a,b,day:d}
 }
 c.version++
 return true
}
export function bindNew(w:WorldState,c:Company,k:Business,d:number,key:string){
 const line=lineOf(c,k)
 if(!line?.auto||line.items.some(x=>x.key===key&&x.closed===undefined))return
 const item=candidates(w,c,k,d).find(x=>x.key===key)
 if(item)sign(c,line,item,d)
}
export function mature(w:WorldState,c:Company,d:number){
 if(c.status!=='active'||c.archivedDay!==undefined)return
 const changes=new Map<Line,number>()
 const adjust=(l:Line,v:number)=>changes.set(l,(changes.get(l)??0)+v)
 for(const line of c.imprints?.lines??[]){
  const k=line.kind
  if(line.auto&&k!=='game'&&k!=='engine')for(const v of ventures(c)){
   if(v.kind===k&&(v.mandate?.launched??v.console?.released??v.ready)===d&&!line.items.some(t=>t.key===v.id))bindNew(w,c,k,d,v.id)
  }
  for(const x of line.items){
   if(x.closed!==undefined||d<=x.start)continue
   if(k==='game'){
    const p=w.products.find(p=>p.id===x.key)
    x.progress=p?Math.floor(p.salesByPeriod.reduce((sum,r)=>r.dayIndex>x.start&&r.dayIndex<=d?sum+r.grossRevenueCents:sum,0)/100):0
   }else{
    const current=k==='engine'?c.engineLab?.deals.filter(a=>a.snapshot?.deviceId===x.key).length:ventures(c).find(v=>v.id===x.key)?.units
    x.progress=Math.max(0,(current??x.base)-x.base)
   }
   if(d<x.start+90)continue
   x.closed=d;x.won=x.progress>=threshold(k,x.bold,x.score)
   adjust(line,x.won?(x.bold?2:1):-1)
   const partner=x.partner&&lineOf(c,x.partner)
   if(partner&&!x.won)adjust(partner,-1)
  }
 }
 for(const [line,delta] of changes)line.stars=Math.max(0,Math.min(5,line.stars+delta))
}
export function edition(c:Company|undefined,k:Business,key:string|undefined,d:number){
 return key?lineOf(c,k)?.items.find(x=>x.key===key&&d>=x.start&&d<=x.start+90&&x.closed===undefined):undefined
}
export function strength(x:Edition|undefined,match:boolean){
 if(!x)return 1
 return match?1+(x.bold?.15:.08)+x.score*.02+x.bonus*.02:x.bold?.86:.94
}
export function hardwareBrand(c:Company,key:string,d:number,price:number,cost:number){
 const x=edition(c,'hardware',key,d)
 return strength(x,(price>1.6*cost)===(x?.mode===1))
}
export function engineBrand(c:Company,key:string|undefined,d:number,indie:boolean){
 const x=edition(c,'engine',key,d)
 return strength(x,indie===(x?.mode===0))
}
export function brandReach(c:Company,p:Product,d:number,store?:string,pub?:string){
 const item=edition(c,'game',p.id,d)
 const deep=(p.designOptionIds?.filter(x=>x.endsWith('-advanced')).length??0)>=2
 let factor=strength(item,deep===(item?.mode===1))
 for(const kind of ['platform','publishing'] as const){
  const x=edition(c,kind,kind==='platform'?store:pub,d)
  if(x)factor*=strength(x,(d-p.launchDay>=30)===(x.mode===1))
 }
 return Math.max(.78,Math.min(1.35,factor))
}
