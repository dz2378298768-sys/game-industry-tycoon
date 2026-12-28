import {PublishingDesk} from './publishing-desk'
import {PlatformDesk} from './platform-desk'
import {HardwareDesk} from './console-desk'
import {NetworkDesk} from './network-desk'
import {isSector} from '@content/industry-network'
import {type BusinessDirection} from '@content/business-directions'
import {canOperate,stageNames} from '@content/organization'
import {useGameStore} from '@ui/state/game-store'

export function BusinessDevelopment({direction,go}:{direction:BusinessDirection;go:(route:string,id?:string)=>void}){
 const store=useGameStore()
 const {company,game,locale}=store
 const text=(zh:string,en:string)=>locale==='zh-CN'?zh:en
 if(direction==='publishing'&&canOperate(company,'publishing'))return <PublishingDesk go={go}/>
 if(direction==='platform'&&canOperate(company,'platform'))return <PlatformDesk go={go}/>
 if(direction==='hardware'&&canOperate(company,'hardware'))return <HardwareDesk go={go}/>
 if(isSector(direction))return <NetworkDesk key={direction} kind={direction} go={go}/>
 if(!game||!company||direction!=='game'&&direction!=='engine')return null
 const p=game.organizationProgress()
 const commercial=canOperate(company,direction)
 const isGame=direction==='game'
 const department=isGame?p?.internalGame:p?.internalEngine
 const verified=isGame?!!p?.prototype:p?.engineValidated
 const expansion=!!p&&p.org.stage>=2
 const ready=expansion&&department&&verified&&company.status==='active'&&company.archivedDay===undefined
 const unlock=()=>{
   if(game.unlockBusiness(direction)){store.refresh();go(isGame?'projects':'engine')}
   else store.toast(text('开放条件尚未满足','Requirements are not met'),'error')
 }
 return <article className="folio" data-testid="business-development">
   <header className="issue-head"><div><small>{commercial?text('已开放','Available'):department?text('内部试制阶段','Internal development'):text('待解锁','Locked')}</small><h1>{isGame?text('游戏开发','Game development'):text('引擎开发','Engine development')}</h1><p>{isGame?text('制作并发售游戏，积累作品与受众。','Develop and release games, growing your audience and catalog.'):text('研发可复用工具，向开发商出售使用授权。','Build reusable tools and license them to developers.')}</p></div></header>
   {commercial?<section className="panel"><button className="btn" onClick={()=>go(isGame?'projects':'engine')}>{text('进入业务','Open business')}</button></section>:<section className="panel"><h2>{text('商业开放条件','Commercial requirements')}</h2>
    <ul className="opening-goals">
     <li data-done={expansion}>{text('企业进入扩张期','Reach the expansion stage')}{p&&' · '+stageNames[p.org.stage]}</li>
     <li data-done={!!department}>{isGame?text('成立游戏制作部','Establish a game production department'):text('成立引擎研发部','Establish an engine research department')}</li>
     <li data-done={!!verified}>{isGame?text('内部游戏原型完成测试','Complete and test an internal game prototype'):text('使用自有引擎制作并实际发售游戏','Release a game using your own engine')}</li>
    </ul>
    {!expansion&&p&&<details open><summary>{text('下一阶段晋升要求','Next company stage requirements')}</summary>{p.checks.map(check=><p key={check.label}>{check.ok?'✓':'○'} {check.label}</p>)}</details>}
    {company.status!=='active'&&<p>{text('企业须恢复正常经营后才能申请开放。','Resume normal operations before applying.')}</p>}
    <div className="flex-gap">
     <button className="btn btn-secondary" onClick={()=>go('organization')}>{text('进入企业管理','Open company management')}</button>
     {department&&<button className="btn btn-secondary" onClick={()=>go(isGame?'projects':'engine')}>{isGame?text('进入原型制作','Open prototype projects'):text('进入内部引擎研发','Open internal engine research')}</button>}
     <button className="btn" disabled={!ready} onClick={unlock}>{isGame?text('开放商业游戏开发','Unlock game development'):text('开放对外引擎授权','Unlock engine licensing')}</button>
    </div>
   </section>}
 </article>
}
