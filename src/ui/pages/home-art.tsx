import React from 'react'
import {Maker,tint} from './loft'
import type {Business} from '@content/organization'

const range=(n:number)=>Array.from({length:n},(_,i)=>i)
function Bench({kind:k}:{kind:Business}){
 const a=tint[k]
 if(k==='game')return <g>
 <path fill="#1c243d" d="M2 0H117L133 55L118 61L141 122V203H-5V117L9 62H-2Z"/>
 <path fill={a} d="M2 8H111L117 38H1ZM2 114H123L137 134H-2ZM1 146H101V196H1Z"/>
 <path fill="#562e4a" d="M101 143L138 139V197H101Z"/>
 <path fill="#101b32" d="M12 47H100V108H12ZM34 153H74V179H34Z"/>
 <path fill="#7e4e80" d="M18 53H94V102H18Z"/><circle fill="#ffc579" cx="59" cy="77" r="18"/>
 <path d="M18 87L31 80L46 94L73 70L94 89V102H18Z" fill="#1c2848"/>
 <path className="hh-ship" fill="#9effec" d="M39 85V70L59 78Z"/>
 <path stroke="#1c243d" strokeWidth="4" d="M29 124V107M20 19H89M29 26H97"/>
 <circle cx="29" cy="109" r="7" fill="#ff554c"/><circle cx="76" cy="124" r="5" fill="#f4344a"/><circle cx="89" cy="120" r="5" fill="#fff4cf"/>
 </g>
 return <g>
 <path fill="#623c45" d="M-12 112H150V200H-12Z"/><path fill="#f2a762" d="M-18 104H155V120H-18Z"/>
 {range(3).map(i=><g key={i} transform={'translate(-6 '+(126+i*23)+')'}><rect width="148" height="20" fill="#ae6250"/><rect x="62" y="4" width="23" height="5" fill="#ffe2a7"/></g>)}
 {k==='engine'?range(2).map(j=><g key={j} transform={'translate('+j*75+' 0)'}><rect width="69" height="104" rx="5" fill="#162137"/>
 {range(5).map(i=><g key={i} transform={'translate(5 '+(5+i*20)+')'}><rect width="59" height="16" fill="#435072"/><path stroke="#98b4bd" strokeWidth="3" d="M6 5H34M6 10H22"/><circle className={i%2?'lo-blink':''} cx="50" cy="8" r="3" fill={a}/></g>)}</g>):k==='publishing'?<g>
 <path fill="#dd8f5c" d="M-4 50H79V104H-4ZM83 30H147V104H83Z"/><path stroke="#ffe0a0" strokeWidth="12" d="M36 50V104M113 30V104"/>
 {range(6).map(i=><g key={i} transform={'translate('+(i%2*6)+' '+(40-i*8)+')'}><rect width="67" height="8" fill={i%2?a:'#c54952'}/><rect x="9" y="1" width="47" height="4" fill="#fff2ca"/></g>)}</g>:<g>
 <rect x="4" y="13" width="138" height="91" rx="9" fill="#f1b883"/><rect x="11" y="19" width="102" height="77" rx="7" fill="#142139"/>
 <circle cx="128" cy="40" r="8" fill="#4e3742"/><circle cx="128" cy="62" r="8" fill="#4e3742"/>
 {k==='hardware'?<><path stroke={a} strokeWidth="3" fill="none" d="M15 61H30L35 44L45 80L52 35L63 78L69 54H107"/><path fill="#22293d" d="M48 83H134V108H48Z"/><path fill="#ede1bd" d="M45 85L54 73H132L138 85Z"/><path stroke="#68465b" strokeWidth="4" d="M68 79H110"/></>:<g fill="none" stroke={a} strokeWidth="2"><circle r="30" cx="62" cy="57"/><ellipse cx="62" cy="57" rx="14" ry="30"/><path d="M32 57H92M37 42H87M37 72H87"/><circle className="lo-blink" r="5" fill="#ffd467" cx="48" cy="42"/></g>}</g>}
 </g>
}
export function StudioView({kind,stage,people,year,month,day}:{kind:Business;stage:number;people:number;year:number;month:number;day:number}){
 const n=day%7===0||day%7===6
 const a=tint[kind],id=React.useId().replace(/:/g,''),crew=Math.min(3,Math.max(1,people))
 return <svg viewBox="0 0 900 450" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
 <defs>
 <linearGradient id={id} x2="0" y2="1">
 <stop stopColor={n?'#101737':'#393768'}/><stop offset=".5" stopColor={n?'#464389':month<4?'#af668b':'#fa8067'}/><stop offset="1" stopColor={n?'#8b6393':'#ffd68b'}/>
 </linearGradient>
 <pattern id={id+'lights'} width="18" height="22" patternUnits="userSpaceOnUse"><rect width="8" height="9" x="3" y="5" fill="#ffdb9d" opacity={n?'.88':'.45'}/></pattern>
 </defs>
 <rect width="900" height="275" fill={'url(#'+id+')'}/>
 <circle cx="565" cy="142" r={n?32:72} fill="#fff0be"/>
 {range(25).map(i=><circle key={i} className={i%4?'':'lo-blink'} cx={i*171%900} cy={12+i*i*27%94} r="1.6" fill="#ffefd4"/>)}
 <path fill="#ffead1" opacity=".5" d="M239 96H359L389 102H192ZM501 123H690L721 129H465ZM421 163H579L603 168H394Z"/>
 {[0,1].map(j=><g key={j}>{range(23).map(i=>{
 const y=115+((i*71+year)%76)+j*54
 return <g key={i} transform={'translate('+(i*43-j*16)+' '+y+')'}><path fill={j?'#1b2848':n?'#393364':'#784566'} d="M0 156V0H7V-9H13V-28H15V-9H31V0H41V156Z"/><rect width="39" height="156" fill={'url(#'+id+'lights)'}/></g>
 })}</g>)}
 <g className="lo-train">{range(4).map(i=><g key={i} transform={'translate('+i*96+' 222)'}><rect width="94" height="24" rx="5" fill="#da6754"/>{range(6).map(j=><rect key={j} x={5+j*14} y="4" width="11" height="9" fill="#fff6bb"/>)}</g>)}</g>
 <path fill="#192338" d="M0 0H900V19H0ZM0 243H900V280H0ZM0 0H155V304H0ZM734 0H900V304H734Z"/>
 {[155,295,437,582,727].map(x=><rect key={x} x={x} width="9" height="260" fill="#192338"/>)}
 <path fill="#563445" d="M0 279H900V450H0Z"/>
 {range(9).map(i=><rect key={i} y={282+20*i} width="900" height="17" fill={i%2?'#af604b':'#bd6b50'}/>)}
 {range(11).map(i=><path key={i} stroke="#723d42" strokeWidth="3" d={'M'+i*90+' 280l'+(i-5)*31+' 175'}/>)}
 <path fill="#2d2639" d="M0 0H150V293H0ZM742 0H900V296H742Z"/>
 {[0,746].map(x=><g key={x} transform={'translate('+x+' 0)'}>
 {[92,166,237].map(y=><g key={y}>{range(8).map(i=><rect key={i} x={14+i*16} y={y-35-i%3*8} width="13" height={35+i%3*8} fill={['#f39161','#437084',a,'#945154'][(x+y+i)%4]}/>)}
 <rect y={y} width="154" height="9" fill="#b46246"/></g>)}</g>)}
 <path fill="#1b354d" stroke="#399398" strokeWidth="4" d="M247 323H683L751 423H173Z"/>
 <path stroke="#446677" fill="none" strokeWidth="3" d="M258 331H674L732 413H193Z"/>
 {[242,664].map(x=><g key={x} transform={'translate('+x+' 64)'}><path stroke="#15233a" strokeWidth="5" d="M0 -64V0"/><path fill="#ffdf88" opacity=".12" d="M-36 12L-126 283H126L36 12Z"/><ellipse cy="13" rx="36" ry="8" fill="#fff1a6"/><path fill="#155266" d="M-43 13L-21 -12H21L43 13Z"/></g>)}
 <g transform="translate(42 183)"><Bench kind={kind}/></g>
 {range(crew).map(i=><g key={i} transform={'translate('+(455+(i-(crew-1)/2)*171)+' 296)'}><Maker i={i} modern={year>=2000}/></g>)}
 <g transform="translate(808 323)">
 <path fill="#176169" d="M0 0Q-75 -11 -74 -96Q-21 -98 0 0M0 0Q-31 -122 11 -139Q62 -74 0 0M0 0Q12 -87 67 -79Q57 -7 0 0"/>
 <path fill="#69ba87" d="M0 0L-60 -79L-7 -19L10 -113L6 -18L52 -65Z"/>
 <path fill="#d66a47" d="M-38 0H38L25 58H-25Z"/><rect x="-42" y="-6" width="84" height="16" fill="#ffb86f"/></g>
 {stage>=1&&<g transform="translate(205 315)"><rect width="51" height="56" fill="#edbd85"/><path stroke="#8d5147" strokeWidth="6" d="M7 10H44M7 22H44M7 34H44"/></g>}
 {stage>=3&&<g transform="translate(638 398)"><path fill="#402945" d="M0 0H191V45H0Z"/><path fill="#e0a55f" d="M-5 0L8 -15H184L198 0Z"/>{range(stage).map(i=><rect key={i} x={18+37*i} y="-33" width="28" height="25" fill={i%2?a:'#e87654'}/>)}</g>}
 </svg>
}
