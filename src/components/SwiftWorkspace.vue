<script setup>
import { computed, onMounted, onUnmounted, ref, watch, defineAsyncComponent } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import StatCards from './features/Dashboard/StatCards.vue';
import RightPanel from './profiles/RightPanel.vue';
import SubscriptionCard from './ui/Card.vue';
import ManualNodeCard from './nodes/ManualNodeCard.vue';
import ProfileCard from './profiles/ProfileCard.vue';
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
const notice = ref('');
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
const source = computed(() => ({
    id: 'managed-subscription', name: 'Swift Cloud', url: workspace.value?.subscription || '',
    enabled: active.value, nodeCount: nodes.value.length, isUpdating: loading.value,
    userInfo: { upload: user.value?.up || 0, download: user.value?.down || 0, total: total.value, expire: user.value?.expire || 0 },
}));
const profile = computed(() => ({
    id: 'managed-all', name: 'Swift Cloud · 全部线路', enabled: active.value, isPublic: false,
    subscriptions: ['managed-subscription'], manualNodes: nodeCards.value.map(n => n.id),
}));
const matching = computed(() => !search.value.trim() || 'swift cloud 全部线路'.includes(search.value.trim().toLowerCase()));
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
watch(() => route.path, () => { notice.value = ''; search.value = ''; manageMembers.value = false; showQR.value = false; qrUrl.value = ''; });
watch(showQR, (shown) => { if (!shown) qrUrl.value = ''; });
watch([canImport, () => workspace.value?.subscription], ([ready, subscription], [wasReady, previous]) => {
    if (!ready || (wasReady && subscription !== previous)) { showQR.value = false; qrUrl.value = ''; }
}, { flush: 'sync' });

async function copy(value) {
    if (!canImport.value || !value) return;
    try { await navigator.clipboard.writeText(value); notice.value = '已添加到剪贴板'; }
    catch { notice.value = '复制失败，请检查浏览器剪贴板权限。'; }
}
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
                            <RouterLink to="/dashboard/groups" class="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-primary-600 dark:border-white/10 dark:bg-white/5">查看订阅</RouterLink>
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
        <template v-else-if="route.name === 'SubscriptionGroups'">
            <section :class="header">
                <div class="flex flex-wrap items-start justify-between gap-3">
                    <div><div class="flex items-center gap-3"><h2 class="text-xl font-bold">机场订阅</h2><span class="rounded-full bg-gray-100 px-2.5 py-0.5 text-sm font-semibold dark:bg-white/10">{{ active ? 1 : 0 }}/1</span></div><p class="mt-1 text-sm text-gray-500">自动同步个人订阅源，在卡片中查看节点、流量与到期信息。</p></div>
                    <button :class="button" :disabled="loading" @click="refresh">刷新列表</button>
                </div>
                <div class="relative mt-4"><BaseIcon path="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" className="absolute top-3.5 left-3 h-4 w-4 text-gray-500" /><input v-model="search" aria-label="搜索订阅" placeholder="搜索名称、备注或链接" class="w-full pl-10 pr-3 py-2.5 rounded-lg border border-gray-200 bg-transparent text-sm dark:border-white/10"></div>
            </section>
            <div v-if="matching" class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                <SubscriptionCard :misub="source" read-only>
                    <template #managed-actions><div class="mt-3 flex flex-wrap gap-2"><CopyButton variant="outline" :value="canImport ? workspace.subscription : ''" :disabled="!canImport" label="复制订阅链接" /><button :class="button" :disabled="!canImport" @click="qrcode(workspace.subscription, '个人订阅')">二维码</button></div></template>
                </SubscriptionCard>
            </div>
            <EmptyState v-else :total-count="1" :filtered-count="0" @reset="search = ''" />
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
                <div class="flex flex-wrap items-center justify-between gap-3">
                    <div class="flex items-center gap-3"><h2 class="text-xl font-bold">我的订阅组</h2><span class="rounded-full bg-gray-100 px-2.5 py-0.5 text-sm font-semibold dark:bg-white/10">1</span></div>
                    <button :class="button" :disabled="loading" @click="refresh">刷新列表</button>
                </div>
                <input v-model="search" aria-label="搜索订阅组" placeholder="搜索名称、备注或 ID" class="mt-4 w-full rounded-lg border border-gray-200 bg-transparent px-3 py-2.5 text-sm dark:border-white/10">
            </section>
            <div v-if="matching" class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                <ProfileCard :profile="profile" :can-copy="canImport" read-only @open-copy="copy(workspace.subscription)" @preview="router.push('/dashboard/nodes')" @qrcode="qrcode(workspace.subscription, profile.name)" />
                <RightPanel managed-mode :managed-subscription="workspace.subscription" :managed-active="canImport" :managed-loading="loading" @qrcode="qrcode" />
            </div>
            <EmptyState v-else :total-count="1" :filtered-count="0" @reset="search = ''" />
        </template>
        <p v-if="loading && user" role="status" class="text-sm text-gray-500">正在后台更新；当前显示最近一次同步结果。</p>
        <p v-if="workspace?.error && user" role="alert" class="text-sm text-red-600">{{ workspace.error }} <button class="underline" @click="refresh">重试</button></p>
        <p v-if="notice" class="text-sm text-gray-500" role="status">{{ notice }}</p>
        <QRCodeModal v-if="showQR" v-model:show="showQR" :url="qrUrl" :title="qrTitle" />
    </div>
</template>
