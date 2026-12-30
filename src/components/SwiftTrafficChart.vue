<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18n } from '../i18n/index.js'
import { formatTraffic, niceTrafficMax, trafficPath, trafficTicks } from '../lib/trafficChart.js'

const props=defineProps({history:Object,updated:Number})
const {t,locale}=useI18n()
const tr=(key,params)=>t('swiftTraffic.'+key,params)
const hours=ref(1), hovered=ref(null), box=ref(null), width=ref(900), mode=ref('both'), hidden=ref([])
let observer
onMounted(()=>{
    if(!box.value)return
    const measure=()=>{width.value=Math.max(200,box.value.clientWidth||900)}
    measure()
    if(typeof ResizeObserver!=='undefined'){observer=new ResizeObserver(measure);observer.observe(box.value)}
})
onUnmounted(()=>observer?.disconnect())
const end=computed(()=>Math.floor(props.updated||Date.now()/1000))
const rangeStart=computed(()=>end.value-hours.value*3600)
const intervals=computed(()=>{
    const raw=Array.isArray(props.history?.intervals)?props.history.intervals:[]
    return raw.filter(p=>p&&[p.start,p.end,p.up,p.down].every(Number.isFinite)&&p.start>=rangeStart.value&&p.end<=end.value&&p.end>p.start&&p.up>=0&&p.down>=0).sort((a,b)=>a.end-b.end)
})
const start=rangeStart
const points=computed(()=>{
    let up=0,down=0,last=null
    return intervals.value.map(p=>{
        up+=p.up;down+=p.down
        const point={...p,ur:p.up/(p.end-p.start),dr:p.down/(p.end-p.start),uc:up,dc:down,gap:last!==null&&last!==p.start}
        last=p.end
        return point
    })
})
const sums=computed(()=>points.value.at(-1)||{uc:0,dc:0})
const coverage=computed(()=>Math.round(intervals.value.reduce((n,p)=>n+p.end-p.start,0)/60))
const plotHeight=computed(()=>width.value<500?172:192)
const svgHeight=computed(()=>plotHeight.value+48)
const top=12,bottom=computed(()=>plotHeight.value+top)
const left=computed(()=>width.value<500?51:69)
const right=computed(()=>width.value-(width.value<500?50:67))
const rateMax=computed(()=>niceTrafficMax(Math.max(1000,...points.value.map(p=>Math.max(p.ur,p.dr)))))
const totalMax=computed(()=>niceTrafficMax(Math.max(1000,sums.value.uc,sums.value.dc)))
const x=time=>left.value+(right.value-left.value)*Math.max(0,Math.min(1,(time-start.value)/Math.max(1,end.value-start.value)))
const y=(v,max)=>bottom.value-plotHeight.value*v/max
const labels={ur:'uploadRate',dr:'downloadRate',uc:'uploadTotal',dc:'downloadTotal'}
const colors={ur:'#14a36f',dr:'#1687ef',uc:'#14a36f',dc:'#1687ef'}
const isRate=k=>k.endsWith('r')
const available=computed(()=>Object.keys(colors).filter(k=>mode.value==='both'||(mode.value==='rate'?isRate(k):!isRate(k))))
const visible=computed(()=>available.value.filter(k=>!hidden.value.includes(k)))
const toggle=k=>{
    hidden.value=hidden.value.includes(k)?hidden.value.filter(v=>v!==k):[...hidden.value,k]
}
const series=computed(()=>visible.value.map(k=>{
    const max=isRate(k)?rateMax.value:totalMax.value
    const segments=[]
    for(const p of points.value){
        if(p.gap||!segments.length)segments.push([])
        segments.at(-1).push(p)
    }
    return {key:k,color:colors[k],dashed:!isRate(k),paths:segments.map(seg=>{
        const path=trafficPath(seg.map(p=>[x(p.end),y(p[k],max)]),isRate(k))
        return {path,area:seg.length>1?path+' L'+x(seg.at(-1).end).toFixed(2)+','+bottom.value+' L'+x(seg[0].end).toFixed(2)+','+bottom.value+' Z':'',one:seg.length===1?seg[0]:null}
    })}
}))
const missingWidth=computed(()=>points.value.length?x(points.value[0].start)-left.value:0)
const ticks=computed(()=>trafficTicks(start.value,end.value,right.value-left.value))
const timeFmt=(time,options)=>new Intl.DateTimeFormat(locale.value,{...options,hourCycle:'h23',timeZone:'Asia/Shanghai'}).format(time*1000)
const tickLabel=time=>{
    const seconds=end.value-start.value<300
    return timeFmt(time,{...(end.value-start.value>=86400?{month:'numeric',day:'numeric'}:{}),hour:'2-digit',minute:'2-digit',...(seconds?{second:'2-digit'}:{})})
}
const fullTime=time=>timeFmt(time,{year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'})
const metric=(v,rate=false,precision=2)=>formatTraffic(v,rate,precision,locale.value)
const closest=time=>points.value.reduce((a,b)=>Math.abs(b.end-time)<Math.abs(a.end-time)?b:a)
const pick=e=>{
    if(!points.value.length||!visible.value.length)return
    const bounds=e.currentTarget.getBoundingClientRect()
    const px=(e.clientX-bounds.left)*width.value/bounds.width,py=(e.clientY-bounds.top)*svgHeight.value/bounds.height
    if(px<left.value||px>right.value||py<top||py>bottom.value){hovered.value=null;return}
    const time=start.value+(px-left.value)/(right.value-left.value)*(end.value-start.value)
    if(time<points.value[0].start){hovered.value=null;return}
    const best=closest(time)
    const tolerance=Math.max(best.end-best.start,(end.value-start.value)/Math.max(1,right.value-left.value)*8)
    hovered.value=Math.abs(best.end-time)<=tolerance?best:null
}
const tooltipWidth=computed(()=>Math.min(238,width.value-12))
const tooltipLeft=computed(()=>{
    if(!hovered.value)return 0
    const pos=x(hovered.value.end)
    return Math.max(6,Math.min(width.value-tooltipWidth.value-6,pos>width.value/2?pos-tooltipWidth.value-12:pos+12))
})
const keyboard=e=>{
    if(e.key==='Escape'){hovered.value=null;return}
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key)||!points.value.length)return
    e.preventDefault()
    const index=hovered.value?points.value.findIndex(p=>p.end===hovered.value.end):-1
    const next=e.key==='Home'?0:e.key==='End'?points.value.length-1:index<0?points.value.length-1:Math.max(0,Math.min(points.value.length-1,index+(e.key==='ArrowLeft'?-1:1)))
    hovered.value=points.value[next]
}
const selectRange=n=>{hours.value=n;hovered.value=null}
watch(mode,()=>{hovered.value=null;hidden.value=[]})
watch(points,ps=>{if(hovered.value)hovered.value=ps.find(p=>p.end===hovered.value.end)||null})
</script>

<template>
<section class="bg-white/90 dark:bg-gray-900/80 misub-radius-lg border border-gray-100/80 dark:border-white/10 shadow-sm p-4 sm:p-5" data-testid="swift-traffic-chart">
    <div class="flex flex-wrap items-start justify-between gap-3">
        <div>
            <h2 class="text-lg font-semibold text-gray-900 dark:text-white">{{ tr('title',{hours}) }}</h2>
            <p class="mt-1 text-xs text-gray-500 dark:text-gray-400">{{ tr('subtitle') }}</p>
        </div>
        <div class="flex flex-wrap gap-2 items-center">
            <div class="sc-ranges flex gap-0.5 rounded-xl bg-gray-100 dark:bg-white/10 p-1" role="group" :style="{'--range':[1,6,24,72].indexOf(hours)}" :aria-label="tr('range')">
                <button v-for="n in [1,6,24,72]" :key="n" type="button" :aria-pressed="hours===n" @click="selectRange(n)" :class="hours===n?'text-primary-600 dark:text-primary-400 font-semibold':'text-gray-500 hover:text-gray-900 dark:hover:text-white'" class="text-xs px-2.5 sm:px-3 py-1.5 rounded-lg transition-colors focus-visible:ring-2 focus-visible:ring-primary-500/40">{{ n }}h</button>
            </div>
            <select v-model="mode" :aria-label="tr('mode')" class="rounded-xl border border-gray-200 dark:border-white/10 bg-transparent text-xs px-2.5 py-2"><option value="both">{{ tr('both') }}</option><option value="rate">{{ tr('rate') }}</option><option value="total">{{ tr('total') }}</option></select>
        </div>
    </div>
    <div class="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-1 sm:gap-x-2" role="group" :aria-label="tr('legend')">
            <button v-for="k in available" :key="k" type="button" :data-series="k" :aria-pressed="visible.includes(k)" @click="toggle(k)" class="inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-medium transition-colors hover:bg-gray-100 dark:hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-primary-500/40" :class="visible.includes(k)?'text-gray-700 dark:text-gray-200':'text-gray-400 line-through opacity-60'">
                <i v-if="isRate(k)" class="w-2.5 h-2.5 rounded-full shrink-0" :style="{background:colors[k]}"></i>
                <i v-else class="w-4 border-t-[2px] border-dashed shrink-0" :style="{borderColor:colors[k]}"></i>{{ tr(labels[k]) }}
            </button>
        </div>
        <div v-if="points.length" class="flex flex-wrap gap-2.5 text-xs tabular-nums text-gray-600 dark:text-gray-300">
            <span class="font-medium text-emerald-600 dark:text-emerald-400">↑ {{ metric(sums.uc) }}</span><span class="font-medium text-blue-600 dark:text-blue-400">↓ {{ metric(sums.dc) }}</span>
        </div>
    </div>
    <div ref="box" data-testid="traffic-plot" class="relative mt-4 min-w-0">
        <svg :viewBox="'0 0 '+width+' '+svgHeight" width="100%" :height="svgHeight" class="block select-none text-gray-400 dark:text-gray-500 outline-none focus-visible:ring-2 focus-visible:ring-primary-500/30 rounded-lg" role="img" tabindex="0" :aria-label="tr('chartAria')" @pointermove="pick" @pointerdown="pick" @pointerleave="e=>{if(e.pointerType!=='touch')hovered=null}" @keydown="keyboard" @blur="hovered=null">
            <defs>
                <linearGradient id="swift-upload-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#14a36f" stop-opacity=".16"/><stop offset="100%" stop-color="#14a36f" stop-opacity=".015"/></linearGradient>
                <linearGradient id="swift-download-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#1687ef" stop-opacity=".17"/><stop offset="100%" stop-color="#1687ef" stop-opacity=".015"/></linearGradient>
            </defs>
            <g v-if="missingWidth>2" data-testid="unmeasured">
                <rect :x="left" :y="top" :width="missingWidth" :height="plotHeight" fill="currentColor" opacity=".055"/>
                <text v-if="missingWidth>105" :x="left+missingWidth/2" :y="top+plotHeight*.39" text-anchor="middle" fill="currentColor" font-size="12">{{ tr('unmeasured') }}</text>
            </g>
            <g v-for="n in [0,1,2,3,4]" :key="n">
                <line :x1="left" :x2="right" :y1="top+plotHeight*n/4" :y2="top+plotHeight*n/4" stroke="currentColor" :stroke-opacity="n===4?.38:.13" stroke-width="1"/>
                <text v-if="mode!=='total'" :x="left-7" :y="top+plotHeight*n/4+4" text-anchor="end" :font-size="width<500?9:11" fill="currentColor">{{ metric(rateMax*(1-n/4),true,1) }}</text>
                <text v-if="mode!=='rate'" :x="right+7" :y="top+plotHeight*n/4+4" :font-size="width<500?9:11" fill="currentColor">{{ metric(totalMax*(1-n/4),false,1) }}</text>
            </g>
            <g v-for="tick in ticks" :key="tick">
                <line :x1="x(tick)" :x2="x(tick)" :y1="bottom" :y2="bottom+4" stroke="currentColor" stroke-opacity=".55"/>
                <text :x="x(tick)" :y="bottom+20" :text-anchor="x(tick)<left+15?'start':x(tick)>right-15?'end':'middle'" :font-size="width<500?9:11" fill="currentColor">{{ tickLabel(tick) }}</text>
            </g>
            <template v-for="s in series" :key="s.key+hours+mode">
                <template v-for="(segment,i) in s.paths" :key="i">
                    <path v-if="!s.dashed && segment.area" :d="segment.area" :fill="s.key==='ur'?'url(#swift-upload-fill)':'url(#swift-download-fill)'" stroke="none"/>
                    <path :data-curve="s.key" :d="segment.path" fill="none" :stroke="s.color" :stroke-width="s.dashed?1.4:2.1" :stroke-dasharray="s.dashed?'5 4':null" stroke-linejoin="round" stroke-linecap="round"/>
                    <circle v-if="segment.one" :cx="x(segment.one.end)" :cy="y(segment.one[s.key],s.dashed?totalMax:rateMax)" r="2.8" :fill="s.color"/>
                </template>
            </template>
            <g v-if="hovered && visible.length" data-testid="traffic-crosshair" pointer-events="none">
                <line :x1="x(hovered.end)" :x2="x(hovered.end)" :y1="top" :y2="bottom" stroke="currentColor" stroke-width="1" stroke-dasharray="4 4"/>
                <circle v-for="k in visible" :key="k" :cx="x(hovered.end)" :cy="y(hovered[k],isRate(k)?rateMax:totalMax)" r="4" class="fill-white dark:fill-gray-900" :stroke="colors[k]" stroke-width="2"/>
            </g>
        </svg>
        <div v-if="hovered && visible.length" data-testid="traffic-tooltip" class="pointer-events-none absolute top-4 z-10 rounded-xl border border-gray-200/90 bg-white/95 dark:bg-gray-900/95 dark:border-white/10 shadow-lg p-3 text-xs tabular-nums backdrop-blur-md" :style="{left:tooltipLeft+'px',width:tooltipWidth+'px'}">
            <p class="font-semibold text-gray-800 dark:text-white text-[11px]">{{ fullTime(hovered.end) }}</p>
            <p class="mt-1 text-[10px] text-gray-500">{{ tr('sampleWindow',{seconds:hovered.end-hovered.start}) }}</p>
            <dl class="mt-2 space-y-1.5">
                <div v-for="k in visible" :key="k" class="flex justify-between items-center gap-2"><dt class="inline-flex items-center gap-1.5 text-gray-600 dark:text-gray-300"><i class="w-2 h-2 rounded-full shrink-0" :style="{background:colors[k]}"></i>{{ tr(labels[k]) }}</dt><dd class="font-semibold text-gray-900 dark:text-white whitespace-nowrap">{{ metric(hovered[k],isRate(k)) }}</dd></div>
            </dl>
        </div>
        <div v-if="!points.length || !visible.length" class="absolute inset-x-12 sm:inset-x-16 top-[75px] rounded-lg bg-white/95 dark:bg-gray-900/95 px-3 py-5 text-center text-sm text-gray-500" role="status">
            <template v-if="!points.length"><strong class="block text-gray-700 dark:text-gray-200">{{ tr('empty') }}</strong><span class="block mt-1 text-xs">{{ tr('emptyHelp') }}</span></template>
            <button v-else type="button" class="text-primary-600 font-medium" @click="hidden=[]">{{ tr('restore') }}</button>
        </div>
    </div>
    <div class="flex flex-wrap justify-between gap-2 text-xs text-gray-500 dark:text-gray-400 mt-1">
        <span v-if="points.length">{{ tr('coverage',{minutes:coverage}) }}</span><span v-else>{{ tr('noBackfill') }}</span>
        <span v-if="points.length">{{ tr('asOf',{time:timeFmt(points.at(-1).end,{hour:'2-digit',minute:'2-digit'})}) }}</span>
    </div>
</section>
</template>
