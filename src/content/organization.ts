import {ventureSchema,isSector} from './industry-network'
import {z} from 'zod'
import type {Company} from '@domain/entities/company'
import type {Employee} from '@domain/entities/employee'
import type {EmployeeRole} from '@domain/enums'
import type {Project} from '@domain/entities/project'
import type {Product} from '@domain/entities/product'

export const businessSchema=z.enum(['game','engine','publishing','platform','hardware'])
export type Business=z.infer<typeof businessSchema>
export const stageNames=['创业期','成长期','扩张期','成熟期','集团化期'] as const
export const departments=[
 {id:'publishing_ops',name:'发行签约部',business:'publishing',stage:2,roles:['manager','producer'],task:'签约与推广方案',days:12},
 {id:'platform_ops',name:'平台运营部',business:'platform',stage:2,roles:['programmer','manager','qa'],task:'平台接入验证',days:14},
 {id:'hardware_ops',name:'硬件工程部',business:'hardware',stage:2,roles:['programmer','qa'],task:'样机与量产评估',days:18},
 {id:'publishing_sales',name:'渠道拓展部',business:'publishing',stage:2,roles:['manager','producer'],task:'渠道报价评估',days:12},
 {id:'platform_sales',name:'内容合作部',business:'platform',stage:2,roles:['manager','producer'],task:'内容合作评估',days:12},
 {id:'hardware_sales',name:'设备销售部',business:'hardware',stage:2,roles:['manager','producer'],task:'硬件经销评估',days:12},
 {id:'game_production',name:'游戏制作部',business:'game',stage:2,roles:['designer','producer'],task:'玩法与制作方案',days:16},
 {id:'art',name:'美术与表现部',business:'game',stage:2,roles:['artist'],task:'视觉资产与表现方案',days:16},
 {id:'market',name:'市场与发行部',business:'game',stage:2,roles:['manager','producer'],task:'受众与设备市场分析',days:12},
 {id:'series',name:'系列运营部',business:'game',stage:2,roles:['designer','producer'],task:'系列复盘与续作计划',days:12},
 {id:'engine_research',name:'引擎研发部',business:'engine',stage:2,roles:['programmer'],task:'技术实施方案',days:16},
 {id:'platform',name:'平台适配部',business:'engine',stage:2,roles:['programmer','qa'],task:'设备兼容方案',days:14},
 {id:'support',name:'开发者支持部',business:'engine',stage:2,roles:['programmer','qa'],task:'客户接入与续约分析',days:12},
 {id:'licensing',name:'商务授权部',business:'engine',stage:2,roles:['manager','producer'],task:'客户采购与报价分析',days:12},
 {id:'quality',name:'质量验证部',business:'shared',stage:2,roles:['qa'],task:'质量与缺陷复核',days:12},
 {id:'operations',name:'组织运营部',business:'shared',stage:2,roles:['manager'],task:'人员与交付排期',days:10},
 {id:'talent',name:'人才发展部',business:'shared',stage:3,roles:['manager','producer'],task:'专业人才培养计划',days:18},
 {id:'finance',name:'财务与战略部',business:'shared',stage:3,roles:['manager'],task:'经营与现金风险评估',days:10},
 {id:'game_division',name:'制作事业部',business:'game',stage:3,roles:['producer','manager','designer'],task:'制作业务年度评估',days:16},
 {id:'engine_division',name:'技术事业部',business:'engine',stage:3,roles:['programmer','manager'],task:'技术业务年度评估',days:16},
 {id:'investment',name:'投资与资产管理部',business:'shared',stage:4,roles:['manager'],task:'业务单位投资评估',days:15},
 {id:'shared',name:'共享技术与服务中心',business:'shared',stage:4,roles:['programmer','manager','qa'],task:'共享资源与技术评估',days:14},
] as const
export type DepartmentType=typeof departments[number]
export const departmentSpec=(id:string)=>departments.find(d=>d.id===id)
const departmentSchema=z.object({id:z.string(),type:z.string(),leader:z.string(),members:z.array(z.string()),created:z.number(),closed:z.number().optional()})
const assignmentSchema=z.object({id:z.string(),department:z.string(),partner:z.string().optional(),people:z.array(z.string()),leader:z.string(),started:z.number(),remaining:z.number().nonnegative(),cost:z.number().nonnegative(),finished:z.number().optional(),result:z.string().optional(),cancelled:z.boolean().optional()})
export const organizationSchema=z.object({
 ventures:z.array(ventureSchema).optional(),founder:businessSchema,stage:z.number().int().min(0).max(4),businesses:z.array(businessSchema),departments:z.array(departmentSchema),
 tasks:z.array(assignmentSchema),units:z.array(z.object({id:z.string(),department:z.string(),name:z.string(),budget:z.number().nonnegative(),spent:z.number().nonnegative(),closed:z.number().optional()})),
 activeUnits:z.object({publishing:z.string().optional(),hardware:z.string().optional(),platform:z.string().optional(),game:z.string().optional(),engine:z.string().optional()}).optional()
})
export type Organization=z.infer<typeof organizationSchema>
export type Department=z.infer<typeof departmentSchema>
export type OrgTask=z.infer<typeof assignmentSchema>
export const newOrganization=(founder:Business,rescue:boolean):Organization=>({founder,stage:rescue?1:0,businesses:[founder],departments:[],tasks:[],units:[]})
export const canOperate=(c:Company|null|undefined,business:Business)=>!c?.organization?!isSector(business):c.organization.businesses.includes(business)
export const activeDepartments=(c:Company)=>c.organization?.departments.filter(d=>d.closed===undefined)??[]
export const runningTasks=(c:Company)=>c.organization?.tasks.filter(t=>t.finished===undefined&&!t.cancelled)??[]
export const departmentPeople=(d:Department)=>[...new Set([...d.members,...(d.leader==='founder'?[]:[d.leader])])]
export const departmentCost=15000
export const organizationMonthlyCost=(c:Company)=>activeDepartments(c).length*departmentCost+(c.organization?.units.filter(u=>u.closed===undefined).length??0)*10000
export function businessUnit(c:Company,business:Business){
 const units=c.organization?.units.filter(u=>u.closed===undefined&&departmentSpec(c.organization?.departments.find(d=>d.id===u.department)?.type??'')?.business===business)??[]
 return units.find(u=>u.id===c.organization?.activeUnits?.[business])??units[0]
}
export const busyTaskPeople=(c:Company)=>new Set(runningTasks(c).flatMap(t=>t.people))
export function staffForBusiness(c:Company,staff:Employee[],business:Business){
 const memberships=new Map(activeDepartments(c).flatMap(d=>departmentPeople(d).map(id=>[id,departmentSpec(d.type)?.business] as const)))
 const busy=busyTaskPeople(c)
 return staff.filter(e=>e.companyId===c.id&&e.status==='hired'&&!busy.has(e.id)&&
  (!c.organization||(!memberships.has(e.id)?c.organization.founder===business:memberships.get(e.id)===business)))
}
export function departmentEligible(c:Company,type:string,stage=c.organization?.stage??0){
 const spec=departmentSpec(type),org=c.organization
 if(!org||!spec||stage<spec.stage)return false
 const initial=isSector(spec.business)?spec.business+'_ops':spec.business==='game'?'game_production':'engine_research'
 return spec.business==='shared'||org.businesses.includes(spec.business)||spec.id===initial
}
export function qualifications(spec:DepartmentType,leader:string,member:Employee){
 return (spec.roles as readonly EmployeeRole[]).includes(member.role)||leader!=='founder'
}
export function projectInProgress(p:Project){return !['CANCELLED','LAUNCHED'].includes(p.phase)}
export function activeProjectPeople(projects:Project[],companyId:string){
 return new Set(projects.filter(p=>p.companyId===companyId&&projectInProgress(p)).flatMap(p=>p.teamAssignments.filter(a=>a.allocationRatio>0).map(a=>a.employeeId)))
}
export const ownGames=(c:Company,products:Product[],projects:Project[])=>products.filter(p=>p.companyId===c.id&&projects.some(q=>q.id===p.sourceProjectId&&q.companyId===c.id)&&!p.technicalPlan?.portFrom)
export function taskBonus(c:Company,business:Business,day:number){
 const recent=c.organization?.tasks.filter(t=>t.finished!==undefined&&day-t.finished<=180&&!t.cancelled&&departmentSpec(c.organization?.departments.find(d=>d.id===t.department)?.type??'')?.business===business).length??0
 return 1-Math.min(.08,recent*.02)
}
