<script setup>
import { onMounted, onUnmounted, ref } from 'vue';
import SwiftImport from './SwiftImport.vue';

const props = defineProps({
    token: { type: String, required: true },
    subscription: { type: String, required: true },
});

const sections = ['机场订阅', '手动节点', '我的订阅'];
const section = ref(sections[0]);
const nodes = ref(null);
const loading = ref(false);
const error = ref('');
const notice = ref('');
const lifetime = new AbortController();

onMounted(load);
onUnmounted(() => lifetime.abort());

async function load() {
    loading.value = true;
    error.value = '';
    try {
        const response = await fetch('/api/swift/v1/workspace', {
            headers: { Authorization: 'Bearer ' + props.token },
            credentials: 'omit',
            cache: 'no-store',
            redirect: 'error',
            signal: AbortSignal.any([lifetime.signal, AbortSignal.timeout(12000)]),
        });
        if (!response.ok) throw new Error('Workspace unavailable');
        const workspace = await response.json();
        if (!Array.isArray(workspace.nodes)) throw new Error('Invalid workspace');
        if (!lifetime.signal.aborted) nodes.value = workspace.nodes;
    } catch {
        if (!lifetime.signal.aborted) error.value = '暂时无法载入订阅节点，请重试。';
    } finally {
        loading.value = false;
    }
}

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
    <section class="misub-radius-lg border border-gray-100/80 bg-white/85 p-4 shadow-sm sm:p-5 dark:border-white/10 dark:bg-gray-900/75">
        <div role="group" aria-label="个人订阅资料" class="mb-4 flex flex-wrap gap-2">
            <button
                v-for="item in sections"
                :key="item"
                type="button"
                :aria-pressed="section === item"
                class="misub-radius-md px-3 py-2 text-sm font-medium"
                :class="section === item ? 'bg-primary-600 text-white' : 'bg-gray-100 dark:bg-gray-800'"
                @click="section = item; notice = ''"
            >
                {{ item }}
            </button>
        </div>
        <div v-if="section === '机场订阅'" class="flex flex-wrap items-center gap-3">
            <strong>Swift Cloud</strong>
            <span v-if="nodes" class="text-sm text-gray-500 dark:text-gray-400">{{ nodes.length }} 条线路</span>
            <button type="button" class="text-sm text-primary-600 dark:text-primary-400" @click="copy(subscription)">复制订阅链接</button>
        </div>
        <template v-else-if="section === '手动节点'">
            <ul v-if="nodes" class="divide-y divide-gray-200 dark:divide-gray-700">
                <li v-for="(node, index) in nodes" :key="index" class="flex flex-wrap items-center gap-3 py-3 text-sm">
                    <strong>{{ node.name }}</strong>
                    <span class="text-gray-500 dark:text-gray-400">{{ node.type }}</span>
                    <button type="button" class="ml-auto text-primary-600 dark:text-primary-400" @click="copy(node.clash)">复制 Clash 节点配置</button>
                </li>
            </ul>
        </template>
        <template v-else>
            <h2 class="font-semibold">Swift Cloud · 全部线路</h2>
            <SwiftImport :url="subscription" />
        </template>
        <p v-if="loading" role="status" class="mt-3 text-sm">正在读取个人订阅节点…</p>
        <p v-if="error" role="alert" class="mt-3 text-sm">
            {{ error }}
            <button type="button" class="text-primary-600 dark:text-primary-400" @click="load">重试</button>
        </p>
        <p v-if="notice" role="status" class="mt-3 text-sm">{{ notice }}</p>
    </section>
</template>
