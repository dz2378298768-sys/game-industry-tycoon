import React from 'react'
import type {Business} from '@content/organization'
const symbols={
 game:'M3 17l2-10h14l2 10-2 1-4-4H9l-4 4zM7 11h4m-2-2v4m6-1h.1m2-2h.1',
 engine:'M12 2L2 8l10 6 10-6zM2 8v9l10 5 10-5V8M12 14v8M7 5l10 6',
 hardware:'M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3',
 platform:'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0h20M12 2Q3 12 12 22Q21 12 12 2',
 publishing:'M3 9h5l12-6v16l-12-6H3zM6 13l2 7h3l-2-6M16 6v10',
 business:'M2 7h20v13H2zM8 7V4h8v3M2 11l10 3 10-3M12 12v4',
 finance:'M20 8V4L3 7v13h18V8H3m18 4h-6v4h6',
 market:'M3 3v18h18M6 15l5-6 4 3 6-8m-5 0h5v5',
 company:'M3 21V7l12-4v18m0-12h6v12zM7 10h4m-4 4h4m-4 4h4'
}
export function Glyph({kind}:{kind:keyof typeof symbols}){
 return <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round"><path d={symbols[kind]}/></svg>
}
export const dreams={game:'让第一款作品登上街机厅的招牌',engine:'让同行用你的工具创造下一款杰作',hardware:'从一块电路板，到千万玩家的客厅',platform:'把好游戏和等待它们的玩家连起来',publishing:'从无名的样片里，找到下一部畅销作'}
const range=(n:number)=>Array.from({length:n},(_,i)=>i)
export function Atelier({kind}:{kind:Business}){
 const id=React.useId().replace(/:/g,'')
 const url=(key:string)=>'url(#'+id+key+')'
 return <svg className="atelier-art" viewBox="0 0 640 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
 <defs>
 {([['sky','#122445','#68416c','#fa7770','#ffd16e'],['sun','#fffad3','#ffad45'],['wood','#ca6642','#692f40','#211e37'],['glass','#0a1b30','#0e4757']] as const).map(([key,...colors])=><linearGradient key={key} id={id+key} x2="0" y2="1">{colors.map((color,i)=><stop key={color} offset={i/(colors.length-1)} stopColor={color}/>)}</linearGradient>)}
 <pattern id={id+'scan'} width="2" height="3" patternUnits="userSpaceOnUse"><rect width="2" height="1" fill="#09162b" opacity=".25"/></pattern>
 </defs>
 <path fill={url('sky')} d="M0 0H640V160H0z"/>
 <circle cx="211" cy="87" r="65" fill="#ffb473" opacity=".12"/><circle cx="211" cy="87" r="52" fill={url('sun')}/>
 {range(11).map(i=><rect key={i} x="145" y={78+i*6} width="134" height={1+i*.31} fill="#fa8263"/>)}
 <path fill="#ffac91" opacity=".46" d="M9 66l130-5 49 5zm198 5 80-7 21 3 60 5zm104-30 86-3-36 4zM510 61l106-6 24 6z"/>
 {range(36).map(i=><circle key={i} className={i%3?'':'twinkle'} cx={i*79%632} cy={i*i*17%57} r={i%4?.65:1.4} fill="#fff6cb"/>)}
 {[0,1].map(j=><g key={j}>{range(32).map(i=>{
 const y=66+(i*17+j*29)%39+j*22-(i===5?31:0)
 return <g key={i} transform={'translate('+(21*i-j*8)+' '+y+')'}>
 <path d="M0 90V0h4v-4h4v-10h1v10h8v4h5v90" fill={j?'#14243e':'#493354'}/>
 {range(12).map(n=><rect key={n} x={4+n%3*5} y={6+Math.floor(n/3)*7} width="3" height="3" fill={(i+n)%3?'#fda467':'#6bf4d9'} opacity={(i*n+7)%5*.2}/>)}
 </g>})}</g>)}
 <path fill="#111e34" d="M0 138h640v15H0zM116 0h9v145h-9zM286 0h11v145h-11zM566 0h8v145h-8z"/>
 <path fill={url('wood')} d="M0 148h640v52H0z"/><path stroke="#ffad63" d="M0 148h640M0 161h640" opacity=".65"/>
 <ellipse cx="411" cy="173" rx="180" ry="10" fill="#171d35"/>
 <g transform="translate(340 17)" stroke="#171931" strokeWidth="4" strokeLinejoin="round">
 <path fill="#7c4952" d="M0 13L40 0h121l8 115-28 31H0z"/><rect y="10" width="155" height="135" rx="10" fill="#ffce8a"/>
 <rect x="8" y="18" width="139" height="99" rx="15" fill="#a46151"/>
 <rect x="14" y="24" width="127" height="87" rx="13" fill={url('glass')}/>
 <path strokeWidth="7" d="M12 131h44m43 0h42"/><circle cx="88" cy="131" r="4" stroke="none" fill="#09b597"/>
 <g transform="translate(78 67)" stroke="#65ffdd" fill="none" strokeWidth="2" key={kind} className="screen-on">
 {kind==='game'?<g stroke="none" fill="#80ffe4"><path d="M-4-29H4V-18H9V-3H16V4H22V19H13V13H-13V19H-22V4H-16V-3H-9V-18H-4Z"/><path fill="#fa5954" d="M-4-9H4V2H-4zM-5 17H5V25H2V32H-2V25H-5z"/>{[-42,32].map(x=><path key={x} transform={'translate('+x+' -20)'} fill="#ffc464" d="M0 0h4v4h5v8H-5V4h5Z"/>)}</g>:
 kind==='engine'?<>{range(8).map(i=><path key={i} d={`M-54 ${16+i*3}l25 ${-31+i*3} 16 15 22 -29 15 22 11 -9 18 28`} strokeWidth="1.4"/>)}</>:
 kind==='platform'?<><circle r="27"/><ellipse rx="13" ry="27"/><path d="M-27 0H27M-23 14H23M-23-14H23"/><ellipse rx="48" ry="9" stroke="#ffc464" transform="rotate(-25)"/><circle cx="43" cy="-19" r="4" fill="#ffc464"/></>:
 kind==='hardware'?<><path d="M-44 14l10-35H34l10 35-7 8-19-13H-18l-19 13Z"/><path strokeWidth="6" d="M-29-4h18m-9-9V5"/><circle r="5" cx="16" cy="1" fill="#ff6956"/><circle r="5" cx="28" cy="-9" fill="#ffce5a"/></>:
 <>{[-1,0,1].map(i=><g key={i} transform={'translate('+i*24+' '+Math.abs(i)*5+') rotate('+i*14+')'}><rect x="-14" y="-25" width="28" height="45" fill="#15324a"/><path fill="#ffc05c" d="M-9-4l9-14L9-4 0 6zM-8 13H8"/></g>)}</>}
 </g><rect x="14" y="24" width="127" height="87" rx="13" fill={url('scan')} stroke="none"/></g>
 <g stroke="#1a1931" strokeWidth="4" strokeLinejoin="round">
 <path fill="#af6460" d="M315 168h144l20 20v6H288v-6z"/><path fill="#fed698" d="M315 168h144l20 20H288z"/><path strokeDasharray="9 3" d="M319 174h131m-140 7h36m5 0h55m5 0h51"/>
 <path strokeWidth="8" fill="none" d="M146 154l-5-75 62-41"/><path fill="#ee5747" d="M117 160q21-28 58 0zM187 50q8-42 39-16l25 11-62 30z"/>
 <path fill="#ffe993" d="M190 74l60-29q-6 30-60 29"/><path fill="#ffdd75" opacity=".24" stroke="none" d="M190 74l60-29 89 117-119 12z"/>
 <path fill="none" stroke="#ffad78" strokeWidth="7" d="M286 132q28-2 4 18h-6"/><path fill="#f95c44" d="M250 125h40l-5 36h-30z"/><path stroke="#ffe0a0" d="M261 138h16m-16 6h11"/>
 <path fill="#339f91" d="M574 129q-50-13-46-56 32 6 43 39-14-46 12-69 19 29 1 65 9-22 43-31-5 45-53 52z"/><path fill="#ffa462" d="M550 118h54l-7 39h-39z"/>
 {['#e35a4c','#44b9a6','#fcd378'].map((color,i)=><path key={i} fill={color} transform={'translate('+(i%2*7)+' '+(-i*11)+')'} d="M510 171h81v12h-81z"/>)}
 </g></svg>
}
