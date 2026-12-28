import {expect,it} from 'vitest'
import {industry,historyAvailable,periodKnownBy,referenceDevices} from '@content/industry-reference'
import {R03_AI_COMPANIES,seedDueAiCompanies} from '@content/ai-companies'
import {OPENING_DAY} from '@content/opening-scenarios'
import {gregorianToDayIndex} from '@domain/value-objects/day-index'
it('R03 开局数据与完整来源链，后续资料按观察时间开放',()=>{
 expect(industry.opening.firms).toHaveLength(30)
 expect(industry.opening.systems).toHaveLength(16)
 expect(industry.opening.works).toHaveLength(70)
 expect(industry.opening.tech).toHaveLength(10)
 const first=historyAvailable(OPENING_DAY)
 expect(first.events).toHaveLength(0)
 expect(first.entities.some(e=>e.id==='gm_pacman')).toBe(false)
 expect(first.observations.every(x=>periodKnownBy(x.as_of,OPENING_DAY))).toBe(true)
 expect(first.annual.every(a=>a.year<1980)).toBe(true)
 expect(historyAvailable(gregorianToDayIndex(1980,1,29)).events.some(e=>e.label.includes('ZX80'))).toBe(true)
 expect(historyAvailable(gregorianToDayIndex(1981,1,1)).entities.some(e=>e.id==='gm_pacman')).toBe(true)
 expect(referenceDevices('pc_pre_ibm',OPENING_DAY).map(d=>d.label)).toContain('TRS-80')
 expect(referenceDevices('pc_ibm_compatible',OPENING_DAY)).toHaveLength(0)
 expect(referenceDevices('arcade_classic',OPENING_DAY,'japan').map(d=>d.label)).toEqual(['日本视频街机'])
 expect(referenceDevices('mobile_g1',gregorianToDayIndex(2008,7,9))).toHaveLength(0)
 expect(referenceDevices('mobile_g1',gregorianToDayIndex(2008,7,10)).map(d=>d.label)).toContain('Apple App Store')
})
it('历史经营窗口决定 AI 入场，不把企业前身直接作为已经营开发商',()=>{
 const first=seedDueAiCompanies([],OPENING_DAY,R03_AI_COMPANIES)
 expect(first.seeded).toHaveLength(10)
 expect(first.seeded.every(c=>c.industryRef)).toBe(true)
 expect(first.companies.some(c=>c.industryRef==='co_capcom')).toBe(false)
 const later=seedDueAiCompanies(first.companies,gregorianToDayIndex(1983,1,1),R03_AI_COMPANIES)
 expect(later.seeded.map(c=>c.industryRef)).toContain('co_capcom')
 expect(seedDueAiCompanies(later.companies,gregorianToDayIndex(1983,1,1),R03_AI_COMPANIES).seeded).toHaveLength(0)
})
