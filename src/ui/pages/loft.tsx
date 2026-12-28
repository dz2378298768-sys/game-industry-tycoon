import React from 'react'
import type {Business} from '@content/organization'
const seq=(n:number)=>Array.from({length:n},(_,i)=>i)
export const tint={game:'#ff935d',engine:'#75dbf1',hardware:'#ffe390',platform:'#70e1bc',publishing:'#ffa5a4'}
const props={game:'ARCADE',engine:'TOOLKIT',hardware:'SYSTEM',platform:'ONLINE',publishing:'PRESS'}
export function Emblem({kind,seed=0}:{kind:Business;seed?:number}){
 const color=tint[kind]
 return <svg viewBox="0 0 120 100" aria-hidden="true">
 <ellipse fill="#09152b" opacity=".55" cx="60" cy="88" rx="49" ry="6"/>
 {kind==='game'||kind==='publishing'?<g transform="translate(20 5) skewY(-3)">
 <path fill="#e1ac74" d="M0 4L8 0H78V84L70 88H0Z"/><path fill="#12243d" d="M1 5H9V87H1Z"/><path fill={color} d="M10 4H78V84H10Z"/>
 <path fill="#362e53" d="M14 8H74V69H14Z"/><circle fill={seed%2?'#f5bb61':'#ff706b'} cx={42+seed%12} cy="36" r="19"/>
 <path d="M14 58L29 36L42 49L56 29L74 57V69H14Z" fill="#182341"/>
 <path d="M22 69L50 46L38 62L59 53L50 69" fill="#64e3c3"/>
 <path stroke="#fff4b2" strokeWidth="3" d="M22 17H59M22 22H42M20 77H46M64 77H69"/>
 {kind==='publishing'&&<g transform="translate(70 9)"><circle r="14" fill="#fada8e"/><path fill="#94333b" d="M0 -10L3 -3L10 -2L5 3L6 10L0 6L-7 10L-5 2L-10 -2L-3 -3Z"/></g>}
 </g>:kind==='hardware'?<g stroke="#12233a" strokeWidth="2">
 <path fill="#b39687" d="M7 49L28 22H111V61L88 82H7Z"/><path fill="#fff0c9" d="M7 49L28 22H111L88 49Z"/><path fill="#db9966" d="M7 49H88V82H7Z"/>
 <path fill="#243955" d="M28 36L32 31H82L78 36ZM7 58H88V71H7Z"/><circle fill="#84ecbf" cx="20" cy="64" r="4"/>
 <g transform="translate(48 69) rotate(-9)"><rect width="62" height="23" rx="6" fill="#fff0c9"/><path d="M10 12H24M17 5V19" strokeWidth="5"/><circle fill="#e84f43" cx="44" cy="14" r="4"/><circle fill="#e84f43" cx="54" cy="9" r="4"/></g></g>:kind==='engine'?
 <g>{[2,1,0].map(i=><g key={i} transform={'translate(0 '+i*19+')'}><path fill="#376079" d="M17 26L60 5L103 26V35L60 56L17 35Z"/><path d="M17 26L60 5L103 26L60 47Z" fill={i===0?'#b4f9ed':color}/><path fill="#163450" d="M31 26L60 12L89 26L60 40Z"/><path fill="#ffbb64" d="M44 26L60 18L76 26L60 34Z"/></g>)}</g>:
 <g stroke={color} strokeWidth="3" fill="#14546a"><circle cx="60" cy="47" r="35"/><ellipse cx="60" cy="47" rx="16" ry="35"/><path fill="none" d="M25 47H95M30 30H90M30 64H90"/><ellipse fill="none" stroke="#ffb573" rx="54" ry="15" cx="60" cy="47" transform="rotate(-28 60 47)"/><circle fill="#fff1c7" cx="95" cy="18" r="6"/></g>}
 </svg>
}

export function Maker({i,modern}:{i:number;modern:boolean}){
 const hair=['#272138','#8d4433','#352944','#663644'][i%4],coat=['#da6547','#459f9f','#eda755','#657bb4'][i%4]
 return <g>
 <ellipse cx="0" cy="77" rx="82" ry="10" fill="#211b35" opacity=".55"/>
 <path fill="#392739" d="M-76 4H71V76H60V18H-65V76H-76Z"/>
 <path fill="#a55c42" d="M-80 0H75V14H-80Z"/><path fill="#f2ae62" d="M-72 -10H68L75 2H-80Z"/>
 <path fill="#634c54" d="M-4 -24H10V-6H21V-2H-18V-6H-4Z"/>
 <rect x={modern?-49:-39} y="-70" width={modern?98:78} height="57" rx={modern?2:6} fill={modern?'#152238':'#f4bc86'}/>
 <rect x={modern?-45:-33} y="-65" width={modern?90:66} height="44" rx="3" fill="#102b44"/>
 {seq(5).map(j=><rect key={j} x="-26" y={-60+j*8} height="3" width={14+(i*11+j*15)%39} fill={j%2?'#67e9c5':'#ffc581'}/>)}
 <rect className="lo-blink" x="12" y="-28" width="6" height="4" fill="#ff9872"/>
 <path fill="#ffe5b6" d="M-23 -6H26L31 1H-27Z"/><path fill="#ea7856" d="M52 -16H65V-2H52Z"/>
 <g className="lo-worker" style={{animationDelay:-i*1.2+'s'}}>
 <path fill={coat} d="M-58 45V3Q-55 -17 -37 -18L-17 -14L4 6L-6 16L-21 7V45Z"/>
 <path fill="#ed9d77" d="M-47 -41H-14V-31L-10 -25H-15V-15H-38V-9H-49Z"/>
 <path fill={hair} d="M-58 -27V-49H-51V-55H-19V-50H-11V-39H-32V-28H-40V-20H-52V-27Z"/>
 <path fill="#182437" d="M-22 -31H-18V-27H-22Z"/><path fill="#f0aa77" d="M-10 3H5V10H-10Z"/></g>
 <path stroke="#1b2035" strokeWidth="7" d="M-39 49V76M-64 76H-15"/>
 <rect x="-69" y="9" width="58" height="48" fill="#273249" rx="9"/><rect x="-63" y="13" width="46" height="33" fill="#404660" rx="6"/>
 </g>
}
export function Loft({kind,stage=0,people=1,year=1980,seed=0}:{kind:Business;stage?:number;people?:number;year?:number;seed?:number}){
 const uid=React.useId().replace(/:/g,''),accent=tint[kind],night=(seed%4===3)
 const chairs=Math.min(3,Math.max(1,people))
 return <svg className="loft" aria-hidden="true" viewBox="0 0 900 400" preserveAspectRatio="xMidYMid slice">
 <defs><linearGradient id={uid} x2="0" y2="1"><stop stopColor={night?'#141944':'#404783'}/><stop offset=".52" stopColor={night?'#544384':'#dc6873'}/><stop offset="1" stopColor={night?'#ed7d80':'#ffcc72'}/></linearGradient>
 <pattern id={uid+'p'} width="17" height="19" patternUnits="userSpaceOnUse"><rect x="4" y="5" width="8" height="6" fill="#ffd89d" opacity=".52"/></pattern></defs>
 <path fill={'url(#'+uid+')'} d="M0 0H900V255H0Z"/>
 <circle cx="565" cy="110" r={night?32:64} fill="#fff1bc"/>
 {seq(32).map(i=><circle key={i} className={i%6?'':'lo-blink'} cx={i*137%900} cy={6+i*i*13%100} r={i%3?1:2} fill="#ffefcb"/>)}
 <path fill="#ffc295" opacity=".65" d="M260 46h115l55 6H224ZM445 83h138l56 5H380ZM520 112h170l32 5H470Z"/>
 {[0,1].map(j=><g key={j}>{seq(23).map(i=>{
 const y=90+((i*37+seed*3)%68)+j*42
 return <g key={i} transform={'translate('+(i*43-j*14)+' '+y+')'}><path fill={j?'#202f51':'#624068'} d="M0 100V0H7V-9H13V-28H15V-9H31V0H41V100Z"/><rect width="39" height="100" fill={'url(#'+uid+'p)'}/></g>
 })}</g>)}
 <g className="lo-train">{seq(4).map(i=><g key={i} transform={'translate('+i*95+' 174)'}><rect width="93" height="23" rx="5" fill="#f1b078"/>{seq(6).map(j=><rect key={j} x={6+j*14} y="4" width="10" height="9" fill="#fff7c3"/>)}</g>)}</g>
 <path fill="#17263e" d="M0 0H900V16H0ZM0 197H900V205H0ZM0 221H900V400H0Z"/>
 {[165,320,475,630,785].map(i=><rect key={i} x={i} width="10" height="232" fill="#14243b"/>)}
 <path fill="#804249" d="M0 240H900V400H0Z"/>
 {seq(10).map(i=><path key={i} fill="#bc6553" d={'M0 '+(244+i*17)+'h900v14H0z'}/>)}
 {seq(9).map(i=><path key={i} stroke="#7b4144" strokeWidth="3" d={'M'+(50+100*i)+' 240l'+(i*32-128)+' 165'}/>)}
 <path fill="#2f283d" d="M0 0H190V266H0ZM752 0H900V266H752Z"/>
 <path stroke="#ab654e" strokeWidth="6" d="M0 87H190M0 171H190M750 108H900M750 190H900"/>
 {seq(10).map(i=><rect key={i} x={23+i*13} y={52-i%4*6} width="11" height={32+i%4*6} fill={i%3===0?accent:i%3===1?'#f5b677':'#4e9896'}/>)}
 <path d="M33 130H145V165H33ZM48 97H160V127H48Z" fill="#ce855b"/><path stroke="#f3c182" strokeWidth="16" d="M95 97v30m-14 3v35"/>
 {seq(stage+1).map(i=><path key={i} fill="#ffc965" transform={'translate('+(766+i*25)+' 68)'} d="M0 0H18L16 14L11 18V30H18V36H0V30H7V18L2 14Z"/>)}
 <path fill="#172341" d="M770 130H884V185H770Z"/>{seq(4).map(i=><path key={i} stroke={i===2?accent:'#4d6475'} strokeWidth="6" d={'M780 '+(140+i*11)+'h88'}/>)}
 <path fill="#1e263b" d="M94 195H194L209 252L196 258L213 352H82L95 255L78 239Z"/>
 <rect x="95" y="200" width="87" height="21" rx="2" fill={accent}/><text x="139" y="215" textAnchor="middle" fill="#12213a" fontSize="14" fontWeight="900">{props[kind]}</text>
 <rect x="97" y="226" width="91" height="75" fill="#0d1830"/>
 <g transform="translate(104 229)"><svg width="78" height="68"><Emblem kind={kind} seed={seed}/></svg></g>
 <path fill={accent} d="M95 305H197L203 318H90Z"/><circle cx="114" cy="300" r="7" fill="#fd6346"/>
 <path d="M0 0H900V17H0ZM257 0V48M703 0V48" stroke="#192336" strokeWidth="5" fill="#192336"/>
 {[257,703].map(i=><g key={i} transform={'translate('+i+' 45)'}><path fill="#ffda77" opacity=".105" d="M-28 12L-128 260H128L28 12Z"/><ellipse cy="13" rx="32" ry="7" fill="#fff5b5"/><path fill="#164658" d="M-37 13L-20 -9H20L37 13Z"/></g>)}
 <path fill="#285062" d="M250 294H710L778 370H206Z"/><path fill="none" stroke="#5a9b99" strokeWidth="3" d="M258 302H700L759 362H222Z"/>
 {seq(chairs).map(i=><g key={i} transform={'translate('+(480+(i-(chairs-1)/2)*175)+' 253)'}><Maker i={i} modern={year>=2000}/></g>)}
 <g transform="translate(797 307)"><path fill="#175461" d="M0 0Q-65 -11 -57 -76Q-12 -78 0 0M0 0Q-30 -100 14 -115Q62 -74 0 0M0 0Q8 -70 61 -61Q57 -7 0 0"/><path fill="#4cb195" d="M0 0L-46 -60L-4 -17L12 -92L7 -15L50 -52Z"/><path fill="#ff925c" d="M-36 -4H36L25 52H-25Z"/><rect x="-40" y="-7" width="80" height="14" fill="#ffcc89"/></g>
 <path fill="#182136" d="M0 380H900V400H0Z"/>
 </svg>
}
