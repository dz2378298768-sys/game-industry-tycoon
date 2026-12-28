import {paths,planFor,workOf} from '@content/house'
import React from 'react'
import {useGameStore} from '@ui/state/game-store'
import {signatures,proof} from '@content/innovation'
import type {Business} from '@content/organization'
export function Signature({kind,target}:{kind:Business,target:string|undefined}){
 const {company,dayIndex}=useGameStore()
 const x=company?.innovations?.find(i=>i.target===target&&i.business===kind)
 const line=company?.imprints?.lines.find(l=>l.kind===kind)
 const entry=line?.items.find(e=>e.key===(kind==='engine'?target?.split('|')[0]:target))
 const work=company&&workOf(company,kind,kind==='engine'?String(company.engineLab?.releases.length):target)
 const choice=work?.choice??(company&&(!target||kind==='engine'&&!company.engineLab?.releases.length)?planFor(company,kind):undefined)
 const house=choice!==undefined?<span className="edition-badge" style={{backgroundColor:'#245550'}} title={paths[kind][choice]![1]}>{paths[kind][choice]![0]}{work?.met?' ◆':''}</span>:null
 const badge=line&&entry?<span className="edition-badge" style={{backgroundColor:['#93432e','#145753','#24486e','#673c60'][entry.ink??0]}} title={line.name+' · '+entry.mark+' · '+(entry.closed===undefined?'考核中':entry.won?'已达标':'未达标')}>◆ {line.name} · {entry.mark}</span>:null
 if(!x?.prototype)return <>{house}{badge}</>
 const t=x.prototype,[label,desc]=signatures[kind][t.choice]
 const expired=kind==='game'&&t.choice===1&&t.passed!==undefined&&dayIndex-t.passed>45
 const status=expired?'已结束':t.passed!==undefined?'★':t.retired!==undefined?'已结束':x.ready>dayIndex?'研制中':t.progress+'/'+proof[kind][0]
 return <>{house}{badge}<span className="product-signature" title={x.name+' · '+proof[kind][1]+' · '+desc}>{status} {label} · {x.name.length>10?x.name.slice(0,9)+'…':x.name}</span></>
}
