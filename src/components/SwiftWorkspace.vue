<script setup>
import { computed, onMounted, onUnmounted, ref, watch, defineAsyncComponent } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import StatCards from './features/Dashboard/StatCards.vue';
import RightPanel from './profiles/RightPanel.vue';
import ManualNodeCard from './nodes/ManualNodeCard.vue';
import EmptyState from './ui/EmptyState.vue';
import BaseIcon from './ui/BaseIcon.vue';
import CopyButton from './ui/CopyButton.vue';
import { NAV_ICONS } from '../constants/navigation.js';
import { formatSwiftBytes as formatBytes, memberWorkspace, adminWorkspace, refreshMemberWorkspace, refreshAdminWorkspace, WORKSPACE_REFRESH_MS } from '../stores/member-workspace.js';

const QRCodeModal = defineAsyncComponent(() => import('./modals/QRCodeModal.vue'));
const SwiftAccounts = defineAsyncComponent(() => import('./SwiftAccounts.vue'));
const props = defineProps({ admin: Boolean });
const route = useRoute();
const router = useRouter();
const search = ref('');
const viewMode = ref('card');
const manageMembers = ref(false);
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
const nodeCards = computed(() => nodes.value.map((node, index) => ({ ...node, id: index, enabled: active.value })));
const filteredNodes = computed(() => {
    const query = search.value.trim().toLowerCase();
    return nodeCards.value.filter(({ name, type }) => (name + ' ' + type).toLowerCase().includes(query));
});
const syncedAt = computed(() => workspace.value?.usage?.updated ? new Date(workspace.value.usage.updated * 1000).toLocaleString() : '尚未同步');
const regionFlags = { JP: 'jp', US: 'us', SG: 'sg' };
const regionNames = { JP: '日本·东京', US: '美国·俄勒冈', SG: '新加坡' };
const regions = computed(() => user.value?.regions && Object.keys(user.value.regions).length
    ? Object.entries(user.value.regions).map(([code, data]) => ({ key: code, name: regionNames[code] || code, ...data }))
    : user.value ? [{ key: 'shared', name: '共享流量', up: user.value.up, down: user.value.down, total: user.value.total }] : []);
const card = 'bg-white/90 dark:bg-gray-900/80 misub-radius-lg border border-gray-100/80 dark:border-white/10 shadow-sm p-5';
const header = 'rounded-xl border border-gray-100/80 bg-white/85 shadow-sm dark:border-white/10 dark:bg-gray-900/70 p-4';
const button = 'min-h-11 px-4 py-2.5 text-sm font-medium bg-white/80 text-gray-700 hover:bg-white dark:bg-white/[0.04] dark:text-gray-300 dark:hover:bg-white/[0.07] misub-radius-lg transition-colors border border-gray-200/80 dark:border-white/10 disabled:opacity-50';
const primary = 'min-h-11 px-4 py-2.5 text-sm font-semibold text-white bg-primary-600 hover:bg-primary-700 misub-radius-lg shadow-sm disabled:opacity-50';
const refresh = () => props.admin ? refreshAdminWorkspace({ force: true }) : refreshMemberWorkspace({ refreshUsage: true, force: true });
const autoRefresh = () => {
    if (document.visibilityState === 'hidden') return;
    return props.admin ? refreshAdminWorkspace() : refreshMemberWorkspace({ refreshUsage: true });
};
let refreshTimer;
onMounted(() => {
    if (props.admin) refreshAdminWorkspace();
    else if (!workspace.value?.nodes || !workspace.value.credentialsReady) refreshMemberWorkspace();
    else autoRefresh();
    refreshTimer = setInterval(autoRefresh, WORKSPACE_REFRESH_MS);
    document.addEventListener('visibilitychange', autoRefresh);
});
onUnmounted(() => {
    clearInterval(refreshTimer);
    document.removeEventListener('visibilitychange', autoRefresh);
});
watch(() => route.path, () => { search.value = ''; manageMembers.value = false; showQR.value = false; qrUrl.value = ''; });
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
    <div class="space-y-6" data-testid="swift-shared-workspace" :data-role="admin ? 'admin' : 'member'">
        <div v-if="!user || workspace?.nodes == null" :class="card" role="status">
            <p v-if="loading">正在同步个人订阅…</p>
            <template v-else>
                <p>{{ workspace?.error || '暂时无法读取个人订阅' }}</p>
                <button :class="button" class="mt-3" @click="refresh">重试</button>
            </template>
        </div>
        <template v-else-if="route.name === 'Dashboard'">
            <!-- Same original MiSub dashboard header, stat cards, two-column body and RightPanel. -->
            <section class="relative overflow-hidden bg-white/85 dark:bg-gray-900/75 border border-gray-100/80 dark:border-white/10 misub-radius-lg p-4 sm:p-5 shadow-sm">
                <div class="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary-500 via-orange-400 to-amber-400 opacity-80"></div>
                <div class="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
                    <div class="min-w-0">
                        <div class="flex flex-wrap items-center gap-2">
                            <h1 class="text-2xl font-bold text-gray-900 dark:text-white">仪表盘</h1>
                            <span class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold" :class="active && !workspace.error ? 'bg-red-50 text-red-700 border-red-200/80 dark:bg-red-500/10 dark:text-red-300' : 'bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-500/10 dark:text-amber-300'">
                                <span class="h-1.5 w-1.5 rounded-full bg-current"></span>{{ workspace.error ? '离线快照' : loading ? '后台同步中' : active ? '订阅正常' : '订阅暂停' }}
                            </span>
                            <span v-if="admin" data-testid="admin-role-badge" class="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-600 dark:bg-white/10 dark:text-gray-300">管理员</span>
                        </div>
                        <p class="mt-2 text-sm font-medium text-gray-600 dark:text-gray-400 flex flex-wrap items-center gap-x-2 gap-y-1">概览订阅状态与节点容量 <span class="hidden sm:inline">|</span> <span>上次更新: {{ syncedAt }}</span></p>
                    </div>
                    <div class="flex flex-wrap items-center gap-2 w-full lg:w-auto">
                        <button :class="button" :disabled="loading" @click="refresh">刷新数据</button>
                        <button v-if="admin" :class="primary" @click="manageMembers = !manageMembers">{{ manageMembers ? '收起成员管理' : '管理成员' }}</button>
                    </div>
                </div>
            </section>
            <StatCards
                :formatted-total-remaining-traffic="formatBytes(Math.max(0, total - used))"
                :traffic-stats="traffic"
                :active-subscriptions-count="active ? 1 : 0" :subscriptions-count="1"
                :total-nodes-count="nodes.length" nodes-path="/dashboard/nodes"
                :active-profiles-count="1" @navigate="(path, query) => router.push({ path, query })"
            />
            <div class="grid grid-cols-1 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1.05fr)] gap-6 items-stretch" data-testid="managed-dashboard-columns">
                <div class="min-w-0 space-y-6" data-testid="managed-dashboard-left">
                    <section :class="card">
                        <div class="flex flex-wrap items-center justify-between gap-2 mb-4">
                            <h2 class="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2"><BaseIcon :path="NAV_ICONS.dashboard" className="h-5 w-5 text-primary-500" />订阅状态</h2>
                            <span class="text-xs text-gray-500">{{ active ? '1 项订阅已启用' : '订阅不可用' }}</span>
                        </div>
                        <div class="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gray-100 bg-gray-50/80 p-4 dark:border-white/10 dark:bg-white/5">
                            <div>
                                <p class="font-semibold text-gray-900 dark:text-white">{{ active ? '个人订阅已自动配置' : '订阅额度已用完或暂停' }}</p>
                                <p class="mt-1 text-sm text-gray-500">{{ active ? '1 个订阅源、' + nodes.length + ' 条节点、1 个组合订阅。' : '请联系管理员核实状态。' }}</p>
                            </div>
                            <RouterLink to="/dashboard/subscriptions" class="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-primary-600 dark:border-white/10 dark:bg-white/5">查看订阅</RouterLink>
                        </div>
                    </section>
                    <section :class="card">
                        <div class="flex flex-wrap justify-between items-start gap-2">
                            <h2 class="text-lg font-semibold text-gray-900 dark:text-white">本月用量</h2>
                            <span class="text-xs text-gray-500">每月 1 日 08:00 重置</span>
                        </div>
                        <p class="mt-3 text-sm text-gray-600 dark:text-gray-400">上传 {{ formatBytes(user.up) }} · 下载 {{ formatBytes(user.down) }}</p>
                        <div v-for="region in regions" :key="region.key" class="mt-4">
                            <div class="flex flex-wrap justify-between gap-2 text-sm"><strong class="inline-flex items-center gap-2"><img v-if="regionFlags[region.key]" :src="'/icons/flags/' + regionFlags[region.key] + '.svg'" class="w-5 h-4 object-cover rounded-sm border border-black/10 shrink-0" alt="" data-testid="region-flag" />{{ region.name }}</strong><span>剩余 {{ formatBytes(Math.max(0, region.total - region.up - region.down)) }} / {{ formatBytes(region.total) }}</span></div>
                            <div v-if="region.total" class="mt-2 h-2 w-full overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700" role="progressbar" :aria-label="region.name" :aria-valuenow="Math.min(100, Math.max(0, 100*(region.up+region.down)/region.total))" aria-valuemin="0" aria-valuemax="100">
                                <div class="h-full rounded-full bg-gradient-to-r from-primary-500 to-orange-400" :style="{ width: Math.min(100,Math.max(0,100*(region.up+region.down)/region.total))+'%' }"></div>
                            </div>
                        </div>
                    </section>
                </div>
                <div class="min-w-0 h-full" data-testid="managed-dashboard-right">
                    <RightPanel managed-mode :managed-subscription="workspace.subscription" :managed-active="canImport" :managed-loading="loading" @qrcode="qrcode" />
                </div>
            </div>
            <SwiftAccounts v-if="admin && manageMembers" admin />
        </template>
        <template v-else-if="route.name === 'ManualNodes'">
            <section :class="header">
                <div class="flex flex-wrap items-center justify-between gap-3">
                    <div class="flex items-center gap-3"><h2 class="text-xl font-bold">手动节点</h2><span class="rounded-full bg-gray-100 px-2.5 py-0.5 text-sm font-semibold dark:bg-white/10">{{ nodes.length }}</span></div>
                    <div class="flex flex-wrap items-center gap-2">
                        <input v-model="search" type="search" aria-label="搜索节点" placeholder="搜索节点…" class="rounded-lg border border-gray-200 bg-transparent px-3 py-2 text-sm dark:border-white/10">
                        <div class="flex gap-1 rounded-lg bg-gray-100 p-1 dark:bg-white/10">
                            <button :aria-pressed="viewMode === 'card'" aria-label="卡片视图" class="rounded-md px-3 py-2 text-sm" :class="viewMode === 'card' ? 'bg-white text-primary-600 shadow-sm dark:bg-gray-800' : ''" @click="viewMode = 'card'">卡片</button>
                            <button :aria-pressed="viewMode === 'list'" aria-label="列表视图" class="rounded-md px-3 py-2 text-sm" :class="viewMode === 'list' ? 'bg-white text-primary-600 shadow-sm dark:bg-gray-800' : ''" @click="viewMode = 'list'">列表</button>
                        </div>
                        <button :class="button" :disabled="loading" @click="refresh">刷新列表</button>
                    </div>
                </div>
                <div class="mt-4 border-t border-gray-100 pt-3 dark:border-white/10"><span class="rounded-lg border border-red-200 bg-red-50 px-3 py-1 text-xs text-primary-600 dark:bg-red-500/10">全部</span></div>
            </section>
            <div v-if="filteredNodes.length" class="grid gap-4" :class="viewMode === 'card' ? 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3' : 'grid-cols-1'">
                <ManualNodeCard v-for="node in filteredNodes" :key="node.id" :node="node" read-only>
                    <template #managed-actions><CopyButton variant="soft" size="sm" label="复制配置" title="复制 Clash 节点配置" :value="canImport ? node.clash : ''" :disabled="!canImport" /></template>
                </ManualNodeCard>
            </div>
            <EmptyState v-else-if="!loading && !workspace.error" :total-count="nodes.length" :filtered-count="0" @reset="search = ''" @refresh="refresh" />
        </template>
        <template v-else>
            <section :class="header">
                <div class="flex items-center justify-between gap-3">
                    <h1 class="text-xl font-bold">我的订阅</h1>
                    <button :class="button" :disabled="loading" @click="refresh">刷新列表</button>
                </div>
            </section>
            <div class="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.55fr)] gap-6 items-stretch" data-testid="managed-merged-subscriptions">
                <section :class="card" class="min-w-0 space-y-5" data-testid="managed-subscription-summary">
                    <div class="flex flex-wrap items-center justify-between gap-3">
                        <h2 class="text-lg font-semibold text-gray-900 dark:text-white">Swift Cloud · 全部线路</h2>
                        <span class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium" :class="active ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300' : 'bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-gray-300'"><span class="h-1.5 w-1.5 rounded-full bg-current"></span>{{ active ? '正常运行' : '暂停' }}</span>
                    </div>
                    <div class="rounded-xl border border-gray-100 bg-gray-50/80 p-4 dark:border-white/10 dark:bg-white/5">
                        <div class="flex flex-wrap items-center justify-between gap-2 text-sm">
                            <span class="text-gray-600 dark:text-gray-400">本月已用 <strong class="text-gray-900 dark:text-white">{{ traffic.used }}</strong></span>
                            <span class="text-gray-500">{{ traffic.total }}</span>
                        </div>
                        <div class="mt-3 h-2 rounded-full bg-gray-200 dark:bg-gray-700 overflow-hidden" role="progressbar" aria-label="本月用量" :aria-valuenow="traffic.percentage" aria-valuemin="0" aria-valuemax="100">
                            <div class="h-full rounded-full bg-gradient-to-r from-primary-500 to-orange-400" :style="{ width: traffic.percentage + '%' }"></div>
                        </div>
                        <p class="mt-3 text-sm text-gray-500">剩余 {{ formatBytes(Math.max(0, total - used)) }}</p>
                    </div>
                    <dl class="grid grid-cols-2 gap-x-3 gap-y-4 text-sm">
                        <div><dt class="text-gray-500">订阅源</dt><dd class="mt-1 font-semibold">1 个</dd></div>
                        <div><dt class="text-gray-500">节点数量</dt><dd class="mt-1 font-semibold"><RouterLink to="/dashboard/nodes" class="text-primary-600 hover:underline">{{ nodes.length }} 个节点 ↗</RouterLink></dd></div>
                        <div><dt class="text-gray-500">访问权限</dt><dd class="mt-1 font-semibold">仅本人</dd></div>
                        <div><dt class="text-gray-500">到期时间</dt><dd class="mt-1 font-semibold">{{ user.expire ? new Date(user.expire * 1000).toLocaleDateString() : '长期有效' }}</dd></div>
                    </dl>
                </section>
                <div class="min-w-0" data-testid="managed-subscription-center">
                    <RightPanel managed-mode :managed-subscription="workspace.subscription" :managed-active="canImport" :managed-loading="loading" @qrcode="qrcode" />
                </div>
            </div>
        </template>
        <p v-if="loading && user" role="status" class="text-sm text-gray-500">正在后台更新；当前显示最近一次同步结果。</p>
        <p v-if="workspace?.error && user" role="alert" class="text-sm text-red-600">{{ workspace.error }} <button class="underline" @click="refresh">重试</button></p>
        <QRCodeModal v-if="showQR" v-model:show="showQR" :url="qrUrl" :title="qrTitle" />
    </div>
</template>
