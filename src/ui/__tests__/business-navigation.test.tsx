import React from 'react'
import {act,cleanup,fireEvent,render,screen,within} from '@testing-library/react'
import {afterEach,expect,it} from 'vitest'
import {GameShell} from '@app/game-shell'
import {createGameWorld} from '@application/factories/create-game-world'
import {OPENING_DAY} from '@content/opening-scenarios'
import {useGameStore} from '@ui/state/game-store'

afterEach(cleanup)

for(const engine of [false,true]){
 it('固定主导航与按身份切换业务 '+String(engine),()=>{
   const game=createGameWorld(42,{startDay:OPENING_DAY,stackVersion:2})
   const company=game.createCompany({name:'导航测试',cityId:'san_francisco',startingMarketId:'north_america',openingScenario:'free',engineFounder:engine,organizationRules:true})
   useGameStore.setState({game,locale:'zh-CN',speed:'paused'})
   useGameStore.getState().refresh()
   const {container}=render(<GameShell/>)
   const nav=within(container.querySelector('.masthead-nav') as HTMLElement)
   const links=()=>nav.getAllByRole('button').map(b=>b.textContent)
   expect(links()).toEqual(['企业','业务','市场','财务'])
   fireEvent.click(nav.getByRole('button',{name:'市场'}))
   fireEvent.click(screen.getByRole('button',{name:'引擎采购'}))
   expect(screen.getByText('同行已发布工具')).toBeTruthy()
   expect(screen.queryByTestId('build-engine')).toBeNull()
   fireEvent.click(nav.getByRole('button',{name:'业务'}))
   const selector=screen.getByLabelText('选择业务') as HTMLSelectElement
   expect(Array.from(selector.options).map(o=>o.value)).toEqual(['game','engine','publishing','platform','hardware'])
   const locked=engine?'game':'engine'
   expect(Array.from(selector.options).find(o=>o.value===locked)?.textContent).toContain('待解锁')
   fireEvent.change(selector,{target:{value:locked}})
   expect(screen.getByTestId('business-development')).toBeTruthy()
   expect(screen.getByText(/企业进入扩张期/)).toBeTruthy()
   expect((screen.getByRole('button',{name:engine?'开放商业游戏开发':'开放对外引擎授权'}) as HTMLButtonElement).disabled).toBe(true)
   fireEvent.change(selector,{target:{value:'publishing'}})
   expect(screen.getByText('商业开放条件')).toBeTruthy()
   expect(screen.getByText(/成立发行签约部/)).toBeTruthy()
   expect((screen.getByRole('button',{name:'开放游戏发行'}) as HTMLButtonElement).disabled).toBe(true)
   act(()=>{
     company.organization!.businesses.push(engine?'game':'engine')
     useGameStore.getState().refresh()
   })
   expect(Array.from(selector.options).map(o=>o.value)).toEqual(['game','engine','publishing','platform','hardware'])
   fireEvent.change(selector,{target:{value:engine?'game':'engine'}})
   if(engine)expect(within(container.querySelector('.masthead-subnav') as HTMLElement).getByRole('button',{name:'新建项目'})).toBeTruthy()
   else expect(screen.getByTestId('engine-desk')).toBeTruthy()
   fireEvent.click(nav.getByRole('button',{name:'企业'}))
   expect(screen.getByTestId('organization-desk')).toBeTruthy()
   fireEvent.click(nav.getByRole('button',{name:'业务'}))
   expect((screen.getByLabelText('选择业务') as HTMLSelectElement).value).toBe(engine?'game':'engine')
   expect(links()).toEqual(['企业','业务','市场','财务'])
 })
}
