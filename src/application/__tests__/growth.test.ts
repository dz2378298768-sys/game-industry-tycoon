import {expect,it} from 'vitest'
import {createGameWorld} from '@application/factories/create-game-world'
import {defaultDesignOptions} from '@content/release-design'
import {term,suggestedOffer} from '@content/engine-business'
for(const seed of [42,45,123])for(const mode of ['games','studio'])for(const target of [0,1,2]){
it('两年经营 '+mode+' '+seed+' 人数 '+target,()=>{
 const g=createGameWorld(seed)
 const c=g.createCompany({name:'晨光',cityId:'san_francisco',openingScenario:'free',engineFounder:mode==='studio',startingMarketId:'north_america'})
 const cash=()=>g.finance.getCashBalance(c.id)
 const start=cash()
 const advance=(n:number)=>g.advanceSimulation(n-g.calendar.currentDayIndex)
 const year:number[]=[]
 for(let y=0;y<2;y++){
 for(let i=0;i<6;i++){
 const n=(6*y+i)*60
 advance(n)
 if(n===120)expect(g.establishStudio()).toBe(true)
 while(n>=120&&g.world.employees.filter(e=>e.companyId===c.id&&e.status==='hired').length<target){
 const cand=g.listCandidates().sort((a,b)=>a.askingSalaryCents-b.askingSalaryCents)[0]!
 expect(g.recruitFromCandidate(cand.candidateId).success).toBe(true)
 }
 if(mode==='games'){
 const result=g.createExecutionProject({name:'开场'+n,genreId:'action',themeId:'robots',designOptionIds:defaultDesignOptions(),fixedDevelopmentCosts:true,founderLed:true,hrb:.45,budgetCapacityCents:2000000,targetPlatformIds:['arcade_pre_1975'],audienceSegmentIds:['arcade_enthusiasts']})
 expect(result.success,JSON.stringify(result)).toBe(true)
 const p=g.world.projects.filter(x=>x.companyId===c.id).at(-1)!
 if(n>=120)expect(p.teamAssignments.length).toBe(target)
 advance(n+50)
 expect(g.launchProject(p.id,28).success).toBe(true)
 }else{
 if(i%2)continue
 const ids=['action','shooter','adventure']
 for(const id of n===0?ids:[ids[n/term%3]!]){
 expect(g.engineAction({kind:'build',id}).success).toBe(true)
 advance(c.engineLab!.build!.finish)
 expect(g.engineAction({kind:'publish',id}).success).toBe(true)
 }
 advance(n+48)
 for(const {id} of g.engineProspects()){
 const p=g.engineProspects().find(x=>x.id===id)!
 if(!p.live&&p.cap>=200)
 expect(g.engineAction({kind:'offer',id:p.id,integrate:!!p.integration,fee:suggestedOffer(p.cap+p.integration)*100}).success).toBe(true)
 }
 }
 }
 advance((y+1)*360)
 year.push(Math.round((cash()-start)/100))
 }

 const tx:Record<string,number>={}
 for(const t of g.finance.getTransactionsByCompany(c.id))tx[t.category]=Math.round(((tx[t.category]??0)+t.amountCents/100)*100)/100

 expect(cash()).toBeGreaterThan(0)
 if(mode==='studio') expect(g.getPlayerCompany()!.engineLab!.deals.some(d=>d.integration)).toBe(target>0)
 console.log('GROWTH',seed,mode,target,year,c.engineLab?.deals.length,JSON.stringify(tx),g.engineProspects().map(p=>Math.round(g.finance.getCashBalance(p.id)/100)))
},60000)
}