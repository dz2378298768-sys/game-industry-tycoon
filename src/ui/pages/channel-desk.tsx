import {channelReview} from '@content/business-review'
import {formatMoney} from '@ui/state/game-store'
import {CHANNEL_BUILD_COST_CENTS,CHANNEL_BUILD_DAYS,PARTNER_SHARE,channelLabel,marketChannel} from '@content/distribution'
import {MARKET_PROFILE,isMarketOpen} from '@content/market-inputs'
import regions from '@content/market_regions.json'
import {useGameStore} from '@ui/state/game-store'

/** D-18 发行渠道：在一个地方看清各市场的渠道状态，并决定是否自建。 */
export function ChannelDesk(){
 const store=useGameStore()
 const {company,dayIndex}=store
 if(!company)return <p>公司未找到。</p>
 const starting=company.startingMarketId??''
 const cash=store.financial?.availableCashCents??0
 const studio=!!company.studioEstablished
 return <section className="panel" data-testid="channel-desk">
  <h3>发行渠道</h3>
  <p className="muted">起步市场自带自有渠道。其他市场可以先与当地发行商合作，立即可卖，该市场分成交 {Math.round(PARTNER_SHARE*100)}%；也可以一次性投入 ${(CHANNEL_BUILD_COST_CENTS/100).toLocaleString()} 自建渠道，{CHANNEL_BUILD_DAYS} 天后可用，建成后新作免当地代理费，已发售作品按原约定。按扣退款后的流水估算，仅比较代理费，不含签约发行、平台费及设备费用。</p>
  <table className="data-table">
   <thead><tr><th>市场</th><th>开放</th><th>人口（百万）</th><th>本公司渠道</th><th>动作</th></tr></thead>
   <tbody>
    {regions.map(r=>{
      const open=isMarketOpen(r.id,dayIndex)
      const isStarting=r.id===starting
      const channel=marketChannel(company,r.id,dayIndex)
      const readyDay=channel.buildReadyDay
      const building=readyDay!==undefined&&readyDay>dayIndex
      const review=!isStarting&&open?channelReview(store.products,company.id,r.id,dayIndex):undefined
      const state=isStarting?'自有渠道 · 无代理分成':!open?'尚未开放':channel.ownReady?'自有渠道 · 无代理分成':building?'自建中 · 还剩 '+(readyDay-dayIndex)+' 天（当前可先用当地发行商）':'未建渠道 · 当地发行商分成交 '+Math.round(PARTNER_SHARE*100)+'%'
      return <tr key={r.id} data-testid={'channel-row-'+r.id} data-channel={channel.channel} data-own-ready={channel.ownReady}>
        <td>{r.displayNameZh}{isStarting&&<small className="muted"> · 起步市场</small>}</td>
        <td>{open?(MARKET_PROFILE[r.id]?.launchYear+' 年 · 已开放'):((MARKET_PROFILE[r.id]?.launchYear??'—')+' 年')}</td>
        <td>{MARKET_PROFILE[r.id]?.populationMillions??'—'}</td>
        <td>{state}{review&&<small style={{display:'block'}} data-testid={'channel-review-'+r.id}>
         {channel.ownReady?'累计估省 '+formatMoney(review.saved)+(review.remaining?' · 建设费还差 '+formatMoney(review.remaining):' · 已覆盖建设费'):
          review.cycles?'近 90 天代理费约 '+formatMoney(review.potential)+' · 新作若保持该流水，约 '+review.cycles+' 个季度抵建设费':'暂无可参考的代理流水'}
        </small>}</td>
        <td>{isStarting||!open?<span className="muted">—</span>:channel.ownReady?<span className="muted">✓ {channelLabel('own')}</span>:building?<span className="muted">建设中</span>:!studio?<small>成立工作室后可自建</small>:<button className="btn btn-secondary btn-small" data-testid={'channel-build-'+r.id} disabled={cash<CHANNEL_BUILD_COST_CENTS} onClick={()=>store.buildDistribution(r.id)}>自建渠道 · ${(CHANNEL_BUILD_COST_CENTS/100).toLocaleString()} · {CHANNEL_BUILD_DAYS} 天</button>}</td>
      </tr>
    })}
   </tbody>
  </table>
  {!studio&&<p><small>现在成立工作室，才能自建渠道并把作品带到起步市场之外。</small></p>}
 </section>
}
