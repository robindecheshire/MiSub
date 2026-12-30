<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import StatCards from './features/Dashboard/StatCards.vue';
import SwiftImport from './SwiftImport.vue';
import { formatSwiftBytes as formatBytes, memberWorkspace, refreshMemberWorkspace } from '../stores/member-workspace.js';

const route = useRoute();
const router = useRouter();
const notice = ref('');
const search = ref('');
const workspace = memberWorkspace;
const user = computed(() => workspace.value?.usage.users[0]);
const used = computed(() => (user.value?.up ?? 0) + (user.value?.down ?? 0));
const total = computed(() => user.value?.total ?? 0);
const active = computed(() => used.value < total.value);
const traffic = computed(() => ({
    used: formatBytes(used.value),
    total: formatBytes(total.value),
    percentage: total.value ? Math.min(100, 100 * used.value / total.value) : 0,
}));
const nodes = computed(() => workspace.value?.nodes ?? []);
const filteredNodes = computed(() => {
    const query = search.value.trim().toLowerCase();
    return nodes.value.filter(({ name, type }) => (name + ' ' + type).toLowerCase().includes(query));
});
const syncedAt = computed(() => new Date(workspace.value.usage.updated * 1000).toLocaleTimeString());
const regionNames = { JP: '东京', US: '俄勒冈', SG: '新加坡' };
const card = 'misub-radius-lg border border-gray-100/80 bg-white/90 p-5 shadow-sm dark:border-white/10 dark:bg-gray-900/75';
let refreshTimer;

onMounted(() => {
    if (!workspace.value?.nodes) refreshMemberWorkspace();
    refreshTimer = setInterval(() => refreshMemberWorkspace({ refreshUsage: true }), 60000);
});
onUnmounted(() => clearInterval(refreshTimer));
watch(() => route.path, () => {
    notice.value = '';
    search.value = '';
});

async function copy(value) {
    try {
        await navigator.clipboard.writeText(value);
        notice.value = '已复制';
    } catch {
        notice.value = '复制失败，请检查浏览器剪贴板权限。';
    }
}
</script>

<template>
    <div v-if="workspace" class="space-y-6">
        <template v-if="route.name === 'Dashboard'">
            <section :class="card" class="relative overflow-hidden">
                <div aria-hidden="true" class="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary-500 via-orange-400 to-amber-400"></div>
                <div class="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 class="text-2xl font-bold">仪表盘</h1>
                        <p class="mt-1 text-sm text-gray-500 dark:text-gray-400">
                            {{ active ? '订阅正常' : '订阅暂停或额度已用完' }} · 同步于 {{ syncedAt }}
                        </p>
                    </div>
                    <button type="button" class="misub-radius-md border border-gray-200 px-4 py-2 text-sm dark:border-gray-700" :disabled="workspace.loading" @click="refreshMemberWorkspace({ refreshUsage: true })">刷新</button>
                </div>
            </section>

            <StatCards
                :formatted-total-remaining-traffic="formatBytes(Math.max(0, total - used))"
                :traffic-stats="traffic"
                :active-subscriptions-count="active ? 1 : 0"
                :subscriptions-count="1"
                :total-nodes-count="nodes.length"
                nodes-path="/dashboard/nodes"
                :active-profiles-count="1"
                @navigate="(path) => router.push(path)"
            />

            <div class="grid gap-6 lg:grid-cols-[2fr_1fr] lg:items-start">
                <section :class="card">
                    <h2 class="text-lg font-bold">本月用量</h2>
                    <p class="mt-3 text-sm">上传 {{ formatBytes(user?.up ?? 0) }} · 下载 {{ formatBytes(user?.down ?? 0) }}</p>
                    <div v-for="(region, code) in user?.regions" :key="code" class="mt-4">
                        <div class="flex flex-wrap justify-between gap-2 text-sm">
                            <strong>{{ regionNames[code] ?? code }}</strong>
                            <span>剩余 {{ formatBytes(Math.max(0, region.total - region.up - region.down)) }} / {{ formatBytes(region.total) }}</span>
                        </div>
                        <progress v-if="region.total" class="mt-2 block h-2 w-full accent-primary-500" :aria-label="regionNames[code] ?? code" :value="region.up + region.down" :max="region.total"></progress>
                    </div>
                </section>
                <section :class="card">
                    <h2 class="text-lg font-bold">生成订阅链接</h2>
                    <p class="mt-2 text-sm font-medium">Swift Cloud · 全部线路</p>
                    <SwiftImport v-if="active" :url="workspace.subscription" />
                </section>
            </div>
        </template>

        <template v-else-if="route.name === 'SubscriptionGroups'">
            <section :class="card">
                <h1 class="text-2xl font-bold">机场订阅 <span class="text-sm font-medium text-gray-500">{{ active ? 1 : 0 }}/1</span></h1>
            </section>
            <section :class="card" class="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h2 class="font-semibold">Swift Cloud</h2>
                    <p class="mt-1 text-sm text-gray-500 dark:text-gray-400">{{ nodes.length }} 条线路 · {{ traffic.used }} / {{ traffic.total }}</p>
                </div>
                <button type="button" class="text-sm text-primary-600 dark:text-primary-400" @click="copy(workspace.subscription)">复制订阅链接</button>
            </section>
        </template>

        <template v-else-if="route.name === 'ManualNodes'">
            <section :class="card" class="flex flex-wrap items-center justify-between gap-3">
                <h1 class="text-2xl font-bold">手动节点 <span class="text-sm font-medium text-gray-500">{{ nodes.length }}</span></h1>
                <input v-model="search" type="search" aria-label="搜索节点" placeholder="搜索节点…" class="misub-radius-md border border-gray-200 bg-transparent px-3 py-2 text-sm dark:border-gray-700">
            </section>
            <ul v-if="filteredNodes.length" :class="card" class="divide-y divide-gray-200 dark:divide-gray-700">
                <li v-for="(node, index) in filteredNodes" :key="index" class="flex flex-wrap items-center gap-3 py-3 text-sm">
                    <strong>{{ node.name }}</strong>
                    <span class="text-gray-500 dark:text-gray-400">{{ node.type }}</span>
                    <button type="button" class="ml-auto text-primary-600 dark:text-primary-400" @click="copy(node.clash)">复制 Clash 节点配置</button>
                </li>
            </ul>
            <p v-else-if="workspace.nodes && !workspace.loading" :class="card">{{ search ? '没有找到符合条件的节点。' : '当前没有可用的节点。' }}</p>
        </template>

        <template v-else>
            <section :class="card">
                <h1 class="text-2xl font-bold">我的订阅组 <span class="text-sm font-medium text-gray-500">1</span></h1>
            </section>
            <section :class="card">
                <h2 class="font-semibold">Swift Cloud · 全部线路</h2>
                <SwiftImport v-if="active" :url="workspace.subscription" />
                <p v-else class="mt-2 text-sm text-gray-500">订阅暂不可导入。</p>
            </section>
        </template>

        <p v-if="workspace.loading" role="status" class="text-sm">正在读取个人订阅节点…</p>
        <p v-if="workspace.error" role="alert" class="text-sm">
            {{ workspace.error }}
            <button type="button" class="text-primary-600 dark:text-primary-400" @click="refreshMemberWorkspace({ refreshUsage: true })">重试</button>
        </p>
        <p v-if="notice" role="status" class="text-sm">{{ notice }}</p>
    </div>
</template>
