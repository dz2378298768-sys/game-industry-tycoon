import React from 'react'
import {discovery} from '@content/company-research'

const sketches:Record<string,[string,string]>={
  action:['M4 44L35 13L69 44L103 10L130 37','M21 9h26M55 48h28M91 6h24'],
  shooter:['M5 49Q37 -28 103 41','M0 50H137M92 41h22M103 30v22'],
  adventure:['M7 27H40V10H91V21H125M40 27V44H92V34H125','M4 24h6v6H4zM89 7h6v6h-6zM89 41h6v6h-6zM122 18h6v6h-6zM122 31h6v6h-6z'],
  strategy:['M15 15L57 38L113 15M57 38L73 9L113 15','M9 9h12v12H9zM52 33h10v10H52zM68 4h10v10H68zM107 9h12v12h-12zM97 36l16 10m-16 0l16-10'],
  simulation:['M5 43H34V30H65V20H96V10H130','M9 48H130M19 46v-6M48 46V33M79 46V24M110 46V14'],
  racing:['M8 46C5 8 24 8 61 18S106 50 127 6','M8 54C0 16 14 0 43 6M126 25Q109 56 76 38M6 30h14M115 10l13 8'],
  sports:['M12 15Q65 -1 117 20L127 35','M7 26h12v12H7zM34 18h12v12H34zM63 15h12v12H63zM91 18h12v12H91zM119 26h12v12h-12zM0 47H136'],
  puzzle:['M8 6V45H47V21H70V47H123V9','M20 1v34h15V9h48v25h25V12H96M58 55V30M121 3h6v7h-6z']
}
export const EnginePreview:React.FC<{id:string}>=({id})=>{
 const [path,machine]=sketches[id]??sketches.action!
 return <div className="eng-monitor" key={id}>
  <svg viewBox="0 0 140 56" aria-hidden="true">
    <path d={machine} fill="none" stroke="#ffc379" strokeWidth="2.7"/>
    <path d={path} fill="none" stroke="#92e3c4" strokeWidth="1.7" strokeDasharray="3 2"/>
    <circle r="3.4" fill="#fdf9cf"><animateMotion dur="3s" repeatCount="indefinite" path={path}/></circle>
  </svg><span>模块示意 · {discovery(id)?.feature}</span>
 </div>
}