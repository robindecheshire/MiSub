<script setup>
import SwiftAccounts from '../components/SwiftAccounts.vue'
import ClientSettings from '../components/settings/sections/ClientSettings.vue'
</script>

<template>
  <div>
    <SwiftAccounts admin />
    <details class="mt-5">
        <summary class="mb-3 cursor-pointer rounded-2xl bg-white p-5 font-semibold dark:bg-gray-900">管理客户端下载</summary>
        <ClientSettings />
    </details>
  </div>
</template>
