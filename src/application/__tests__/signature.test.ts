import {it,expect} from 'vitest'
import {innovationSchema,verifyPrototypes,reachFromInnovation,signature,type Innovation} from '@content/innovation'
import type {Company} from '@domain/entities/company'
import type {WorldState} from '@simulation/services/world-state'
import type {Product} from '@domain/entities/product'

const setup=(business:Innovation['business'],choice:0|1)=>{
 const x=innovationSchema.parse({business,choice,target:'test',start:0,ready:10,cost:100,name:'实验',title:'甲',path:0,prototype:{choice,progress:0}})
 const v={id:x.target,users:101,units:50,closed:undefined as number|undefined}
 const c={id:'studio',innovations:[x],organization:{ventures:[v]}} as unknown as Company
 const p={id:'test',launchDay:0,status:'active',reviewScore:70,salesByPeriod:[10,12,13].map(dayIndex=>({dayIndex,grossUnits:10}))} as Product
 const w={products:[p],projects:[]} as unknown as WorldState
 const tick=(day:number)=>verifyPrototypes(w,c,day)
 return {t:x.prototype!,x,v,c,p,tick}
}
it('旧成果不会自动获得突破',()=>{
 const {x}=setup('game',1)
 delete x.prototype
 expect(signature(innovationSchema.parse(x),40)).toBeUndefined()
})
it('无成交不清零，按日去重，限时挑战在次日生效',()=>{
 const {t,tick,c,p}=setup('game',1)
 ;[9,10,10,11,12,13].forEach(tick)
 expect(t.passed).toBe(13)
 expect(reachFromInnovation(c,p,14)).toBeCloseTo(reachFromInnovation(c,p,13)*1.4)
 expect(reachFromInnovation(c,p,59)).toBeCloseTo(reachFromInnovation(c,p,13))
})
it('硬件验证排除完工前销量，过线后冻结',()=>{
 const {t,tick,v}=setup('hardware',0)
 tick(10);v.units+=29;tick(11);expect(t.passed).toBeUndefined()
 v.units++;tick(12);v.units++;tick(13)
 expect(t.passed).toBe(12);expect(t.progress).toBe(30)
})
it('活跃不足时暂停验证',()=>{
 const {t,tick,v}=setup('platform',1)
 for(let d=10;d<=17;d++){v.users=d===13?99:100;tick(d)}
 expect(t.passed).toBe(17)
})
it('合约关闭后不能继续累计，不能给无关作品加成',()=>{
 const {t,tick,v,c,p}=setup('publishing',1)
 tick(10);v.closed=11;tick(11);v.units+=60;tick(12)
 expect(t.retired).toBe(11);expect(t.passed).toBeUndefined()
 expect(reachFromInnovation(c,p,50,undefined,'other')).toBe(1)
})
it('发行触达按评分分档且不提前生效',()=>{
 const {tick,v,c,p}=setup('publishing',0)
 tick(10);v.units+=25;tick(11)
 expect(reachFromInnovation(c,p,12,undefined,'test')).toBeCloseTo(1.65*1.35)
 p.reviewScore=69
 expect(reachFromInnovation(c,p,12,undefined,'test')).toBeCloseTo(1.65*1.05)
})
