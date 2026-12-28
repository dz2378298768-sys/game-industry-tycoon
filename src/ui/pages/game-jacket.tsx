import {origin} from '@content/company-research'
import {signature} from '@content/creative-direction'
import { themes, themeOf } from '@content/theme-market'
import { defaultDesignOptions, getReleaseDesignLabels } from '@content/release-design'
import { content } from '@infrastructure/loading/content-loader'

const art:Record<string,[string,string,string,string[]]>={
  robots:['钢铁回旋','action','#c13324',[
    '  y       y  ','  w   y   w  ',' wwrwwywwrww ',' wrrrrrrrrrw ',' wrnnnnnnnrw ',' wnyyynyyynw ','  rnnnnnnnr  ','  wwrwwwrww  ','   wrnnnrw   ',' ww wnnnw ww ','rwwr www rwwr']],
  space:['星海哨兵','shooter','#42439c',[
    '      y      ','      w      ','     www     ','     wrw     ','  y  ryr  y  ','  w wryrw w  ',' ww ww ww ww ','wwwwwr rwwwww','wrnnww ww nnw','   yr   ry   ','    y   y    ']],
  street:['午夜弯道','racing','#14657a',[
    '     rrr     ','   rrrrrrr   ','  rwwwwwwwr  ','  rwnnnnnwr  ',' rnnnnnnnnnr ','rrrrrrrrrrrrr','ryyrrrrrrryyr','ryywnnnnnwyyr','rrrrrrrrrrrrr',' www     www ',' nn       nn ']],
  ruins:['石门之谜','puzzle','#97612a',[
    '      y      ','     ywy     ','    yyyy y   ','   rrrrrrr   ','  yyyyyyyyy  ','  ynnwwwnny  ','  ynnwrwnny  ','  ynnwrwnny  ',' yynnnnnnnyy ','wwwwwwwwwwwww','rrrrrrrrrrrrr']],
  ocean:['深蓝航线','simulation','#126c7a',[
    '       www   ','       w     ','     wwww    ','     rrrr    ','w  yyyyyyyy  ','wwyywnywnyyyr','wwyywnywnyyyr','w  yyyyyyyy  ','    rrrrrr   ',' ww       ww ','       ww    ']],
  west:['日落快车','action','#a64924',[
    '    w   w    ','     w w     ','     yyy     ','   yyyyyyy   ','   yrrrrry   ',' wwwwwwwwwww ','    wnnnw    ','    ywnwy    ','    rrrrr    ','  yy rrr yy  ',' yyyy r yyyy ']],
  animals:['森林杯','sports','#297056',[
    '  ww     ww  ','  wyw   wyw  ','  wyywwwyyw  ',' wwwyyyyywww ',' wynyynyynyw ',' wynyynyynyw ','  yywwwwwyy  ','  wwwnnnwww  ','   wwwwwww   ','   rryyyrr   ','  rrrrrrrrr  ']],
  mystery:['熄灯之后','adventure','#663975',[
    '     wwww    ','    wyyyyw   ','   wyynnyyw  ','   wynwwnyw  ','   wyynnyyw  ','    wyyyyw   ','    rwwww    ','   rr        ','  rr         ',' rr          ','rr           ']],
}
const colors:Record<string,string>={y:'#ffca50',w:'#fff2d4',r:'#fc6549',n:'#0c1e38'}
export function Jacket({id,title}:{id?:string|undefined;title:string}) {
  const [, ,bg,lines]=art[origin(id??'')]??art.robots!
  return <div className="jacket" style={{backgroundColor:bg}} aria-hidden="true">
    <svg viewBox="0 0 48 24" shapeRendering="crispEdges">
      <circle cx="24" cy="12" r="10" fill="#101f38"/>
      {[0,1,2,3,4,5].map(i=><path key={i} stroke="#ffe9ae" opacity=".45" strokeWidth=".38" d={'M0 '+(i*2+8)+' H12 M36 '+(i*2+8)+' H48'}/>)}
      {lines.map((line,y)=>[...line].map((c,x)=>colors[c] && <rect key={y*20+x} x={x+18} y={y+7} width="1" height="1" fill={colors[c]} />))}
    </svg><b>{title}</b>
  </div>
}
const advancedTitles:Record<string,string>={scrap:'沙海重装',cyber:'霓虹信使',orbit:'轨道边境',wild:'最后的山谷',clock:'明日重来',abyss:'鲸背之城',myth:'群星之门',steam:'铁轨要塞'}
export function ideaFor(id:string):[string,string,string,string[]]{
  const [title,genre,bg,lines]=art[origin(id)]??art.robots!
  return [advancedTitles[id]??title,genre,bg,lines]
}
export function nextIdeas(count:number){
  const order=['robots','street','space','animals','mystery','ocean','ruins','west']
  return [0,1,2].map(i=>order[(count*3+i)%order.length]!)
}
export function revised(genre:string,old?:string[]) {
  const ids=signature(genre)
  if(ids.join()!==old?.join())return ids
  return defaultDesignOptions().map((v,i)=>i===3?'innovation-advanced':v)
}
export function brief(genre:string,themeId:string,options:string[]){
  const name=content.genres.find(g=>g.id===genre)?.displayNameZh??''
  const d=getReleaseDesignLabels(genre,'zh-CN')
  const theme=themeOf(themeId)??themes[0]!
  const core=d?.core[options[0]==='core-advanced'?1:0]
  const hook=options[3]==='innovation-advanced'?d?.innovation[1]:d?.structure[options[1]==='structure-advanced'?1:0]
  return {label:theme.name+' · '+name,core,hook,setting:theme.setting}
}
