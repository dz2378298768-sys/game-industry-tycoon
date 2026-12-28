import React,{useState,useRef} from 'react'
import {createPortal} from 'react-dom'
import {useGameStore,formatMoney as money,formatDay} from '@ui/state/game-store'
import regions from '@content/market_regions.json'
import {proceeds,competition,lineage,unknownShare,pledge,target,stand,scarcity} from '@content/following'
import type {Business} from '@content/organization'
import {getPlatform} from '@content/queries'
import {content} from '@infrastructure/loading/content-loader'
import {targetDevice} from '@content/platform-tech'
import {wordOfMouth,labelsFor} from '@content/product-critics'
import {totals,capacity} from '@content/platform-ecosystem'
import {tradeUnit} from '@content/audience-economy'
import {phaseLabel} from '@content/publishing'
import './following.css'

const name={game:'游戏',engine:'引擎',hardware:'硬件',platform:'平台',publishing:'发行'}
const plans={game:'发售首款游戏后，第 7 天开始观察买家。',engine:'先发布可授权版本，再争取首个采用项目。',hardware:'推出兼容机或发售原创主机，观察供货和开发商选择。',platform:'开设平台并引入内容，比较新用户与回访。',publishing:'签约在研项目或代理已发售作品，检验回款。'}
const terms={game:'结算时买家口碑至少 60',engine:'只算外部工作室真正采用的项目',platform:'期末活跃不能超过服务容量',hardware:'不能持续断货六周',publishing:'已约定的档期不能落空'}
const genre=(id:string)=>content.genres.find(g=>g.id===id)?.displayNameZh??id
const region=(s:string)=>regions.find(r=>r.id===s)?.displayNameZh??s
type Props={focus:Business;product?:string;enter?:(k:Business)=>void;follow?:(id:string)=>void;manage?:()=>void}
export function FollowingDesk({focus,product,enter,manage,follow}:Props){
 const ref=useRef<HTMLDialogElement|null>(null)
 const [open,setOpen]=useState(false)
 const [k,pick]=useState(focus),[id,select]=useState(''),[message,tell]=useState('')
 const s=useGameStore(),{game,company:c,dayIndex:d}=s
 if(!game||!c?.organization)return null
 const o=c.organization
 const change=(b:Business,initial='')=>{pick(b);select(initial);tell('')}
 const button=<button type="button" className="btn btn-secondary" data-testid="open-following" onClick={()=>{s.setSpeed('paused');change(focus,product);setOpen(true)}}>市场与品牌</button>
 if(!open)return button
 const w=game.world,b=c.following,lab=c.engineLab
 const own=w.products.filter(p=>p.companyId===c.id&&p.launchDay<=d).reverse()
 const vs=(o.ventures??[]).filter(v=>v.kind===k).reverse()
 const choices=k==='game'?own.map(p=>[p.id,p.name] as const):k==='engine'?[...new Set(lab?.releases.map(r=>r.deviceId).filter((v):v is string=>!!v))].reverse().map(t=>[t,targetDevice(t,d,c.startingMarketId,c)?.label??t] as const):vs.map(v=>[v.id,v.name] as const)
 const key=choices.find(x=>x[0]===id)?.[0]??choices[0]?.[0]??''
 const v=vs.find(x=>x.id===key),e=v?.community,m=v?.mandate
 const p=own.find(x=>x.id===key),root=p&&lineage(own,p).at(-1)!
 const family=root?own.filter(x=>lineage(own,x).at(-1)?.id===root.id):[]
 const fans=b?.groups.filter(g=>g.root===root?.id).sort((a,b)=>b.last-a.last)??[]

 const rivals=p?competition(w.products,p,d):[]
 const contracts=lab?.deals.filter(x=>x.snapshot?.deviceId===key)??[]
 const used=w.projects.filter(x=>x.companyId!==c.id&&x.technicalPlan?.deviceId===key&&x.phase!=='CANCELLED'&&(k!=='engine'||x.technicalPlan.engine.seller===c.id&&x.technicalPlan.engine.origin==='license'))
 const live=w.products.filter(x=>x.status==='active'&&x.launchDay<=d)
 const catalog=live.filter(x=>key&&(x.technicalPlan?.store===key||x.storefront?.venture===key&&x.storefront.until>=d))
 const expiring=catalog.filter(x=>x.storefront?.venture===key&&x.storefront.until<=d+30)
 const src=m&&w.projects.find(x=>x.id===m.project)
 const t=target(w,c,k,key,d)
 const records=b?.pledges.filter(q=>q.kind===k)??[]
 const running=records.find(q=>!q.result)
 const prior=records.find(q=>q.id===key&&q.due+90>d)
 const rules=c.office?.rules.filter(r=>r.enabled)??[]
 const close=()=>ref.current?.close()
 const cash=(days:number,offset=0)=>proceeds(family,c.id,d-offset,days).studio
 const group=o.businesses.length>1?proceeds(w.products,c.id,d):undefined
 const parent=own.find(x=>x.id===p?.predecessorProductId)
 const changes=p&&parent?labelsFor(p.genreId,p.designOptionIds).filter((_,i)=>p.designOptionIds?.[i]!==parent.designOptionIds?.[i]):[]
 const contribution=(x:typeof p)=>x?proceeds([x],c.id,d).studio:0
 const credit=Object.values(b?.trust??{}).reduce((a,x)=>a+x,0)
 return <>{button}{createPortal(<dialog className="folio307" ref={el=>{ref.current=el;if(el&&!el.open)el.showModal()}} onClose={()=>setOpen(false)}>
 <header><div><small>{c.name}　/　世界 {w.saveSeed}　·　{formatDay(d)}</small><h2>市场与品牌</h2></div>
 <nav>{o.businesses.map(t=><button key={t} aria-pressed={t===k} onClick={()=>change(t)}>{name[t]}</button>)}</nav><button onClick={close}>返回</button></header>
 <main><section>
 <div className="mf-row"><strong>{name[k]}经营</strong>{!!choices.length&&<select aria-label="查看产品" value={key} onChange={ev=>change(k,ev.target.value)}>{choices.map(([i,title])=><option key={i} value={i}>{title}</option>)}</select>}</div>
 {!key&&<p>{plans[k]}</p>}
 {group&&<article><strong>集团游戏交易 · 近 30 天</strong>
 <p>相关作品退款后流水 {money(group.orders)}　·　集团实收 {money(group.studio+group.partner)}</p>
 <small>自研分账 {money(group.studio)} ＋ 外部作品分成 {money(group.partner)}。不含卖硬件、授权费、订阅与经营支出。</small></article>}
 {p&&<>
 <h3>《{root?.name}》系列　·　{family.length} 款</h3>
 <p>系列近 30 天销售净额 <b>{money(cash(30))}</b>　前 30 天 {money(cash(30,30))}　·　所选作品买家口碑 {wordOfMouth(p)??'尚无样本'}</p>
 {parent&&<article>本作{p.technicalPlan?.portFrom?'移植到新设备':changes.length?'改动了「'+changes.join('、')+'」':'沿用上作玩法'}。近 30 天本作实收 {money(contribution(p))}，上作 {money(contribution(parent))}。
 <p>买家口碑 {wordOfMouth(parent)??'—'} → {wordOfMouth(p)??'—'}　·　间隔 {p.launchDay-parent.launchDay} 天。发售时间、定价和对手也会影响结果。</p></article>}
 {!fans.length&&<p>首周及每满 30 天，按实际成交更新。没有成交时不推测买家感受。</p>}
 {fans.map(g=>{
 const [a='',device='']=g.scope.split(':')
 const shares=[unknownShare(g),g.aware,g.trial,g.fan,g.sleep,g.lost]
 return <article key={g.scope}><strong>{g.label} · {region(a)} / {getPlatform(device)?.displayNameZh??device}</strong>
 <div className="mf-bar">{shares.map((v,i)=><i key={i} style={{width:v/100+'%'}}/>)}</div>
 <div className="mf-list">{shares.map((v,i)=><span key={i}><i/>{['未知','听说','尝试','支持','沉睡','流失'][i]} {(v/100).toFixed(1)}%</span>)}</div>
 <small>{formatDay(g.day)}　回流 {(g.returning/100).toFixed(1)}%　转冷 {(g.leaving/100).toFixed(1)}%　{g.periods===1?'首次观察，等待回访':g.trust>.2?'口碑有助下作':g.trust<0?'需要修复口碑':'信任仍在形成'}</small></article>
 })}
 <small>每组是独立的关系分布估算，不能相加。{tradeUnit(p.supportedPlatformIds[0]??'')==='局'?'街机按局观察，重复游玩不等于新增人数。':'成交与退款都会影响判断。'}</small>
 <h3>同类竞争　·　近 90 天仍在售 {rivals.length} 款</h3>
 {rivals.slice(-3).map(r=><p key={r.id}>《{r.name}》 · {w.companies.find(c=>c.id===r.companyId)?.name} · 评分 {r.reviewScore==null?'待评':(r.reviewScore/10).toFixed(1)}</p>)}
 {p.reception&&parent&&<p>{p.reception.loyalty>0?'系列口碑帮助了本作':p.reception.loyalty<0?'前期体验拖累了本作':'系列口碑暂无明显影响'}。{p.reception.repeat===5?'这套设计在前两代用过，短期回归产生了重复感。':p.reception.repeat?'玩法相近，部分老玩家选择观望。':''}</p>}
 <details><summary>历代方案与评价</summary>{family.map(f=><p key={f.id}>{formatDay(f.launchDay)}　{f.name} · {labelsFor(f.genreId,f.designOptionIds).join(' / ')} · 口碑 {wordOfMouth(f)??'—'}</p>)}</details></>}
 {k==='engine'&&key&&<>
 <h3>从授权到上市</h3><p>{contracts.length} 份设备授权　·　{used.length} 个采用项目　·　{used.filter(x=>x.phase==='LAUNCHED').length} 款上市</p>
 {contracts.slice(-8).reverse().map(x=>{
 const work=used.find(z=>z.companyId===x.buyer&&z.technicalPlan?.engine.version===x.version)
 return <article key={x.start+x.buyer}><strong>{x.name} · v{x.version}</strong>　{x.until>d?'剩 '+(x.until-d)+' 天':'已到期'}
 <p>{work?work.name+' / '+phaseLabel[work.phase]:'没有对应版本的在研或上市记录'}　{contracts.some(y=>y.buyer===x.buyer&&y.start>x.start)?'已再次签约':''}</p></article>})}
 <p>同设备潜在客户 {game.engineProspects().filter(x=>!x.live&&x.device?.id===key).length} 家。先核对能力缺口，再决定报价或升级。</p></>}
 {k==='hardware'&&v&&<>
 <h3>{v.console?'原创主机':'兼容机'}　·　累计 {v.units} 台</h3><p>库存 {v.stock} 台　·　{money(v.price)} / 台</p>
 {v.console&&<><p>外部在研 {used.filter(x=>x.phase!=='LAUNCHED').length} 项　·　在售 {live.filter(x=>x.companyId!==c.id&&x.technicalPlan?.deviceId===key).length} 款</p>
 <p>{v.console.released===undefined?'尚未发售':v.stock?'供货正常':'断货 '+scarcity(c,key,d)+' 天'}　{v.console.automatic?'自动补货开启':'连续断货六周会影响新项目选机。'}</p>
 {v.console.feedback.slice(0,5).map((x,i)=><article key={i}>{x.company}　·　{x.reason}</article>)}</>}</>}
 {k==='platform'&&e&&v&&<>
 <h3>活跃 {v.users} / {capacity(e)}　·　付费 {totals(e).paid}</h3>
 <p>本期新增 {e.current.joined}　回访 {e.current.returned}　流失 {e.current.lost}</p>
 {Object.entries(e.regions).map(([r,z])=><article key={r}>{region(r)}　·　活跃 {z.active}　沉睡 {z.accounts-z.active}　付费 {z.paid}
 <p>{(()=>{const local=catalog.filter(p=>(p.launchMarketId??v.region)===r)
 const n=local.filter(p=>expiring.includes(p)).length
 return !local.length?'本地没有在架游戏':local.length+' 款在架 · '+(n===local.length?'一个月内全部到期，请准备接替作品':n+' 款将在一个月内到期')})()}</p></article>)}
 <h3>在架 {catalog.length} 款　·　未来 30 天到期 {expiring.length} 款</h3>
 {expiring.map(x=><p key={x.id}>《{x.name}》 剩 {x.storefront!.until-d} 天</p>)}
 <p>{expiring.length?'先找同类替代，期满后可重新签约。':v.users>=capacity(e)?'容量不足，先扩容再招募。':'关注回访和流失，再决定买量或补内容。'}</p></>}
 {k==='publishing'&&v&&<>
 <h3>{m?'项目投资':'发售后代理'}　·　{v.name}</h3>
 <p>累计分成 {money(v.income)}　·　累计投入 {money(v.cost)}　·　差额 {money(v.income-v.cost)}</p>
 {m&&src&&<><p>{phaseLabel[src.phase]}　·　预付 {money(m.advance)}　·　档期 {formatDay(m.slot)}</p>
 <p>{m.launched!==undefined?'首发同档对手 '+m.rivals+' 款':m.slot<=d?'档期已过，检查是否还能重新排期。':m.slot<src.plannedLaunchDay?'存在错期风险，先检查交付和改档资格。':'计划完工至上市 '+(m.slot-src.plannedLaunchDay)+' 天'}</p>
 {m.events.slice(0,4).map((x,i)=><article key={i}>{x}</article>)}</>}
 {v.games.map(id=><p key={id}>{w.products.find(x=>x.id===id)?.name} · {live.some(x=>x.id===id)?'在售':'已退市'}</p>)}</>}
 {p&&follow&&<button className="mf-primary" onClick={()=>{close();follow(p.id)}}>构思《{p.name}》的下一作 →</button>}
 {enter&&(!p||!follow)&&<button className="mf-primary" onClick={()=>{close();enter(k)}}>进入{name[k]}业务 →</button>}
 </section><aside>
 <h3>企业背书　·　{name[k]}信用 {stand(c,k)}</h3>
 <p>系列自然积累口碑。自愿用企业名义推广，成败会影响以后各业务的背书。普通产品不承担连带影响。</p>
 <small>当前背书对{k==='engine'?'客户报价接受上限':k==='hardware'?'设备需求':'产品触达'}的影响约 {Math.max(-8,Math.min(12,4+credit*.8)).toFixed(1)}%。{credit<0?'旧承诺失信，推广效果减弱。':'成交仍取决于市场选择。'}</small>
 {running?<article><b>{running.name}　剩 {running.due-d} 天</b><p>{running.progress} / {running.goal} {running.unit}　{running.failure??terms[k]}</p></article>:prior?<p>{prior.due+90-d} 天后可再次为该产品背书。</p>:t?<article><b>90 天目标 · {t.goal} {t.unit}</b><p>{terms[k]}。次日生效，同一交易最多采用一项背书。兑现信用加一，失约减一，单业范围 −3 至 +3。</p><button className="mf-primary" data-testid="endorse" onClick={()=>{tell(pledge(w,c,k,key,d)?'已签署，结算日 '+formatDay(d+90):'目前无法签署');s.refresh()}}>为「{t.name}」背书</button></article>:<p>正式运营中的产品可申请背书。</p>}
 <small role="status">{message}</small>
 <details><summary>企业信用 {credit}　·　过往承诺 {records.filter(x=>x.result).length} 次</summary>{records.filter(x=>x.result).map(x=><p key={x.start}>{x.name} · {x.progress}/{x.goal} {x.unit} · {x.result==='met'?'兑现':x.failure??'未达标'}</p>)}</details>
 <h3>同行动向</h3>
 {b?.moves.length?b.moves.slice(0,4).map(x=><p key={x.actor+x.day}>{formatDay(x.day)}　{x.actor} 因{x.why}，从{genre(x.old)}转做{genre(x.chosen)}《{x.project}》。</p>):<p>尚未观察到同行因本公司热销作品而改变立项。</p>}
 {k!=='game'&&<details open={!rules.length}><summary>本地近期在售新作</summary>{live.filter(x=>x.launchMarketId===(v?.region??c.startingMarketId)&&x.companyId!==c.id&&d-x.launchDay<=90).slice(-4).map(x=><p key={x.id}>《{x.name}》 {genre(x.genreId)} · {x.technicalPlan?.deviceLabel??getPlatform(x.supportedPlatformIds[0]??'')?.displayNameZh} · {x.reviewScore==null?'待评':(x.reviewScore/10).toFixed(1)+' 分'}</p>)}{!live.some(x=>x.launchMarketId===(v?.region??c.startingMarketId)&&x.companyId!==c.id&&d-x.launchDay<=90)&&<small>过去 90 天暂无其他厂商的新作在售。</small>}</details>}
 {rules.length>0&&<><h3>公司托管　·　{rules.filter(x=>x.blocked).length} 项受阻</h3>{rules.map(x=><p key={x.kind}><b>{name[x.kind]}</b>　{x.blocked??x.status}</p>)}{manage&&<button onClick={()=>{close();manage()}}>检查人员与部门 →</button>}</>}
 </aside></main></dialog>,document.body)}</>
}