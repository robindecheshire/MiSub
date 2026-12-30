<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { formatSwiftBytes as size } from '../stores/member-workspace.js'
const props=defineProps({history:Object,updated:Number})
const hours=ref(72), hovered=ref(null), box=ref(null), width=ref(900), mode=ref('both')
let observer
onMounted(()=>{
    if (!box.value) return
    const measure=()=>{width.value=Math.max(260,box.value.clientWidth||900)}
    measure()
    if(typeof ResizeObserver!=='undefined'){observer=new ResizeObserver(measure);observer.observe(box.value)}
})
onUnmounted(()=>observer?.disconnect())
const end=computed(()=>Math.floor((props.updated||Date.now()/1000)/60)*60+60)
const rangeStart=computed(()=>end.value-hours.value*3600)
const intervals=computed(()=>{
    const raw=Array.isArray(props.history?.intervals)?props.history.intervals:[]
    return raw.filter(p=>[p.start,p.end,p.up,p.down].every(Number.isFinite)&&p.end>rangeStart.value&&p.end<=end.value&&p.end>p.start&&p.up>=0&&p.down>=0).sort((a,b)=>a.end-b.end)
})
// Like Komari, use the actual recorded time extent when history is still accumulating.
const start=computed(()=>intervals.value.length ? Math.max(rangeStart.value,Math.min(intervals.value[0].start,end.value-120)) : rangeStart.value)
const points=computed(()=>{
    let up=0,down=0,last=0
    return intervals.value.map(p=>{
        up+=p.up;down+=p.down
        const point={...p,ur:p.up/(p.end-p.start),dr:p.down/(p.end-p.start),uc:up,dc:down,gap:last!==p.start}
        last=p.end
        return point
    })
})
const sums=computed(()=>points.value.at(-1)||{uc:0,dc:0})
const coverage=computed(()=>Math.round(intervals.value.reduce((n,p)=>n+p.end-p.start,0)/60))
const left=66,right=computed(()=>width.value-66),top=16,bottom=194
const rateMax=computed(()=>Math.max(1000,...points.value.map(p=>Math.max(p.ur,p.dr))))
const totalMax=computed(()=>Math.max(1000,sums.value.uc,sums.value.dc))
const x=t=>left+(right.value-left)*Math.max(0,Math.min(1,(t-start.value)/(end.value-start.value)))
const y=(v,max)=>bottom-(bottom-top)*v/max
const colors={ur:'#16a36f',dr:'#1687ef',uc:'#16a36f',dc:'#1687ef'}
const series=computed(()=>Object.keys(colors).filter(k=>mode.value==='both'||(mode.value==='rate'?k.endsWith('r'):k.endsWith('c'))).map(k=>{
    const max=k.endsWith('r')?rateMax.value:totalMax.value
    const segments=[]
    for(const p of points.value){
        if(p.gap||!segments.length)segments.push([])
        segments.at(-1).push(p)
    }
    return {key:k,color:colors[k],dashed:k.endsWith('c'),paths:segments.map(seg=>{
        const path=seg.map((p,i)=>(i?'L':'M')+x(p.end).toFixed(2)+','+y(p[k],max).toFixed(2)).join(' ')
        return {path,area:seg.length>1?path+' L'+x(seg.at(-1).end).toFixed(2)+','+bottom+' L'+x(seg[0].end).toFixed(2)+','+bottom+' Z':'',one:seg.length===1?seg[0]:null}
    })}
}))
const ticks=computed(()=>{const steps=width.value<500?2:Math.max(2,Math.min(6,Math.floor((end.value-start.value)/60)));return Array.from({length:steps+1},(_,i)=>start.value+(end.value-start.value)*i/steps)})
const timeLabel=t=>new Date(t*1000).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',...(end.value-start.value<600?{second:'2-digit'}:{}),hour12:false,timeZone:'Asia/Shanghai'})
const pick=e=>{
    if(!points.value.length)return
    const bounds=e.currentTarget.getBoundingClientRect(), px=(e.clientX-bounds.left)*width.value/bounds.width
    const time=start.value+(px-left)/(right.value-left)*(end.value-start.value)
    const best=points.value.reduce((a,b)=>Math.abs(b.end-time)<Math.abs(a.end-time)?b:a)
    hovered.value=Math.abs(best.end-time)<=Math.max(90,(end.value-start.value)/Math.max(1,right.value-left)*8)?best:null
}
const selectRange=n=>{hours.value=n;hovered.value=null}
</script>

<template>
<section class="bg-white/90 dark:bg-gray-900/80 misub-radius-lg border border-gray-100/80 dark:border-white/10 shadow-sm p-5" data-testid="swift-traffic-chart">
    <div class="flex flex-wrap items-start justify-between gap-3">
        <div><h2 class="text-lg font-semibold">最近 {{ hours }} 小时流量</h2><p class="mt-1 text-xs text-gray-500">个人计量 · 每分钟采样 · 北京时间</p></div>
        <div class="flex flex-wrap gap-2 items-center">
            <div class="flex gap-1 rounded-lg bg-gray-100 dark:bg-white/10 p-1">
                <button v-for="n in [1,24,72]" :key="n" :aria-pressed="hours===n" @click="selectRange(n)" :class="hours===n?'bg-white dark:bg-gray-800 shadow-sm text-primary-600':'text-gray-500'" class="text-xs px-3 py-1.5 rounded-md">{{ n }}h</button>
            </div>
            <select v-model="mode" aria-label="图表类型" class="rounded-lg border border-gray-200 dark:border-white/10 bg-transparent text-xs px-2 py-2"><option value="both">速率 + 累计</option><option value="rate">速率</option><option value="total">累计</option></select>
        </div>
    </div>
    <div class="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-gray-600 dark:text-gray-400">
        <span v-if="mode!=='total'" class="inline-flex items-center gap-1.5"><i class="w-2.5 h-2.5 rounded-full bg-[#16a36f]"></i>上传速率</span>
        <span v-if="mode!=='total'" class="inline-flex items-center gap-1.5"><i class="w-2.5 h-2.5 rounded-full bg-[#1687ef]"></i>下载速率</span>
        <span v-if="mode!=='rate'" class="inline-flex items-center gap-1.5"><i class="w-4 border-t-2 border-dashed border-[#16a36f]"></i>上传累计</span>
        <span v-if="mode!=='rate'" class="inline-flex items-center gap-1.5"><i class="w-4 border-t-2 border-dashed border-[#1687ef]"></i>下载累计</span>
        <span v-if="points.length" class="ml-auto tabular-nums">↑ {{ size(sums.uc) }}　↓ {{ size(sums.dc) }}</span>
    </div>
    <div ref="box" class="relative mt-3 min-w-0">
        <svg :viewBox="'0 0 '+width+' 226'" width="100%" height="226" class="block overflow-visible text-gray-400 dark:text-gray-500" role="img" aria-label="账户实际上传和下载流量速率与累计曲线" @pointermove="pick" @pointerleave="hovered=null">
            <g v-for="n in [0,1,2,3,4]" :key="n">
                <line :x1="left" :x2="right" :y1="top+(bottom-top)*n/4" :y2="top+(bottom-top)*n/4" stroke="currentColor" stroke-opacity=".18" stroke-width="1"/>
                <text v-if="mode!=='total'" :x="left-7" :y="top+(bottom-top)*n/4+4" text-anchor="end"  :font-size="width<500?9:11" fill="currentColor">{{ size(rateMax*(1-n/4)) }}/s</text>
                <text v-if="mode!=='rate'" :x="right+7" :y="top+(bottom-top)*n/4+4"  :font-size="width<500?9:11" fill="currentColor">{{ size(totalMax*(1-n/4)) }}</text>
            </g>
            <text v-for="(tick,i) in ticks" :key="tick" :x="x(tick)" y="215" :text-anchor="i===0?'start':i===ticks.length-1?'end':'middle'"  :font-size="width<500?9:11" fill="currentColor">{{ timeLabel(tick) }}</text>
            <template v-for="s in series" :key="s.key">
                <template v-for="(segment,i) in s.paths" :key="i">
                    <path v-if="!s.dashed && segment.area" :d="segment.area" :fill="s.color" fill-opacity=".065" stroke="none"/>
                    <path :d="segment.path" fill="none" :stroke="s.color" :stroke-width="s.dashed?1.4:2" :stroke-dasharray="s.dashed?'5 4':null" stroke-linejoin="round" stroke-linecap="round"/>
                    <circle v-if="segment.one" :cx="x(segment.one.end)" :cy="y(segment.one[s.key],s.dashed?totalMax:rateMax)" r="2.5" :fill="s.color"/>
                </template>
            </template>
            <line v-if="hovered" :x1="x(hovered.end)" :x2="x(hovered.end)" :y1="top" :y2="bottom" stroke="currentColor" stroke-dasharray="3 3"/>
        </svg>
        <div v-if="!points.length" class="absolute inset-x-16 top-[65px] rounded-lg bg-white/95 dark:bg-gray-900/95 px-3 py-5 text-center text-sm text-gray-500" role="status"><strong class="block text-gray-700 dark:text-gray-200">正在累积真实历史数据</strong><span class="block mt-1">首次采样前无历史，后续自动更新。</span></div>
    </div>
    <div class="flex flex-wrap justify-between gap-2 text-xs text-gray-500 mt-1 min-h-5">
        <span v-if="hovered" class="tabular-nums">{{ timeLabel(hovered.end) }}　↑ {{ size(hovered.ur) }}/s　↓ {{ size(hovered.dr) }}/s　累计 {{ size(hovered.uc+hovered.dc) }}</span>
        <span v-else-if="points.length">已采集 {{ coverage }} 分钟；横轴按已有记录显示，缺失时段不计入累计。</span>
        <span v-else>历史将从启用采样时开始记录，不补造旧数据。</span>
        <span v-if="points.length">按采样间隔计算平均速率</span>
    </div>
</section>
</template>
