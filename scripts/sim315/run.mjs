import {spawn} from 'node:child_process'
import {appendFileSync,readFileSync,writeFileSync,existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {dirname,join} from 'node:path'

const dir=dirname(fileURLToPath(import.meta.url))
const out=join(dir,'out')
const results=join(dir,'results.jsonl')
const faults=join(dir,'faults.log')
const progress=join(dir,'progress.log')
const CONCURRENCY=16

const SEEDS=[42,45,123]
const ALL_MODES=['copy','adjust','core','return','theme']

const batches=[]
const add=(variant,family,market,mode,seed)=>batches.push({variant,family,market,mode,seed})
// A. 基准：街机北美全五策略×三世界；主机/PC/日本街机对照（三策略）
for(const mode of ALL_MODES) for(const seed of SEEDS) add('base','arcade','north_america',mode,seed)
for(const mode of ['copy','core','theme']) for(const seed of SEEDS) add('base','console','north_america',mode,seed)
for(const [family,market] of [['pc','north_america'],['arcade','japan']])
  for(const mode of ['copy','core','theme']) for(const seed of [42,45]) add('base',family,market,mode,seed)
// B. 重复压力权重对照（×0.5 / ×2）
for(const variant of ['rep_half','rep_double'])
  for(const mode of ['copy','adjust']) for(const seed of [42,45]) add(variant,'arcade','north_america',mode,seed)
// C. 制作→测试门槛对照（0.75 / 0.95，基准 0.90）
for(const variant of ['thr_075','thr_095'])
  for(const mode of ['copy','core']) for(const seed of [42,45]) add(variant,'arcade','north_america',mode,seed)

// 复用已完成的结果（按 variant|family|market|mode|seed）
const doneKeys=new Set()
if(existsSync(results)){
  for(const line of readFileSync(results,'utf8').split(/\r?\n/)){
    if(!line.trim())continue
    try{const r=JSON.parse(line);doneKeys.add([r.variant,r.family,r.market,r.mode,r.seed].join('|'))}catch{ /* incomplete rows will be retried */ }
  }
}
const todo=batches.filter(b=>!doneKeys.has([b.variant,b.family,b.market,b.mode,b.seed].join('|')))
writeFileSync(progress,'')
writeFileSync(faults,'')
console.log(`matrix=${batches.length} done=${batches.length-todo.length} todo=${todo.length}`)

let next=0,done=0,failed=0
const total=todo.length
const t0=Date.now()
function runBatch(b){
  return new Promise(res=>{
    const child=spawn(process.execPath,[join(out,`long315-${b.variant}.cjs`),b.mode,String(b.seed)],{
      env:{...process.env,SIM_VARIANT:b.variant,SIM_FAMILY:b.family,SIM_MARKET:b.market},
      cwd:dir,
    })
    let buf=''
    child.stdout.on('data',d=>{buf+=d.toString()})
    child.stderr.resume()
    child.on('close',code=>{
      const lines=buf.split(/\r?\n/).filter(Boolean)
      const trials=lines.filter(l=>l.startsWith('TRIAL '))
      const faultLines=lines.filter(l=>l.startsWith('FAULT '))
      for(const l of trials)appendFileSync(results,l.slice(6)+'\n')
      for(const l of faultLines){appendFileSync(faults,l+'\n');failed++}
      if(code!==0&&!faultLines.length){appendFileSync(faults,`EXIT ${code} ${b.variant} ${b.mode} ${b.seed}\n`);failed++}
      done++
      appendFileSync(progress,`${done}/${total} ${b.variant} ${b.family} ${b.market} ${b.mode} ${b.seed} trials=${trials.length} faults=${faultLines.length} elapsed=${Math.round((Date.now()-t0)/1000)}s\n`)
      res()
    })
  })
}
async function worker(){
  while(true){
    const i=next++
    if(i>=total)return
    await runBatch(todo[i])
  }
}
await Promise.all(Array.from({length:CONCURRENCY},worker))
appendFileSync(progress,`DONE total=${total} failed=${failed} elapsed=${Math.round((Date.now()-t0)/1000)}s\n`)
console.log(`DONE total=${total} failed=${failed} elapsed=${Math.round((Date.now()-t0)/1000)}s`)
