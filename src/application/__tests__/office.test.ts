import {it,expect} from 'vitest'
import {createGameWorld} from '@application/factories/create-game-world'
import {OPENING_DAY} from '@content/opening-scenarios'
import {parseSave} from '@infrastructure/storage/save-schema'
import {standard,quoteConsole} from '@content/console-design'
import {ventures} from '@content/industry-network'
import {freeCapital,quarter,configure,interval,assignment,runOffice} from '@content/office'
function sample(){
 const g=createGameWorld(42,{startDay:OPENING_DAY,stackVersion:2})
 g.createCompany({name:'城南',cityId:'san_francisco',startingMarketId:'north_america',openingScenario:'free',organizationRules:true,founder:'hardware'})
 const c=g.getPlayerCompany()!,d=()=>g.calendar.currentDayIndex
 const set=(limit=3500000,reserve=0,on=true)=>configure(c,d(),'hardware',true,limit,reserve,on)
 return {g,c,d,set}
}
function consoleShop(){
 const a=sample(),{g,c,d}=a
 expect(g.industryOrder({kind:'hardware',action:'start',name:'朝阳',design:standard,price:Math.round(quoteConsole(d(),standard).price)}).success).toBe(true)
 g.advanceSimulation(ventures(c)[0]!.ready-d())
 const current=g.getPlayerCompany()!,v=ventures(current)[0]!
 expect(g.industryOrder({kind:'hardware',action:'produce',batch:50,id:v.id}).success).toBe(true)
 return {...a,c:current,v,set:(limit=3500000,reserve=0,on=true)=>configure(g.getPlayerCompany()!,d(),'hardware',true,limit,reserve,on)}
}
it('未授权、非法参数和过早委托都不生成规则',()=>{
 const {c,d,set}=sample()
 expect(set(-1)).toBe(false)
 expect(configure(c,d(),'game',true,0,0,true)).toBe(false)
 expect(configure(c,d(),'hardware',true,0,0,true,true,true)).toBe(false)
 expect(c.office).toBeUndefined()
})
it('晋升改变周期，部门任务须扩张期才可安排',()=>{
 const {g,c,d}=sample(),o=c.organization!
 expect([0,1,2,3,4].map(stage=>{o.stage=stage;return interval(c,'hardware')})).toEqual([14,7,5,3,2])
 o.departments.push({id:'a',type:'hardware_ops',leader:'l',members:[],created:d()})
 expect(interval(c,'hardware')).toBe(1)
 expect(assignment(g,c,'hardware')?.text).toContain('人员离职')
 o.stage=1
 expect(assignment(g,c,'hardware')).toBeUndefined()
})
it('次日补货、暂停保留已用额度、到期清零和存档',()=>{
 const {g,c,set,v}=consoleShop()
 set()
 const r=c.office!.rules[0]!
 expect(r.count).toBe(0)
 g.advanceSimulation(1)
 expect(r.spent).toBe(v.console!.cost*100)
 expect(r.count).toBe(1)
 set(0,0,false)
 g.advanceSimulation(29)
 expect(r.spent).toBeGreaterThan(0)
 g.advanceSimulation(1)
 expect(r.spent).toBe(0)
 expect(r.count).toBe(1)
 expect(parseSave(JSON.parse(JSON.stringify(g.serialize()))).ok).toBe(true)
})
it('共享底线与限额分别拦截补货',()=>{
 const {g,c,set}=consoleShop()
 set(0)
 g.advanceSimulation(1)
 const r=c.office!.rules[0]!
 expect(r.status).toContain('额度不足')
 set(3500000,999999999)
 g.advanceSimulation(14)
 expect(r.status).toContain('周转金')
 expect(r.spent).toBe(0)
})
it('已有独立自动补货不重复下单',()=>{
 const {g,c,set,v,d}=consoleShop()
 v.console!.automatic=true
 set()
 runOffice(g,c,d()+1)
 expect(c.office!.rules[0]!.count).toBe(0)
 expect(v.stock).toBe(50)
})
it('下调限额不阻止免费授权报价',()=>{
 const g=createGameWorld(42,{startDay:OPENING_DAY,stackVersion:2})
 g.createCompany({name:'城南',cityId:'san_francisco',startingMarketId:'north_america',openingScenario:'free',organizationRules:true,founder:'engine'})
 const c=g.getPlayerCompany()!,d=()=>g.calendar.currentDayIndex
 const p=g.engineProspects().find(t=>t.device&&t.needs.length)!
 const id=p.needs[0]!
 expect(g.engineAction({kind:'build',id,deviceId:p.device!.id}).success).toBe(true)
 g.advanceSimulation(c.engineLab!.build!.finish-d())
 expect(g.engineAction({kind:'publish',id}).success).toBe(true)
 configure(c,d(),'engine',true,1000,0,true)
 const r=c.office!.rules[0]!
 r.spent=500
 configure(c,d(),'engine',true,0,0,true)
 g.advanceSimulation(1)
 expect(r.count).toBe(1)
 expect(r.spent).toBe(500)
 expect(c.office!.log[0]!.cost).toBe(0)
})

it('扩张期托管安排空闲部门，完工后半年内不重复',()=>{
 const {g,c,d}=sample()
 c.studioEstablished=true
 c.organization!.stage=2
 const hire=(role:'programmer'|'manager')=>g.hireEmployee({name:role,role,skillLevel:3,salaryMonthlyCents:80000}).result!.id
 expect(g.configureDepartment('hardware_ops',hire('programmer'),hire('manager')).success).toBe(true)
 expect(configure(g.getPlayerCompany()!,d(),'hardware',false,50000,0,true,false,true)).toBe(true)
 g.advanceSimulation(30)
 const current=g.getPlayerCompany()!
 expect(current.office!.rules[0]!.total).toBe(36000)
 expect(current.organization!.tasks[0]!.finished).toBeDefined()
 expect(assignment(g,current,'hardware')).toBeUndefined()
 g.advanceSimulation(160)
 expect(g.getPlayerCompany()!.office!.rules[0]!.count).toBe(1)
 g.advanceSimulation(20)
 expect(g.getPlayerCompany()!.office!.rules[0]!.count).toBe(2)
})

function division(){
 const a=consoleShop()
 const org=a.c.organization!
 org.stage=4
 org.departments.push({id:'hw',type:'hardware_ops',leader:'a',members:['b'],created:a.d()})
 const unit={id:'hw-unit',name:'主机',department:'hw',budget:20000,spent:5000}
 org.units.push(unit)
 const enable=(reserve=0,refill=true)=>configure(a.c,a.d(),'hardware',true,3000000,reserve,true,false,false,refill)
 return {...a,unit,enable}
}
it('单位无钱时默认不越权，启用后只补缺口',()=>{
 const {g,c,d,unit,v,enable}=division()
 expect(enable(0,false)).toBe(true)
 runOffice(g,c,d()+1)
 const r=c.office!.rules[0]!
 expect(r.blocked).toContain('单位经费')
 expect(unit.budget).toBe(20000)
 expect(enable()).toBe(true)
 runOffice(g,c,d()+2)
 const cost=v.console!.cost*100
 expect(unit.spent).toBe(5000+cost)
 expect(unit.budget).toBe(unit.spent)
 expect(r.spent).toBe(cost)
 expect(quarter(r,d()+2).extra).toBe(cost-15000)
 expect(quarter(r,d()+2).orders).toBe(1)
 expect(quarter(r,d()+100).cost).toBe(0)
 expect(r.blocked).toBeUndefined()
})
it('补拨不能动用其他单位留存',()=>{
 const {g,c,d,unit,enable}=division()
 const cash=g.getFinancialOverview()!.availableCashCents
 c.organization!.units.push({id:'other',name:'其他',department:'other',budget:cash-15000,spent:0})
 expect(freeCapital(c,cash)).toBe(0)
 enable()
 runOffice(g,c,d()+1)
 expect(c.office!.rules[0]!.blocked).toContain('未分配')
 expect(unit.budget).toBe(20000)
})
it('现金底线优先于自动补拨',()=>{
 const {g,c,d,unit,enable}=division()
 enable(g.getFinancialOverview()!.availableCashCents)
 runOffice(g,c,d()+1)
 expect(c.office!.rules[0]!.blocked).toContain('周转金')
 expect(unit.budget).toBe(20000)
})
it('指令被拒则撤回补拨，下一次可正常执行',()=>{
 const {g,c,d,unit,enable}=division()
 enable()
 const order=g.industryOrder
 g.industryOrder=()=>({success:false,message:'测试拒绝'})
 runOffice(g,c,d()+1)
 expect(unit.budget).toBe(20000)
 expect(c.office!.rules[0]!.spent).toBe(0)
 g.industryOrder=order
 runOffice(g,c,d()+2)
 expect(c.office!.rules[0]!.count).toBe(1)
})
it('非集团不可授权补拨',()=>{
 const {c,d}=sample()
 expect(configure(c,d(),'hardware',true,3000000,0,true,false,false,true)).toBe(false)
})
