import {expect,it} from 'vitest'
import {createGameWorld} from '@application/factories/create-game-world'
import {gregorianToDayIndex} from '@domain/value-objects/day-index'
import {deviceTargets} from '@content/platform-tech'
import {sectors,ventures,deviceOf} from '@content/industry-network'
for(const year of [1995,2037])for(const kind of sectors)it('跨年代市场 '+year+' '+kind,()=>{
 const g=createGameWorld(42,{startDay:gregorianToDayIndex(year,1,1),stackVersion:2})
 g.createCompany({name:'新世代',cityId:'san_francisco',startingMarketId:'north_america',openingScenario:'free',founder:kind,organizationRules:true})
 for(let n=0;n<36;n++){
  const player=g.getPlayerCompany()!
  const day=g.calendar.currentDayIndex
  const devices=deviceTargets(day,player.startingMarketId)
  const games=g.world.products.filter(p=>p.status==='active'&&!p.publisher&&!p.storefront&&p.companyId!==player.id).reverse()
  const peer=games.find(p=>devices.some(d=>d.id===deviceOf(p)))
  const device=peer?devices.find(d=>d.id===deviceOf(peer))!:devices.find(d=>d.bucket.startsWith('pc'))??devices[0]!
  const active=ventures(player).filter(v=>!v.closed)
  if(kind==='publishing'){
    if(peer)g.industryOrder({kind,action:'start',target:peer.id})
  }else if(!active.length){
    if(kind==='hardware'||peer)g.industryOrder({kind,action:'start',name:'代际 '+n,target:device.id,price:kind==='hardware'?9900:12})
  }else{
    const v=active[0]!
    if(kind==='hardware'){
     if(day-v.start>360)g.industryOrder({kind,action:'close',id:v.id})
     else if(v.stock<20)g.industryOrder({kind,action:'produce',id:v.id,batch:50})
    }else if(peer){
      if(!v.devices.includes(device.id))g.industryOrder({kind,action:'port',id:v.id,target:device.id})
      g.industryOrder({kind,action:'invite',id:v.id,target:peer.id})
    }
  }
  g.advanceSimulation(31)
 }
 const c=g.getPlayerCompany()!
 console.log('ERA',year,kind,ventures(c).length,ventures(c).reduce((n,v)=>n+v.income,0))
 expect(c.status).toBe('active')
 expect(ventures(c).some(v=>v.income>0)).toBe(true)
},180000)
