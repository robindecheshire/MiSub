<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch, defineAsyncComponent } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import SwiftTrafficChart from './SwiftTrafficChart.vue';
import RightPanel from './profiles/RightPanel.vue';
const ManualNodeCard = defineAsyncComponent(() => import('./nodes/ManualNodeCard.vue'));
import EmptyState from './ui/EmptyState.vue';
import CopyButton from './ui/CopyButton.vue';
import { managedNodeFlag, managedNodeName, managedRegionName } from '../lib/managedNodeName.js';
import { useI18n } from '../i18n/index.js';
import { formatSwiftBytes as formatBytes, memberWorkspace, adminWorkspace, refreshMemberWorkspace, refreshAdminWorkspace, refreshTrafficUsage, WORKSPACE_REFRESH_MS } from '../stores/member-workspace.js';

const QRCodeModal = defineAsyncComponent(() => import('./modals/QRCodeModal.vue'));
const SwiftAccounts = defineAsyncComponent(() => import('./SwiftAccounts.vue'));
const props = defineProps({ admin: Boolean });
const route = useRoute();
const router = useRouter();
const { t, locale } = useI18n();
const tr = (key, params) => t('swiftDashboard.' + key, params);
const search = ref('');
const viewMode = ref('list');
const manageMembers = ref(false);
const showTrafficDetails = ref(false);
const monthlyCard = ref(null);
const clock = ref(Math.floor(Date.now()/1000));
const showQR = ref(false);
const qrUrl = ref('');
const qrTitle = ref('');
const workspace = computed(() => props.admin ? adminWorkspace.value : memberWorkspace.value);
const user = computed(() => workspace.value?.usage?.users?.[0]);
const used = computed(() => (user.value?.up ?? 0) + (user.value?.down ?? 0));
const total = computed(() => user.value?.total ?? 0);
const active = computed(() => !!user.value && used.value < total.value && (!user.value.expire || user.value.expire * 1000 > Date.now()));
const canImport = computed(() => active.value && workspace.value?.credentialsReady === true && !!workspace.value.subscription);
const loading = computed(() => !workspace.value || workspace.value.loading);
const traffic = computed(() => ({
    used: formatBytes(used.value),
    total: formatBytes(total.value),
    percentage: total.value ? Math.min(100, 100 * used.value / total.value) : 0,
}));
const nodes = computed(() => workspace.value?.nodes ?? []);
const healthFresh = computed(() => {
    const stamp = workspace.value?.usage?.health?.updated || 0;
    return stamp > 0 && clock.value - stamp < 180 && clock.value >= stamp - 30;
});
const healthMap = computed(() => new Map((healthFresh.value ? workspace.value?.usage?.health?.nodes || [] : []).map(row=>[row.name,row])));
const healthFor = name => healthMap.value.get(name) || {status:'unknown'};
const reachable = computed(() => nodes.value.filter(node=>healthFor(node.name).status==='reachable').length);
const noResponse = computed(() => nodes.value.filter(node=>healthFor(node.name).status==='no-response').length);
// Each column is a measured minute. Leave missing intervals empty.
const recentBars = computed(() => {
    const rows = workspace.value?.usage?.history?.intervals;
    if (!Array.isArray(rows) || !rows.length) return [];
    const end = rows.at(-1).end;
    const values = Array(24).fill(null);
    for (const point of rows.slice(-24)) {
        const slot = 23 - Math.round((end - point.end) / 60);
        if (slot >= 0 && slot < 24 && Number.isFinite(point.up + point.down))
            values[slot] = point.up + point.down;
    }
    const peak = Math.max(1, ...values);
    return values.map(n => n === null ? 0 : 2 + 18 * Math.sqrt(n / peak));
});
const recentActivity = computed(() => {
    const raw = workspace.value?.usage?.history?.intervals;
    const samples = Array.isArray(raw) ? raw : [];
    const last = [...samples].reverse().find(p=>p.up+p.down>0);
    const latest = samples.at(-1);
    if (!last || !latest) return {state:'noActivity',time:0};
    if (clock.value-latest.end>180) return {state:'staleActivity',time:last.end};
    return {state:clock.value-last.end<300?'recentlyActive':'noRecent',time:last.end};
});
const displayTime = time => time ? new Date(time*1000).toLocaleString(locale.value,{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false,timeZone:'Asia/Shanghai'}) : tr('notSynced');
async function revealQuota() {
    showTrafficDetails.value = true;
    await nextTick();
    monthlyCard.value?.scrollIntoView?.({behavior:'smooth',block:'start'});
}
const nodeCards = computed(() => nodes.value.map((node, index) => ({ ...node, id: index, enabled: active.value })));
const filteredNodes = computed(() => {
    const query = search.value.trim().toLowerCase();
    return nodeCards.value.filter(({ name, type }) => (name + ' ' + managedNodeName(name, locale.value) + ' ' + managedNodeName(name, 'zh-CN') + ' ' + managedNodeName(name, 'en-US') + ' ' + type).toLowerCase().includes(query));
});
const syncedAt = computed(() => workspace.value?.usage?.updated ? new Date(workspace.value.usage.updated * 1000).toLocaleString(locale.value, { timeZone: 'Asia/Shanghai' }) : tr('notSynced'));
const regionFlags = { JP: 'jp', US: 'us', SG: 'sg' };
const regions = computed(() => user.value?.regions && Object.keys(user.value.regions).length
    ? Object.entries(user.value.regions).map(([code, data]) => ({ key: code, name: managedRegionName(code, locale.value), ...data }))
    : user.value ? [{ key: 'shared', name: tr('sharedTraffic'), up: user.value.up, down: user.value.down, total: user.value.total }] : []);
const card = 'bg-white/90 dark:bg-gray-900/80 misub-radius-lg border border-gray-100/80 dark:border-white/10 shadow-sm p-5';
const header = 'rounded-xl border border-gray-100/80 bg-white/85 shadow-sm dark:border-white/10 dark:bg-gray-900/70 p-4';
const button = 'min-h-11 px-4 py-2.5 text-sm font-medium bg-white/80 text-gray-700 hover:bg-white dark:bg-white/[0.04] dark:text-gray-300 dark:hover:bg-white/[0.07] misub-radius-lg transition-colors border border-gray-200/80 dark:border-white/10 disabled:opacity-50';
const primary = 'min-h-11 px-4 py-2.5 text-sm font-semibold text-white bg-primary-600 hover:bg-primary-700 misub-radius-lg shadow-sm disabled:opacity-50';
const refresh = () => { lastUsage=Date.now(); return props.admin ? refreshAdminWorkspace({ force: true }) : refreshMemberWorkspace({ refreshUsage: true, force: true }); };
const autoRefresh = () => {
    if (document.visibilityState === 'hidden') return;
    return props.admin ? refreshAdminWorkspace() : refreshMemberWorkspace({ refreshUsage: true });
};
// Only an explicit click may request measurements from the optional local companion.
const probing = ref(false), probeMessage = ref(''), measured = ref({}), measuredAt = ref(0)
let probeController, lastProbe = 0, lastUsage = Date.now()
const localFor = name => {
    const delay = measured.value[name]
    if (Number.isInteger(delay) && delay >= 0) return {status:'reachable', rttMs:delay}
    return {status:delay === null ? 'no-response' : 'unknown'}
}
function cancelProbe(){
    probeController?.abort()
    probing.value=false
    probeMessage.value=''
}
async function measure(){
    if(probing.value || loading.value)return
    if(Date.now()-lastProbe<15000){probeMessage.value='probeCooldown';return}
    lastProbe=Date.now()
    const controller=probeController=new AbortController()
    probing.value=true
    probeMessage.value='probeWaiting'
    measured.value={}
    measuredAt.value=0
    try{
        const response=await fetch('http://127.0.0.1:38473/sc/v1/delay',{
            method:'POST',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',
            headers:{'X-SC-Measure':'1'},signal:AbortSignal.any([controller.signal,AbortSignal.timeout(22000)])
        })
        if(response.status===429){probeMessage.value='probeCooldown';return}
        if(!response.ok)throw Error()
        const results=await response.json()
        if(controller.signal.aborted)return
        if(!nodes.value.some(n=>Object.hasOwn(results,n.name)))throw Error()
        measured.value=results
        measuredAt.value=Math.floor(Date.now()/1000)
        probeMessage.value=nodes.value.some(n=>localFor(n.name).status==='reachable')?'probeDone':'probeFailed'
    }catch{
        if(!controller.signal.aborted){probeMessage.value='probeUnavailable';lastProbe=0}
    }finally{
        if(!controller.signal.aborted)probing.value=false
    }
}
function updateVisible(){
    if(document.hidden)return
    clock.value=Math.floor(Date.now()/1000)
    if(probing.value)return
    const now=Date.now()
    if(now-(workspace.value?.lastSyncedAt||0)>=WORKSPACE_REFRESH_MS && now-lastUsage>=60000){
        lastUsage=now
        autoRefresh()
    }else if(route.name==='Dashboard' && now-lastUsage>=120000){
        lastUsage=now
        refreshTrafficUsage({admin:props.admin})
    }
}
let trafficTimer
onMounted(() => {
    if (props.admin) refreshAdminWorkspace();
    else if (!workspace.value?.nodes || !workspace.value.credentialsReady) refreshMemberWorkspace();
    else autoRefresh();
    trafficTimer=setInterval(updateVisible,30000)
    document.addEventListener('visibilitychange', updateVisible)
})
onUnmounted(() => {
    cancelProbe()
    clearInterval(trafficTimer)
    document.removeEventListener('visibilitychange', updateVisible)
})
watch(()=>workspace.value?.lastSyncedAt,()=>{lastUsage=Date.now()})
watch(() => route.path, () => { cancelProbe(); updateVisible(); search.value = ''; manageMembers.value = false; showTrafficDetails.value = false; showQR.value = false; qrUrl.value = ''; });
watch(showQR, (shown) => { if (!shown) qrUrl.value = ''; });
watch([canImport, () => workspace.value?.subscription], ([ready, subscription], [wasReady, previous]) => {
    if (!ready || (wasReady && subscription !== previous)) { showQR.value = false; qrUrl.value = ''; }
}, { flush: 'sync' });

function qrcode(url, title) {
    if (!canImport.value || !url) return;
    qrUrl.value = url; qrTitle.value = title; showQR.value = true;
}
</script>

<template>
    <div :key="route.name" class="swift-desk space-y-6" data-testid="swift-shared-workspace" :data-role="admin ? 'admin' : 'member'">
        <div v-if="!user || workspace?.nodes == null" :class="card" role="status">
            <p v-if="loading">{{ tr('syncing') }}</p>
            <template v-else>
                <p>{{ workspace?.error || tr('unavailable') }}</p>
                <button :class="button" class="mt-3" @click="refresh">{{ tr('retry') }}</button>
            </template>
        </div>
        <template v-else-if="route.name === 'Dashboard'">
            <section class="sc-heading">
                <div class="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
                    <div class="min-w-0">
                        <div class="flex flex-wrap items-center gap-2">
                            <h1 class="text-2xl font-bold text-gray-900 dark:text-white">{{ t('nav.dashboard') }}</h1>
                            <span class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold" :class="active && !workspace.error ? 'sc-healthy' : 'bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-500/10 dark:text-amber-300'">
                                <span class="h-1.5 w-1.5 rounded-full bg-current"></span>{{ workspace.error ? tr('offline') : loading ? tr('background') : active ? tr('active') : tr('paused') }}
                            </span>
                            <span v-if="admin" data-testid="admin-role-badge" class="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-600 dark:bg-white/10 dark:text-gray-300">{{ tr('admin') }}</span>
                        </div>
                        <p class="mt-2 text-sm font-medium text-gray-600 dark:text-gray-400 flex flex-wrap items-center gap-x-2 gap-y-1"><span>{{ tr('lastUpdated') }}: {{ syncedAt }}</span></p>
                    </div>
                    <div class="flex flex-wrap items-center gap-2 w-full lg:w-auto">
                        <button :class="button" class="sc-refresh" :aria-busy="loading" :disabled="loading" @click="refresh"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10a8 8 0 1 0-1 6M20 4v6h-6"/></svg>{{ tr('refresh') }}</button>
                        <button v-if="admin" :class="primary" @click="manageMembers = !manageMembers">{{ manageMembers ? tr('collapseMembers') : tr('members') }}</button>
                    </div>
                </div>
            </section>
            <Transition name="sc-open"><div v-if="admin && manageMembers"><SwiftAccounts admin data-testid="managed-member-panel" /></div></Transition>
            <div class="sc-metrics grid grid-cols-2 lg:grid-cols-4" data-testid="swift-traffic-metrics">
                <button type="button" :class="card" class="text-left min-w-0 hover:border-primary-300 transition-colors" @click="revealQuota" :aria-expanded="showTrafficDetails" aria-controls="traffic-details" data-testid="remaining-traffic">
                    <div class="flex items-center justify-between gap-2 text-sm text-gray-500">{{ tr('remainingTraffic') }} <span class="text-primary-600" aria-hidden="true">↗</span></div>
                    <strong class="block mt-3 text-xl sm:text-2xl tabular-nums">{{ formatBytes(Math.max(0,total-used)) }}</strong>
                    <div class="h-1.5 mt-3 rounded-full bg-gray-200 dark:bg-gray-700 overflow-hidden" role="progressbar" :aria-label="tr('monthlyUsed')" :aria-valuenow="traffic.percentage" aria-valuemin="0" aria-valuemax="100"><div class="h-full rounded-full bg-primary-500" :style="{width:traffic.percentage+'%'}"></div></div>
                    <p class="mt-2 text-xs text-gray-500">{{ tr('monthlyUsed') }} {{ traffic.used }} / {{ traffic.total }}</p>
                </button>
                <div :class="card" class="min-w-0">
                    <p class="text-sm text-gray-500">{{ tr('transfer') }}</p>
                    <div class="sc-transfer mt-3 tabular-nums">
                        <div class="flex items-center gap-2"><span class="text-emerald-600 dark:text-emerald-400 font-semibold">↑</span><strong class="text-lg sm:text-xl">{{ formatBytes(user.up) }}</strong></div>
                        <div class="flex items-center gap-2"><span class="text-blue-600 dark:text-blue-400 font-semibold">↓</span><strong class="text-lg sm:text-xl">{{ formatBytes(user.down) }}</strong></div>
                    </div>
                    <p class="mt-2 text-xs text-gray-500">{{ tr('monthlyTotal') }}</p>
                </div>
                <button type="button" :class="card" class="text-left min-w-0 hover:border-primary-300 transition-colors" @click="router.push('/dashboard/nodes')" data-testid="node-health-card">
                    <div class="flex justify-between gap-2 text-sm text-gray-500">{{ tr('health') }} <span class="text-primary-600" aria-hidden="true">↗</span></div>
                    <strong class="block mt-3 text-xl sm:text-2xl tabular-nums" :class="healthFresh && reachable===nodes.length && nodes.length?'text-emerald-600 dark:text-emerald-400':''">{{ healthFresh ? reachable : '—' }} <small class="text-sm font-medium text-gray-500">/ {{ nodes.length }}</small></strong>
                    <div aria-hidden="true" class="flex gap-1 mt-3 h-1.5"><span v-for="n in nodes" :key="n.name" class="flex-1 rounded-full" :class="healthFor(n.name).status==='reachable'?'bg-emerald-500':healthFor(n.name).status==='no-response'?'bg-amber-500':'bg-gray-200 dark:bg-gray-700'"></span></div>
                    <p class="mt-2 text-xs text-gray-500">{{ healthFresh ? tr('confirmed')+' '+reachable+' · '+tr('noResponse')+' '+noResponse+(nodes.length-reachable-noResponse?' · '+tr('unknown')+' '+(nodes.length-reachable-noResponse):'') : tr('notChecked') }}</p>
                </button>
                <div :class="card" class="min-w-0" data-testid="recent-activity-card">
                    <p class="text-sm text-gray-500">{{ tr('lastActive') }}</p>
                    <div class="mt-3 flex items-center gap-2"><span class="h-2.5 w-2.5 rounded-full shrink-0" :class="recentActivity.state==='recentlyActive'?'bg-emerald-500':'bg-gray-400'"></span><strong class="text-lg sm:text-xl">{{ tr(recentActivity.state) }}</strong></div>
                    <div class="sc-pulse" aria-hidden="true" v-if="recentBars.length"><i v-for="(bar,i) in recentBars" :key="i" :style="{height:bar+'px'}"></i></div>
                    <time v-if="recentActivity.time" class="sc-time">{{ displayTime(recentActivity.time) }}</time>
                    <p class="mt-2 text-xs text-gray-500">{{ recentActivity.state==='recentlyActive' ? tr('activeMinutes') : tr('historyOnly') }}</p>
                </div>
            </div>
            <SwiftTrafficChart :history="workspace.usage?.history" :updated="workspace.usage?.updated" />
            <div class="grid grid-cols-1 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1.05fr)] gap-6 items-stretch" data-testid="managed-dashboard-columns">
                <div class="min-w-0 space-y-6" data-testid="managed-dashboard-left">
                    <section :class="card" class="h-full scroll-mt-28" ref="monthlyCard" data-testid="monthly-usage-card">
                        <h2>
                            <button type="button" class="sc-month-toggle flex w-full flex-wrap items-center justify-between gap-2 rounded-lg text-left" :aria-expanded="showTrafficDetails" aria-controls="traffic-details" @click="showTrafficDetails=!showTrafficDetails">
                                <span class="text-lg font-semibold text-gray-900 dark:text-white">{{ tr('monthly') }}</span>
                                <span class="text-xs text-gray-500">{{ tr('reset') }}</span>
                            </button>
                        </h2>
                        <p class="mt-3 text-sm text-gray-600 dark:text-gray-400">{{ tr('upload') }} {{ formatBytes(user.up) }} · {{ tr('download') }} {{ formatBytes(user.down) }}</p>
                        <div id="traffic-details" :data-testid="showTrafficDetails ? 'swift-traffic-details' : undefined">
                        <div v-for="region in regions" :key="region.key" class="mt-4">
                            <div class="flex flex-wrap justify-between gap-2 text-sm"><strong class="inline-flex items-center gap-2"><img v-if="regionFlags[region.key]" :src="'/icons/flags/' + regionFlags[region.key] + '.svg'" class="w-5 h-4 object-cover rounded-sm border border-black/10 shrink-0" alt="" data-testid="region-flag" />{{ region.name }}</strong><span>{{ tr('remaining') }} {{ formatBytes(Math.max(0, region.total - region.up - region.down)) }} / {{ formatBytes(region.total) }}</span></div>
                            <div v-if="region.total" class="mt-2 h-2 w-full overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700" role="progressbar" :aria-label="region.name" :aria-valuenow="Math.min(100, Math.max(0, 100*(region.up+region.down)/region.total))" aria-valuemin="0" aria-valuemax="100">
                                <div class="h-full rounded-full bg-primary-500" :style="{ width: Math.min(100,Math.max(0,100*(region.up+region.down)/region.total))+'%' }"></div>
                            </div>
                            <dl v-if="showTrafficDetails" data-expand class="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 rounded-lg border border-gray-100 bg-gray-50/80 p-3 text-xs dark:border-white/10 dark:bg-white/5">
                                <div class="flex flex-wrap justify-between gap-1"><dt class="text-gray-500">{{ tr('quota') }}</dt><dd class="font-medium tabular-nums">{{ formatBytes(region.total) }}</dd></div>
                                <div class="flex flex-wrap justify-between gap-1"><dt class="text-gray-500">{{ tr('remaining') }}</dt><dd class="font-semibold tabular-nums">{{ formatBytes(Math.max(0,region.total-region.up-region.down)) }}</dd></div>
                                <div class="flex flex-wrap justify-between gap-1"><dt class="text-gray-500">{{ tr('upload') }}</dt><dd class="font-medium tabular-nums">{{ formatBytes(region.up) }}</dd></div>
                                <div class="flex flex-wrap justify-between gap-1"><dt class="text-gray-500">{{ tr('download') }}</dt><dd class="font-medium tabular-nums">{{ formatBytes(region.down) }}</dd></div>
                            </dl>
                        </div>
                        </div>
                        <p v-if="showTrafficDetails" class="text-xs text-gray-500 mt-4">{{ user.regions ? tr('independent') : tr('shared') }}</p>
                    </section>
                </div>
                <div class="min-w-0 h-full" data-testid="managed-dashboard-right">
                    <RightPanel managed-mode :managed-subscription="workspace.subscription" :managed-active="canImport" :managed-loading="loading" @qrcode="qrcode" />
                </div>
            </div>
        </template>
        <template v-else-if="route.name === 'ManualNodes'">
            <section :class="header">
                <div class="flex flex-wrap items-center justify-between gap-3">
                    <div class="flex items-center gap-3"><h2 class="text-xl font-bold">{{ t('nav.nodes') }}</h2><span class="rounded-full bg-gray-100 px-2.5 py-0.5 text-sm font-semibold dark:bg-white/10">{{ nodes.length }}</span></div>
                    <div class="flex flex-wrap items-center gap-2">
                        <input v-model="search" type="search" :aria-label="tr('search')" :placeholder="tr('search')+'…'" class="rounded-lg border border-gray-200 bg-transparent px-3 py-2 text-sm dark:border-white/10">
                        <div class="flex gap-1 rounded-lg bg-gray-100 p-1 dark:bg-white/10">
                            <button :aria-pressed="viewMode === 'card'" :aria-label="tr('cardView')" class="rounded-md px-3 py-2 text-sm" :class="viewMode === 'card' ? 'bg-white text-primary-600 shadow-sm dark:bg-gray-800' : ''" @click="viewMode = 'card'">{{ tr('cards') }}</button>
                            <button :aria-pressed="viewMode === 'list'" :aria-label="tr('listView')" class="rounded-md px-3 py-2 text-sm" :class="viewMode === 'list' ? 'bg-white text-primary-600 shadow-sm dark:bg-gray-800' : ''" @click="viewMode = 'list'">{{ tr('list') }}</button>
                        </div>
                        <button :class="button" data-testid="measure-rtt" :aria-busy="probing" :disabled="loading || probing" @click="measure">{{ tr(probing?'probing':'measure') }}</button>
                    </div>
                </div>
                <div class="mt-4 border-t border-gray-100 pt-3 dark:border-white/10 text-xs text-gray-500 flex flex-wrap justify-between gap-2"><span>{{ tr('healthSource') }}</span><span v-if="probeMessage" role="status">{{ tr(probeMessage) }}</span><span>{{ measuredAt ? tr('probeAt')+' '+displayTime(measuredAt) : tr('notChecked') }}</span></div>
            </section>
            <div v-if="filteredNodes.length && viewMode === 'card'" class="sc-view-grid grid gap-4 grid-cols-1 md:grid-cols-2 xl:grid-cols-3">
                <ManualNodeCard v-for="node in filteredNodes" :key="node.id" :node="node" read-only>
                    <template #managed-actions>
                        <span class="mr-auto text-xs tabular-nums" :class="localFor(node.name).status==='reachable'?'text-emerald-600':'text-gray-500'">
                            {{ localFor(node.name).status==='reachable' ? localFor(node.name).rttMs+' ms' : tr(localFor(node.name).status==='no-response'?'noResponse':'unknown') }}
                        </span>
                        <CopyButton variant="soft" size="sm" :label="tr('copyConfig')" :title="tr('copyClash')" :value="canImport ? node.clash : ''" :disabled="!canImport" /></template>
                </ManualNodeCard>
            </div>
            <section v-else-if="filteredNodes.length" :class="card" class="!p-0 overflow-hidden" data-testid="managed-node-list">
                <table class="w-full text-sm text-left">
                    <thead class="bg-primary-50/70 dark:bg-white/5 text-gray-600 dark:text-gray-300"><tr><th class="px-3 sm:px-5 py-3 font-semibold">{{ tr('name') }}</th><th class="hidden sm:table-cell px-2 sm:px-5 py-3 font-semibold">{{ tr('protocol') }}</th><th class="px-2 sm:px-5 py-3 font-semibold">{{ tr('status') }}</th><th class="px-3 sm:px-5 py-3 text-right font-semibold">{{ tr('action') }}</th></tr></thead>
                    <tbody class="divide-y divide-gray-100 dark:divide-white/10">
                        <tr v-for="node in filteredNodes" :key="node.id">
                            <td class="px-3 sm:px-5 py-3"><span class="flex items-center gap-2 font-semibold break-words"><img v-if="managedNodeFlag(node.name)" :src="'/icons/flags/'+managedNodeFlag(node.name)+'.svg'" class="w-5 h-4 object-cover rounded-sm shrink-0 border border-black/10" alt="" data-testid="node-flag"/>{{ managedNodeName(node.name, locale) }}</span></td>
                            <td class="hidden sm:table-cell px-2 sm:px-5 py-3"><span class="rounded-md bg-gray-100 dark:bg-white/10 text-xs px-2 py-1">{{ node.type.toUpperCase() }}</span></td>
                            <td class="px-2 sm:px-5 py-3 text-xs"><span class="inline-flex items-center gap-1.5 whitespace-nowrap" :class="localFor(node.name).status==='reachable'?'text-emerald-600 dark:text-emerald-400':localFor(node.name).status==='no-response'?'text-amber-600':'text-gray-500'"><span class="w-2 h-2 rounded-full bg-current shrink-0"></span>{{ tr(localFor(node.name).status==='reachable'?'confirmed':localFor(node.name).status==='no-response'?'noResponse':'unknown') }}</span><span v-if="localFor(node.name).status==='reachable'" class="block sm:inline sm:ml-2 text-gray-500 tabular-nums">{{ localFor(node.name).rttMs }} ms</span></td>
                            <td class="px-3 sm:px-5 py-3 text-right"><CopyButton variant="soft" size="sm" :label="tr('copyConfig')" :title="tr('copyClash')" :value="canImport ? node.clash : ''" :disabled="!canImport" /></td>
                        </tr>
                    </tbody>
                </table>
            </section>
            <EmptyState v-else-if="!loading && !workspace.error" :total-count="nodes.length" :filtered-count="0" @reset="search = ''" @refresh="refresh" />
        </template>
        <template v-else>
            <section :class="header">
                <div class="flex items-center justify-between gap-3">
                    <h1 class="text-xl font-bold">{{ t('nav.subscriptions') }}</h1>
                    <button :class="button" :disabled="loading" @click="refresh">{{ tr('refreshList') }}</button>
                </div>
            </section>
            <div class="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.55fr)] gap-6 items-stretch" data-testid="managed-merged-subscriptions">
                <section :class="card" class="min-w-0 space-y-5" data-testid="managed-subscription-summary">
                    <div class="flex flex-wrap items-center justify-between gap-3">
                        <h2 class="text-lg font-semibold text-gray-900 dark:text-white">{{ tr('allRoutes') }}</h2>
                        <span class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium" :class="active ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300' : 'bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-gray-300'"><span class="h-1.5 w-1.5 rounded-full bg-current"></span>{{ active ? tr('running') : tr('pause') }}</span>
                    </div>
                    <div class="rounded-xl border border-gray-100 bg-gray-50/80 p-4 dark:border-white/10 dark:bg-white/5">
                        <div class="flex flex-wrap items-center justify-between gap-2 text-sm">
                            <span class="text-gray-600 dark:text-gray-400">{{ tr('monthlyUsed') }} <strong class="text-gray-900 dark:text-white">{{ traffic.used }}</strong></span>
                            <span class="text-gray-500">{{ traffic.total }}</span>
                        </div>
                        <div class="mt-3 h-2 rounded-full bg-gray-200 dark:bg-gray-700 overflow-hidden" role="progressbar" :aria-label="tr('monthly')" :aria-valuenow="traffic.percentage" aria-valuemin="0" aria-valuemax="100">
                            <div class="h-full rounded-full bg-primary-500" :style="{ width: traffic.percentage + '%' }"></div>
                        </div>
                        <p class="mt-3 text-sm text-gray-500">{{ tr('remaining') }} {{ formatBytes(Math.max(0, total - used)) }}</p>
                    </div>
                    <dl class="grid grid-cols-2 gap-x-3 gap-y-4 text-sm">
                        <div><dt class="text-gray-500">{{ tr('sources') }}</dt><dd class="mt-1 font-semibold">{{ tr('one') }}</dd></div>
                        <div><dt class="text-gray-500">{{ tr('nodeCount') }}</dt><dd class="mt-1 font-semibold"><RouterLink to="/dashboard/nodes" class="text-primary-600 hover:opacity-80">{{ tr('nodes',{count:nodes.length}) }} ↗</RouterLink></dd></div>
                        <div><dt class="text-gray-500">{{ tr('access') }}</dt><dd class="mt-1 font-semibold">{{ tr('private') }}</dd></div>
                        <div><dt class="text-gray-500">{{ tr('expires') }}</dt><dd class="mt-1 font-semibold">{{ user.expire ? new Date(user.expire * 1000).toLocaleDateString(locale) : tr('longTerm') }}</dd></div>
                    </dl>
                </section>
                <div class="min-w-0" data-testid="managed-subscription-center">
                    <RightPanel managed-mode :managed-subscription="workspace.subscription" :managed-active="canImport" :managed-loading="loading" @qrcode="qrcode" />
                </div>
            </div>
        </template>
        <p v-if="loading && user" role="status" class="text-sm text-gray-500">{{ tr('updating') }}</p>
        <p v-if="workspace?.error && user" role="alert" class="text-sm text-red-600">{{ workspace.error }} <button class="text-primary-600 font-semibold" @click="refresh">{{ tr('retry') }}</button></p>
        <QRCodeModal v-if="showQR" v-model:show="showQR" :url="qrUrl" :title="qrTitle" />
    </div>
</template>
