import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {dirname,join} from 'node:path'
const dir=dirname(fileURLToPath(import.meta.url))
const rows=readFileSync(join(dir,'results.jsonl'),'utf8').split(/\r?\n/).filter(Boolean).map(l=>JSON.parse(l))
console.log('records',rows.length)
const q=(arr,p)=>{const a=[...arr].sort((x,y)=>x-y);if(!a.length)return NaN;const i=(a.length-1)*p;const lo=Math.floor(i),hi=Math.ceil(i);return a[lo]+(a[hi]-a[lo])*(i-lo)}
const med=a=>q(a,.5)
const r1=x=>Math.round(x*10)/10
const r2=x=>Math.round(x*100)/100

// 1. 每组（variant, family, market, mode）的中位数
const groups=new Map()
for(const r of rows){
  const key=[r.variant,r.family,r.market,r.mode].join('|')
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push(r)
}
const summary=[]
for(const [key,list] of groups){
  const [variant,family,market,mode]=key.split('|')
  const rels=list.flatMap(r=>r.rel)
  summary.push({variant,family,market,mode,n:list.length,
    net:med(list.map(r=>r.net)),
    y10:med(list.map(r=>r.years[9])),
    y1:med(list.map(r=>r.years[0])),
    y5:med(list.map(r=>r.years[4])),
    rev:med(list.map(r=>r.avgReview)),
    low:med(list.map(r=>r.low)),
    completedMin:Math.min(...list.map(r=>r.completed)),
    active:list.filter(r=>r.status==='active').length,
    repeatShare:r2(rels.filter(x=>x.q>0).length/rels.length),
    sampleMed:med(rels.map(x=>x.m)),
    sampleClear30:r2(rels.filter(x=>x.m>=30).length/rels.length),
  })
}
summary.sort((a,b)=>[a.variant,a.family,a.market,a.mode].join().localeCompare([b.variant,b.family,b.market,b.mode].join()))
console.log('\n== SUMMARY (median) ==')
for(const s of summary)console.log([s.variant,s.family,s.market,s.mode,'n='+s.n,'net='+Math.round(s.net),'y10='+Math.round(s.y10),'y1='+Math.round(s.y1),'rev='+s.rev,'low='+Math.round(s.low),'active='+s.active+'/'+s.n,'repeat='+s.repeatShare,'sampMed='+s.sampleMed,'clear30='+s.sampleClear30].join(' '))

// 2. 样本门槛达标率（按设备/市场，基准）
console.log('\n== SAMPLE GATE (base, all modes, releases pooled) ==')
for(const [family,market] of [['arcade','north_america'],['console','north_america'],['pc','north_america'],['arcade','japan']]){
  const rels=rows.filter(r=>r.variant==='base'&&r.family===family&&r.market===market).flatMap(r=>r.rel)
  if(!rels.length){console.log(family,market,'no data');continue}
  const ms=rels.map(x=>x.m)
  console.log(`${family}/${market}`, 'releases='+rels.length,'median='+med(ms),'p25='+q(ms,.25),'p75='+q(ms,.75),
    '>=15:'+r2(ms.filter(x=>x>=15).length/ms.length),'>=30:'+r2(ms.filter(x=>x>=30).length/ms.length),'>=60:'+r2(ms.filter(x=>x>=60).length/ms.length),
    'min='+Math.min(...ms),'max='+Math.max(...ms))
  for(const mode of ['copy','adjust','core','return','theme']){
    const rr=rels.filter((_,i)=>true)
  }
  // by strategy
  for(const mode of ['copy','adjust','core','return','theme']){
    const rs=rows.filter(r=>r.variant==='base'&&r.family===family&&r.market===market&&r.mode===mode).flatMap(r=>r.rel).map(x=>x.m)
    console.log(`   ${mode} n=${rs.length} med=${med(rs)} >=30:${r2(rs.filter(x=>x>=30).length/rs.length)} >=15:${r2(rs.filter(x=>x>=15).length/rs.length)}`)
  }
}

// 3. 配置间策略对照（base）：各家族/市场五策略 median y10
console.log('\n== STRATEGY CONTRAST (base, median year10 cash $) ==')
for(const [family,market] of [['arcade','north_america'],['console','north_america'],['pc','north_america'],['arcade','japan']]){
  const line=[]
  for(const mode of ['copy','adjust','core','return','theme']){
    const list=rows.filter(r=>r.variant==='base'&&r.family===family&&r.market===market&&r.mode===mode)
    line.push(mode+'='+Math.round(med(list.map(r=>r.years[9]))))
  }
  console.log(family+'/'+market,line.join(' '))
}

// 4. 变体对照（matched seeds & genres）：相对同组 base 的 y10 变化
function matchedDelta(variant,family,market,mode){
  const base=rows.filter(r=>r.variant==='base'&&r.family===family&&r.market===market&&r.mode===mode)
  const varRows=rows.filter(r=>r.variant===variant&&r.family===family&&r.market===market&&r.mode===mode)
  if(!base.length||!varRows.length)return null
  const byKey=new Map(base.map(r=>[r.seed+'|'+r.genre,r]))
  const deltas=[],abs=[],review=[]
  for(const v of varRows){
    const b=byKey.get(v.seed+'|'+v.genre);if(!b)continue
    deltas.push((v.years[9]-b.years[9])/b.years[9]*100)
    abs.push(v.years[9]-b.years[9])
    review.push(v.avgReview-b.avgReview)
  }
  return {n:deltas.length,medPct:med(deltas),meanPct:deltas.reduce((a,b)=>a+b,0)/deltas.length,medAbs:med(abs),medRev:med(review),minPct:Math.min(...deltas),maxPct:Math.max(...deltas)}
}
console.log('\n== VARIANT DELTA vs base (matched seed×genre, year10 cash) ==')
for(const variant of ['rep_half','rep_double','thr_075','thr_095']){
  for(const family of ['arcade','console']){
    for(const mode of (variant.startsWith('rep')?['copy','adjust','theme']:['copy','core','theme'])){
      const d=matchedDelta(variant,family,'north_america',mode)
      if(d)console.log(variant,family,mode,'n='+d.n,'medianΔ%='+r1(d.medPct),'meanΔ%='+r1(d.meanPct),'medianΔ$='+Math.round(d.medAbs),'range=['+r1(d.minPct)+','+r1(d.maxPct)+']','Δrev='+r1(d.medRev))
    }
  }
}

// 5. 写出 CSV
const outLong=join(dir,'runs-315.csv')
const hdr=['variant','family','market','strategy','seed','genre','days','completed','status','net','avgReview','low','y1','y2','y3','y4','y5','y6','y7','y8','y9','y10','rel_w1_med','rel_w1_mean','rel_sample_med','rel_sample_max','rel_repeat_share','rel_clear30','rel_clear15','rel_clear60']
const lines=[hdr.join(',')]
for(const r of rows){
  const rel=r.rel
  const ws=rel.map(x=>x.f),ms=rel.map(x=>x.m),qs=rel.map(x=>x.q)
  lines.push([r.variant,r.family,r.market,r.mode,r.seed,r.genre,r.days,r.completed,r.status,r.net,r.avgReview,Math.round(r.low*100)/100,
    ...r.years,Math.round(med(ws)),Math.round(ws.reduce((a,b)=>a+b,0)/ws.length),med(ms),Math.max(...ms),
    Math.round(qs.filter(x=>x>0).length/qs.length*100)/100,
    Math.round(ms.filter(x=>x>=30).length/ms.length*100)/100,
    Math.round(ms.filter(x=>x>=15).length/ms.length*100)/100,
    Math.round(ms.filter(x=>x>=60).length/ms.length*100)/100].join(','))
}
writeFileSync(outLong,lines.join('\n'))
console.log('\nwrote',outLong,lines.length-1,'rows')

// summary CSV
const sh=['variant','family','market','strategy','n','median_net','median_y10','median_y1','median_rev','median_low','active','repeat_share','sample_med','clear30']
const sl=[sh.join(',')]
for(const s of summary)sl.push([s.variant,s.family,s.market,s.mode,s.n,Math.round(s.net),Math.round(s.y10),Math.round(s.y1),s.rev,Math.round(s.low),s.active,s.repeatShare,s.sampleMed,s.sampleClear30].join(','))
writeFileSync(join(dir,'summary-315.csv'),sl.join('\n'))
console.log('wrote',join(dir,'summary-315.csv'),sl.length-1,'rows')
