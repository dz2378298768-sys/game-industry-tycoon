import {createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {dirname,resolve} from 'node:path'

// 3.15 §7 参数对照十年模拟：构建期只替换单个常量生成对照变体，不改生产源码。
// 用法（在仓库根目录）：node scripts/sim315/build.mjs && node scripts/sim315/run.mjs && node scripts/sim315/analyze.mjs
const dir=dirname(fileURLToPath(import.meta.url))
const repo=resolve(dir,'../..')
const require=createRequire(resolve(repo,'package.json'))
const esbuild=require('esbuild')

const entry=resolve(dir,'long315.ts')
const tsconfig=resolve(repo,'tsconfig.app.json')
const outdir=resolve(dir,'out')

const themes=resolve(repo,'src/content/theme-market.ts').replace(/\\/g,'/')
const tuning=resolve(repo,'src/content/tuning.ts').replace(/\\/g,'/')

const REPEAT_LINE='return {fit,wave,buzz,fatigue,crowd,loyalty,repeat,points:fit+wave+buzz-fatigue-crowd+loyalty-repeat}'
const THRESHOLD_LINE='productionCompletionThreshold: 0.9,'

/** variant -> list of {file, kind, scale|value} */
const variants={
  base:[],
  rep_half:[{file:themes,kind:'repeat',scale:0.5}],
  rep_double:[{file:themes,kind:'repeat',scale:2}],
  thr_075:[{file:tuning,kind:'threshold',value:'0.75'}],
  thr_095:[{file:tuning,kind:'threshold',value:'0.95'}],
}

function patcher(rules){
  return {
    name:'param-patch',
    setup(build){
      build.onLoad({filter:/(theme-market|tuning)\.ts$/},args=>{
        const file=args.path.replace(/\\/g,'/')
        let src=readFileSync(args.path,'utf8')
        for(const rule of rules){
          if(rule.file!==file)continue
          if(rule.kind==='repeat'){
            if(!src.includes(REPEAT_LINE))throw Error('repeat anchor not found in '+args.path)
            src=src.replace(REPEAT_LINE,`const __r=Math.round(repeat*${rule.scale});return {fit,wave,buzz,fatigue,crowd,loyalty,repeat:__r,points:fit+wave+buzz-fatigue-crowd+loyalty-__r}`)
          }else if(rule.kind==='threshold'){
            if(!src.includes(THRESHOLD_LINE))throw Error('threshold anchor not found in '+args.path)
            src=src.replace(THRESHOLD_LINE,`productionCompletionThreshold: ${rule.value},`)
          }
        }
        return {contents:src,loader:'ts'}
      })
    }
  }
}

for(const [name,rules] of Object.entries(variants)){
  await esbuild.build({
    entryPoints:[entry],
    bundle:true,platform:'node',format:'cjs',target:'node20',
    tsconfig,
    outfile:`${outdir}/long315-${name}.cjs`,
    logLevel:'error',
    plugins:rules.length?[patcher(rules)]:[],
  })
  console.log('built',name)
}
