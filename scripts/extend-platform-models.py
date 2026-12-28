"""Extend market pools for reference device families not covered by the old model.
All values below are explicit simulation estimates, not historical shipments."""
from pathlib import Path
import json
root=Path(__file__).resolve().parents[1]/'src/content'
def read(n):return json.loads((root/n).read_text(encoding='utf8'))
def write(n,x):(root/n).write_text(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf8')
specs=[
 ('arcade_3d','Later arcade boards','后期街机机台','arcade',1993,2026,900_000,.3),
 ('handheld_dedicated','Dedicated handhelds','专用掌机','console',1989,2026,35_000_000,.3),
 ('home_console_modern','Modern home consoles','现代家用主机','console',2013,2026,180_000_000,.3),
 ('mobile_current','Modern mobile devices','现代移动设备','mobile',2018,2026,1_300_000_000,.3)]
ids={s[0] for s in specs}
platforms=[x for x in read('platforms.json') if x['id'] not in ids]
market=[x for x in read('platform-market-share.json') if x['platformId'] not in ids]
segment=[x for x in read('platform-segment-share.json') if x['platformId'] not in ids]
regions={'north_america':(1970,.29),'western_europe':(1970,.26),'japan':(1970,.22),'east_asia':(1985,.15),'south_america':(1990,.04),'rest_of_world':(1980,.04)}
seg_years={'arcade_enthusiasts':1970,'home_players':1972,'pc_gamers':1980,'casual_players':1995,'online_gamers':2001,'mobile_gamers':2008}
for id,en,zh,kind,start,end,max_units,fee in specs:
 years=list(range(start,end+1))
 units=[round(max_units*(.22+.78*(y-start)/max(1,end-start))) for y in years]
 activity=[.55 for y in years]
 platforms.append(dict(id=id,displayName=en,displayNameZh=zh,platformType=kind,earliestAvailabilityYear=start,platformFee=fee,
  lifecycle=dict(launchYear=start,peakYear=end,endYear=end,peakUnits=max_units,installBaseUnits=units,activityRate=activity,relativeIndex=[round(u/max_units,6) for u in units],source='model_estimate')))
 for year in years:
  active={k:v for k,(opened,v) in regions.items() if year>=opened}
  total=sum(active.values())
  weights={'home_players':.68,'arcade_enthusiasts':.12,'casual_players':.14,'online_gamers':.06} if kind=='console' else {'arcade_enthusiasts':.8,'casual_players':.2} if kind=='arcade' else {'mobile_gamers':.65,'casual_players':.25,'online_gamers':.10}
  weights={k:v for k,v in weights.items() if year>=seg_years[k]}
  denom=sum(weights.values())
  for region,share in active.items():
   market.append(dict(platformId=id,marketId=region,year=year,share=round(share/total,8)))
   segment.extend(dict(platformId=id,marketId=region,segmentId=k,year=year,share=round(v/denom,8)) for k,v in weights.items())
write('platforms.json',platforms);write('platform-market-share.json',market);write('platform-segment-share.json',segment)
print('model pools',len(platforms),'market rows',len(market),'segment rows',len(segment))
