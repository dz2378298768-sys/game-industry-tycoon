import {z} from 'zod'
import type {Venture} from './industry-network'
import type {Project} from '@domain/entities/project'
import type {Company} from '@domain/entities/company'
import type {Product} from '@domain/entities/product'

export const mandateSchema=z.object({
 project:z.string(),studio:z.string(),genre:z.string(),advance:z.number(),slot:z.number(),missedSlot:z.number().optional(),channel:z.number(),
 demo:z.number(),campaign:z.boolean(),pressDay:z.number().optional(),concession:z.boolean(),rights:z.boolean(),partnerUntil:z.number(),launched:z.number().optional(),
 origin:z.string().optional(),reason:z.string().optional(),opening:z.number(),rivals:z.number(),buzz:z.number(),
 gross:z.number(),events:z.array(z.string())
})
export type Mandate=z.infer<typeof mandateSchema>
// A missed launch may be rebooked once. The original rights never roll forward.
export function launchWindow(start:number,planned:number,day:number,m:Pick<Mandate,'slot'|'missedSlot'>){
 const late=m.slot<=day
 const first=Math.max(day+1,planned,start+1)
 const expiry=(m.missedSlot??m.slot)+365
 const last=m.missedSlot!==undefined?m.slot:late?Math.min(expiry,day+90):Math.max(start+1,planned)+90
 const choices=[...new Set([m.slot,first,...[14,30,60,90].map(n=>first+n),last])].filter(t=>t>=first&&t<=last).sort((a,b)=>a-b)
 return {first,last,choices,expiry}
}
export const channelNames=['本地经销','专业玩家渠道','全国铺货']
export const channelCosts=[0,25000,75000]
export const phaseLabel:Record<string,string>={CONCEPT:'创意设计',PRE_PRODUCTION:'前期制作',PRODUCTION:'开发中',QA:'测试中',READY_TO_LAUNCH:'等待发售',CANCELLED:'已取消',LAUNCHED:'已上市'}
export function journal(m:Mandate,text:string){m.events=[text,...m.events].slice(0,12)}
export function scouting(all:Venture[],projects:Project[],companies:Company[]){
 const taken=new Set(all.map(v=>v.mandate?.project))
 const studios=new Set(companies.filter(c=>!c.isPlayer&&c.status==='active').map(c=>c.id))
 return projects.filter(p=>studios.has(p.companyId)&&!taken.has(p.id)&&!['CANCELLED','LAUNCHED'].includes(p.phase))
}
export function standing(all:Venture[],id:string,day:number){
 const prior=all.filter(v=>v.mandate?.studio===id)
 const wins=prior.filter(v=>v.income>v.cost).length
 const partner=prior.some(v=>v.mandate!.partnerUntil>=day&&v.mandate!.partnerUntil>0)
 const trust=Math.min(5,wins+prior.filter(v=>v.mandate?.concession&&v.mandate.launched!==undefined).length+prior.filter(v=>v.mandate?.launched!==undefined).length)
 return {wins,trust,partner,prior}
}
export function offer(all:Venture[],p:Project,tier:number,day:number){
 const {trust,partner}=standing(all,p.companyId,day)
 const base=Math.min(1450000,Math.max(350000,Math.round(Math.sqrt(p.budgetTotalCapCents)*255)))
 const late=p.phase==='READY_TO_LAUNCH'||p.phase==='QA'
 const advance=Math.round(base*[.65,1.2,2.1][tier]!*(late?1.2:p.phase==='PRODUCTION'?.94:.86)*(partner?.8:1)/100)*100
 const limit=[18,27,38][tier]!+trust+(partner?3:0)-(late?2:0)
 return {advance,limit,late}
}
export function focus(v:Venture,products:Product[],day:number){
 const m=v.mandate!
 const rivals=products.filter(p=>p.status==='active'&&p.launchMarketId===v.region&&p.genreId===m.genre&&p.launchDay>=day-28&&p.launchDay<=day)
 const pressure=rivals.reduce((sum,p)=>sum+.35+Math.max(0,Math.min(1,(p.reviewScore??p.finalQualityScore)/100))*
   (1-(day-p.launchDay)/42),0)
 const reach=m.channel===2?.48:m.channel===1?(m.demo===2?.55:.22):.05
 const buildup=Math.min(1,(day-(m.pressDay??v.start))/30)
 const buzz=Math.round(100*(reach+(m.campaign?.46*buildup:0)+[0,.05,.23][m.demo]!+(m.origin?.28:0)+.12*v.tier)/(1+.42*pressure*(m.demo===2&&m.channel===1?.7:1)))
 return {rivals:rivals.length,buzz,pressure}
}
export function checkDemo(p:Project,products:Product[],region:string){
 const recent=products.filter(t=>t.genreId===p.genreId&&t.launchMarketId===region&&t.status==='active')
 const q=p.qualityEstimate
 // Players respond to the build, not a rival's review score.
 const tested=p.phase==='QA'||p.phase==='READY_TO_LAUNCH'
 const strengths=(q.gameplay+q.content+q.innovation)/3+(tested?3:0)
 return strengths>=66+Math.min(3,recent.length*.5)?2:1
}
export function rightsFee(v:Venture){return Math.round(50000+v.income*.18)}
export const regionalDevice=(p:Project)=>p.technicalPlan?.deviceId??'model:'+p.targetPlatformIds[0]

