<script setup>
import { onMounted, ref } from 'vue'
const clients = ref([])
const state = ref('')
async function load(){
    state.value='正在获取下载地址…'
    try {
        const res=await fetch('/api/clients',{cache:'no-store'})
        const result=await res.json()
        if(!res.ok || !result.success || !Array.isArray(result.data)) throw new Error()
        clients.value=result.data.filter(item=>/clash|^v2ray|^shadowrocket|^surge/i.test(item.name)
            && /^https:\/\//i.test(item.url))
        state.value=clients.value.length?'':'暂无可用下载地址'
    } catch { state.value='暂时无法获取下载地址' }
}
onMounted(load)
</script>
<template>
  <section class="downloads mt-5 rounded-3xl border border-gray-200 bg-white p-5 sm:p-7 dark:border-gray-700 dark:bg-gray-900">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 class="text-lg font-bold">客户端下载</h2>
      <RouterLink to="/help" v-if="$route.path!=='/help'" class="text-sm">导入教程 ↗</RouterLink>
    </div>
    <p class="mt-2 text-sm opacity-80">选择适合设备的版本。商店上架地区及价格以下载页为准。</p>
    <p v-if="state" class="mt-4">{{state}} <button @click="load">刷新</button></p>
    <div class="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <a v-for="client in clients" :key="client.id" :href="client.url" target="_blank" rel="noopener noreferrer"
          class="flex items-center gap-3 rounded-xl border border-gray-200 p-3 transition-colors hover:border-red-400 dark:border-gray-700">
        <img v-if="client.icon?.startsWith('/icons/clients/')" width="36" height="36" :src="client.icon" alt="">
        <span v-else class="grid h-9 w-9 place-items-center rounded-xl bg-red-600 font-bold text-white">{{client.name[0]}}</span>
        <span class="min-w-0 flex-1">
          <strong class="block text-sm">{{client.name}}</strong>
          <small class="block opacity-75">{{client.platforms?.map(p=>({windows:'Windows',ios:'iOS',android:'Android',macos:'macOS',linux:'Linux',harmonyos:'HarmonyOS'}[p]||p)).join(' · ')}}</small>
        </span>
        <span aria-hidden="true">↗</span>
      </a>
    </div>
  </section>
</template>
