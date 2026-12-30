<script setup>
import { computed, onMounted, ref } from 'vue';
import { swiftDownloads } from '../constants/swift-clients.js';
import { useSessionStore } from '../stores/session.js';
import { memberWorkspace } from '../stores/member-workspace.js';
const sessionStore = useSessionStore();
const isAdmin = computed(() => sessionStore.sessionState === 'loggedIn' && !memberWorkspace.value);
const authorized = computed(() => isAdmin.value || !!memberWorkspace.value);
const configured = ref([]);
const clients = computed(() => swiftDownloads(configured.value));
async function load(){
    if (!isAdmin.value) return; // Members receive the built-in official catalog; admin-only custom catalog stays private.
    try {
        const res=await fetch('/api/clients',{cache:'no-store'});
        const result=await res.json();
        if(res.ok && result.success && Array.isArray(result.data)) configured.value=result.data;
    } catch { /* Official built-in downloads remain available. */ }
}
onMounted(load);
const platformNames = {windows:'Windows',ios:'iOS',android:'Android',macos:'macOS',linux:'Linux',harmonyos:'HarmonyOS'};
</script>
<template>
    <section v-if="authorized" class="downloads rounded-2xl border border-gray-200/80 bg-white/90 p-5 sm:p-6 dark:border-gray-700 dark:bg-gray-900" data-testid="official-downloads">
        <div class="flex flex-wrap items-center justify-between gap-2">
            <h2 class="text-lg font-bold">客户端下载</h2>
            <RouterLink to="/help" v-if="$route.path!=='/help'" class="text-sm font-medium text-primary-600">导入教程 ↗</RouterLink>
        </div>
        <p class="mt-2 text-sm text-gray-500 dark:text-gray-400">选择适合设备的客户端，跳转至官方发布页、官网或应用商店。</p>
        <div class="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            <a v-for="client in clients" :key="client.id" :href="client.url" target="_blank" rel="noopener noreferrer"
                :data-client="client.id" class="flex min-w-0 min-h-[88px] items-center gap-3 rounded-xl border border-gray-200 p-3 sm:p-4 transition-colors hover:border-primary-400 hover:bg-primary-50/40 dark:border-gray-700 dark:hover:bg-white/5">
                <img v-if="client.icon?.startsWith('/icons/clients/')" width="40" height="40" :src="client.icon" class="h-10 w-10 shrink-0 rounded-lg object-contain bg-white" alt="">
                <span v-else class="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary-600 font-bold text-white">{{ client.name[0] }}</span>
                <span class="min-w-0 flex-1">
                    <strong class="block text-sm font-semibold">{{ client.name }}</strong>
                    <small class="mt-1 block text-xs leading-relaxed text-gray-500 dark:text-gray-400">{{ client.platforms?.map(p => platformNames[p.toLowerCase()] || p).join(' · ') }}</small>
                </span>
                <span class="shrink-0 text-gray-400" aria-hidden="true">↗</span>
            </a>
        </div>
    </section>
</template>
