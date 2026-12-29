import type {Product} from '@domain/entities/product'

// Templates may branch. Commercial history follows the whole family in release order.
export function recentOriginals(products:readonly Product[],template?:string,exclude?:string,through=Infinity){
 if(!template)return []
 const index=new Map(products.map(p=>[p.id,p]))
 const selected=index.get(template)
 if(!selected)return []
 const parent=(p:Product)=>p.technicalPlan?.portFrom??p.predecessorProductId
 let root=selected
 const seen=new Set<string>()
 while(!seen.has(root.id)){
  seen.add(root.id)
  const previous=index.get(parent(root)??'')
  if(!previous||previous.companyId!==selected.companyId)break
  root=previous
 }
 const children=new Map<string,Product[]>()
 for(const p of products){
  const id=parent(p)
  if(!id||p.companyId!==selected.companyId||p.id===exclude||p.launchDay>through)continue
  const list=children.get(id)??[]
  list.push(p);children.set(id,list)
 }
 const family=new Set<string>()
 const queue=[root]
 for(const item of queue){
  if(family.has(item.id))continue
  family.add(item.id);queue.push(...(children.get(item.id)??[]))
 }
 return products.filter(p=>p.id!==exclude&&family.has(p.id)&&!p.technicalPlan?.portFrom&&p.launchDay<=through)
   .reverse().sort((x,y)=>y.launchDay-x.launchDay).slice(0,2)
}
