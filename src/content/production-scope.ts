import type {Employee} from '@domain/entities/employee'
import type {Project} from '@domain/entities/project'
import type {Product} from '@domain/entities/product'

export function productionExperience(products:readonly Product[],companyId:string,genre:string,deviceId:string|undefined,day:number){
 const relevant=products.filter(p=>p.companyId===companyId&&p.genreId===genre&&p.launchDay<=day&&day-p.launchDay<=365*5)
 const deviceExperience=relevant.filter(p=>p.technicalPlan?.deviceId===deviceId).length
 return {count:relevant.length,deviceExperience,factor:1-Math.min(.15,relevant.length*.025+deviceExperience*.015)}
}
export const extensions=[
  {name:'更多关卡',effect:'增加关卡变化，设计工作增多',work:[1,.3,.6],role:'designer',label:'设计师'},
  {name:'动态对手',effect:'让对手适应玩家，考验程序能力',work:[.5,1.6,.2],role:'programmer',label:'程序员'},
  {name:'手绘场景',effect:'增强画面表现，美术量较大',work:[.3,.4,2],role:'artist',label:'美术师'},
  {name:'自创模式',effect:'开放自定规则，需要反复测试',work:[1.4,1.6,.5],role:'qa',label:'测试员'}
]
export function scopeFor(base:number,ids:number[],year:number,staff:Employee[],studio:boolean){
 const features=extensions.filter((_,i)=>ids.includes(i))
 const productivity=1+Math.min(.65,Math.max(0,year-1970)*.011)
 const factors=[0,1,2].map(i=>base+features.reduce((s,x)=>s+x.work[i]!,0)/productivity)
 const load=factors.reduce((s,x)=>s+x,0)/3
 const level=[1.28,1.95,2.65,3.65].filter(t=>load>=t).length
 const size=['微型','小型','中型','大型','超大型'][level]!
 const minimum=[0,0,2,4,7][level]!
 const missing=features.filter(x=>!staff.some(e=>e.role===x.role))
 const issue=!minimum?'':!studio?'这项计划需要工作室。先减少扩展内容，或在首作发售后成立工作室。':
  staff.length<minimum||missing.length?'需要至少 '+minimum+' 名员工'+(missing.length?'，还缺'+missing.map(x=>x.label).join('、'):'')+'。可减少扩展内容或去招聘。':''
 return {size,minimum,issue,factors,ids:extensions.flatMap((_,i)=>ids.includes(i)?[i]:[])}
}
export function prototypeChoice(p:Project){
 const plan=p.developmentPlan
 return !!plan && !plan.direction && plan.extensions?.includes(3) && p.phase==='QA'
}
