import {it,expect} from 'vitest'
import {launchWindow} from '@content/publishing'
it('未延期遵守计划完工日与九十日上限',()=>{
 expect(launchWindow(2,100,80,{slot:100}).choices).toEqual([100,114,130,160,190])
})
it('原档期过了九十天仍有补排机会',()=>{
 const plan=launchWindow(2,100,220,{slot:100})
 expect(plan.first).toBe(221)
 expect(plan.last).toBe(310)
 expect(plan.choices).toContain(251)
})
it('补排不能重置授权期，不能再次延期',()=>{
 const plan=launchWindow(2,100,252,{slot:251,missedSlot:100})
 expect(plan.expiry).toBe(465)
 expect(plan.choices).toEqual([])
})
it('不得排到授权期外',()=>{
 expect(launchWindow(2,100,464,{slot:100}).choices).toEqual([465])
 expect(launchWindow(2,100,465,{slot:100}).choices).toEqual([])
})
