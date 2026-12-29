import type {Company} from '@domain/entities/company'
import type {Product} from '@domain/entities/product'
import {productionExperience} from './production-scope'
import {sceneWork} from './storyboard'
import {taskBonus} from './organization'
import {researchScale} from './company-research'
import {stackWork,type TechnicalPlan} from './platform-tech'

// Shared by market projection, project editor, reference design and final commitment.
export function projectWork(company:Company|null|undefined,products:readonly Product[],day:number,
 genre:string,theme:string|undefined,options:readonly string[]|undefined,weight:number,stack?:TechnicalPlan,tech?:string){
 const experience=stack&&company?productionExperience(products,company.id,genre,stack.deviceId,day).factor:1
 return sceneWork(theme,options)*weight*researchScale(genre,tech)*stackWork(genre,stack)*experience*(company?taskBonus(company,'game',day):1)
}
