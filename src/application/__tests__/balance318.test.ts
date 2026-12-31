import {describe,it,expect} from 'vitest'
import type {Product} from '@domain/entities/product'
import type {Company} from '@domain/entities/company'
import type {Venture} from '@content/industry-network'
import {businessCash,channelReview,recovery,portHistory} from '@content/business-review'
import {traffic,tickPlatform,storeCovers} from '@content/platform-ecosystem'
import {allocate} from '@content/settlement'
import {portQuote} from '@content/ports'
import type {DeviceTarget} from '@content/platform-tech'
import {RELEASE_DESIGNS} from '@content/release-design'
const shop=()=>({id:'shop',games:['p','p'],kind:'platform',region:'north_america',devices:['a'],users:0,tier:1,units:0,income:0,cost:0} as unknown as Venture)
const game=()=>({
 id:'p',companyId:'me',genreId:'action',launchMarketId:'north_america',finalQualityScore:60,status:'active',
 technicalPlan:{store:'shop',deviceId:'a',engine:{capabilities:['portability'],origin:'own'}},
 supportedPlatformIds:['arcade_classic','home_console'],audienceSegmentIds:['arcade_enthusiasts'],
 portedPlatforms:[{deviceId:'b',platformId:'home_console'}],
 releaseMarkets:[{marketId:'north_america',channel:'own'},{marketId:'japan',channel:'partner'}],
 salesByPeriod:[{dayIndex:10,platformId:'arcade_classic',marketId:'japan',channel:{id:'shop',fee:0,units:800,rebate:0},grossUnits:800,unitPriceAtSaleCents:100,grossRevenueCents:80000,netSalesRevenueCents:68000,actualRefundUnits:10}]
} as unknown as Product)
describe('3.18 五业联动',()=>{
 it('海外街机订单只入当地，目录重复不重复收费，局次不等于会员',()=>{
  const v=shop(),p=game()
  tickPlatform(v,10,[p],'me',()=>{})
  const regions=v.community!.regions
  expect(v.units).toBe(800)
  expect(regions.japan!.active).toBeGreaterThan(regions.north_america!.active)
  expect(regions.japan!.active).toBeLessThan(800)
  expect(regions.japan!.paid).toBe(0)
  expect(traffic(v,p,11,'japan').reach).toBeGreaterThan(traffic(v,p,11,'north_america').reach)
 })
 it('原店未支持新机型时走公共渠道，接入后内部交易不产生分成',()=>{
  const v=shop(),p=game()
  expect(storeCovers(v,p,'home_console')).toBe(false)
  expect(allocate(p,12,100,100,.2)[0]?.amount).toBe(2000)
  v.devices.push('b')
  expect(storeCovers(v,p,'home_console')).toBe(true)
  expect(allocate(p,12,100,100,.2,{id:v.id,fee:0,units:100,exclusive:true,rebate:0})).toEqual([])
 })
 it('渠道过滤退款、签约发行、历史窗口，移植只看该平台',()=>{
  const p=game()
  expect(channelReview([p],'me','japan',99).potential).toBe(11850)
  expect(channelReview([p],'me','japan',100).potential).toBe(0)
  expect(recovery(p,'home_console',50000).gap).toBe(-50000)
  p.releaseMarkets![1]!.channel='publisher'
  expect(channelReview([p],'me','japan',99).potential).toBe(0)
 })
 it('现金表只计已入账的收付，联动不重复计入',()=>{
  const c={id:'me',organization:{ventures:[shop()]}} as unknown as Company
  const book=businessCash(c,['sales','engine-license:1','platform:x','service:me:hardware:4','rent'].map((key,i)=>({idempotencyKey:key,amountCents:[500,200,100,-80,-30][i]!,category:i?'other':'sales_revenue',referenceId:i===2?'shop':''})))
  expect([book.game.net,book.engine.net,book.platform.net,book.hardware.net,book.shared.net]).toEqual([500,200,100,-80,-30])
 })
})
it.each(Object.keys(RELEASE_DESIGNS))('%s 工具链随已发行版本保留，自研与授权同效',genreId=>{
 const p=game()
 p.genreId=genreId
 const quote=(product:Product)=>portQuote({product,target:{bucket:'arcade_classic',adaptation:1} as DeviceTarget,day:12,baseCostCents:1000000,baseDays:100})
 const own=quote(p)
 const loaded=JSON.parse(JSON.stringify(p)) as Product
 loaded.technicalPlan!.engine.origin='license'
 expect(quote(loaded)).toEqual(own)
 loaded.technicalPlan!.engine.capabilities=[]
 expect(quote(loaded).costCents).toBeGreaterThan(own.costCents)
 expect(quote(loaded).days).toBeGreaterThan(own.days)
})

it.each(Object.keys(RELEASE_DESIGNS))('%s 只比较本公司同类已满首月的移植，排除原版和窗口外流水',genreId=>{
 const source={...game(),genreId}
 const old={...source,id:'old',name:'前作',portedPlatforms:[{platformId:'home_console',deviceId:'b',deviceLabel:'B',launchDay:5,costCents:1000}]}
 const sale={...old.salesByPeriod[0]!,platformId:'home_console',dayIndex:34,actualRefundUnits:0,netSalesRevenueCents:800}
 const work={...old,salesByPeriod:[...old.salesByPeriod,sale,{...sale,dayIndex:35}]}
 const all=[work,{...work,companyId:'other'},{...work,genreId:'other'},source]
 expect(portHistory(all,source,'home_console',33).total).toBe(0)
 expect(portHistory(all,source,'home_console',36)).toMatchObject({total:1,paid:0,last:{margin:-200}})
})
