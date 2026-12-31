import {tradeCounts,tradeText} from '@content/edition-ledger'
import {tradeUnit} from '@content/audience-economy'
import type { Product } from '@domain/entities/product'
import { themeOf, unitsOf } from '@content/theme-market'
import { getReleaseDesignLabels } from '@content/release-design'
import { content } from '@infrastructure/loading/content-loader'

export function Signals({response:r}:{response:NonNullable<Product['reception']>}) {
  const factors:[string,number][]=[['类型契合',r.fit],['地区风潮',r.wave],['畅销带动',r.buzz],['同题材密集',-r.fatigue],['同类扎堆',-r.crowd],['前作口碑',r.loyalty],['玩法照搬',-r.repeat]]
  return <div className="signal-line">{factors.filter(([,v])=>v!==0).map(([k,v])=><span key={k} className={v>0?'positive':'negative'}>{k} {v>0?'+':''}{v}</span>)}</div>
}

export function Reactions({game:g}:{game:Product}) {
  const r=g.reception
  const theme=themeOf(g.themeId)
  const labels=getReleaseDesignLabels(g.genreId,'zh-CN')
  if (!r || !theme || !labels) return null
  const core=labels.core[g.designOptionIds?.[0]==='core-advanced'?1:0]
  const mechanic=g.designOptionIds?.[3]==='innovation-advanced'?labels.innovation[1]:labels.structure[g.designOptionIds?.[1]==='structure-advanced'?1:0]
  const reaction=r.repeat?'玩了两局就发现，连'+core+'都跟上一部一样。下回能不能换个花样？':
    g.predecessorProductId && r.loyalty>0?'因为喜欢前作才来试的。这回的「'+core+'」配上「'+mechanic+'」，我又想多玩几局了。':
    r.fatigue>=9?'最近刚玩过类似的'+theme.name+'游戏，最想看看「'+core+'」能玩出什么新花样。':
    r.fit?'本来冲着'+theme.name+'来的，结果被「'+mechanic+'」留住了。再来一局！':
    r.wave<0?'这阵子对'+theme.name+'有些腻了。要是「'+core+'」再特别点就好了。':
    '没想到能在'+theme.setting+'玩「'+core+'」。这组合倒挺新鲜。'
  return <section className="reader-letter"><b>玩家来信 · 模拟反馈</b>
    <blockquote>“{reaction}”</blockquote><details><summary>查看影响喜好的因素</summary><Signals response={r}/></details>
  </section>
}

export function Shelf({products,go,busy}:{products:Product[];go:(r:string,id?:string)=>void;busy:boolean}) {
  const counts=new Map(products.map(p=>[p.id,unitsOf(p)]))
  const sorted=[...products].sort((a,b)=>counts.get(b.id)!-counts.get(a.id)!)
  const unit=(g:Product)=>!g.press?'笔（旧版）':tradeUnit(g.supportedPlatformIds[0]??'')
  const games=sorted.sort((a,b)=>unit(a).localeCompare(unit(b)))
  return <section className="folio shelf">
    <header><small>工作室纪念册　/　已发行 {products.length} 款</small>
      {(['份','局'] as const).map(u=>{
        const record=games.filter(g=>g.press&&tradeCounts(g.salesByPeriod)[u]>0).sort((a,b)=>tradeCounts(b.salesByPeriod)[u]-tradeCounts(a.salesByPeriod)[u])[0]
        return record&&<h3 key={u}>{u==='局'?'投币游玩':'买断销量'}纪录　《{record.name}》 · {tradeCounts(record.salesByPeriod)[u].toLocaleString()} {u}</h3>
      })}
    </header>
    {games.map(g=><div className="staff-row" key={g.id}>
      <span><strong>#{games.filter(x=>unit(x)===unit(g)).indexOf(g)+1}</strong>　<b>{g.name}</b>　{themeOf(g.themeId)?.name}{content.genres.find(x=>x.id===g.genreId)?.displayNameZh} · {g.press?tradeText(g.salesByPeriod,unit(g)):counts.get(g.id)!.toLocaleString()+' '+unit(g)}</span>
      <div><button className="folio-link" onClick={()=>go('projectDetail',g.sourceProjectId)}>看报告</button>
      <button className="folio-link" onClick={()=>go('productDetail',g.id)}>作品回顾 · 移植</button>
      {!busy && <button className="btn btn-secondary btn-small" onClick={()=>go('sequel',g.id)}>制作续作</button>}</div>
    </div>)}
  </section>
}
