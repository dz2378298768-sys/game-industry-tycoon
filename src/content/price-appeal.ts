import type {Product} from '@domain/entities/product'

/** D-34：把溢价容忍度模型翻译成玩家可读的分群提示，不改动销量计算。 */
const clamp=(n:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,n))
export function priceAppeal(g:Product){
 const reference=g.openingForecast?.referenceCents??g.launchPriceCents??0
 const price=g.launchPriceCents??0
 const premium=reference>0?Math.max(0,price/reference-1):0
 const quality01=clamp((g.finalQualityScore-40)/60,0,1)
 const brand01=clamp((g.brandImpact??0)/100,0,1)
 const fit=clamp((g.reception?.fit??50)/100,0,1)
 const distinctiveness=clamp(((g.qualityProfile?.innovation??60)-50)/50,0,1)
 const tolerance=clamp((quality01-.55)*.35+brand01*.14+(fit-.5)*.5+distinctiveness*fit,0,1.6)
 const careful=Math.exp(-3.4*Math.max(0,premium-tolerance*.38))
 const committed=Math.exp(-1.65*Math.max(0,premium-tolerance*1.18))
 const willing=committed>=careful*.92?'爱好者更愿意为这道题的新意多付':'溢价主要压在价格敏感群体身上'
 const note=premium<=0.01
  ? '定价不高于同类参考价，价格不是主要阻力。'
  : '比参考价高 '+Math.round(premium*100)+'%。按分群模型，爱好者留存约 '+Math.round(committed*100)+'%，价格敏感群体约 '+Math.round(careful*100)+'%；品质与差异化越高，容忍度越高。'
 return {premium,tolerance,careful,committed,willing,note}
}
