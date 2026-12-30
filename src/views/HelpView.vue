<script setup>
import SwiftDownloads from '../components/SwiftDownloads.vue';
import { computed } from 'vue';
import { useSessionStore } from '../stores/session.js';
import { memberWorkspace } from '../stores/member-workspace.js';
const sessionStore = useSessionStore();
const authorized = computed(() => sessionStore.sessionState === 'loggedIn' || !!memberWorkspace.value);
const clients = [
    { name: 'Clash / Mihomo', supported: 'Clash Verge Rev、Clash Party、FlClash、ClashMI、ClashBox、Clash Meta for Android', steps: [
        '安装适合设备的客户端，进入仪表盘点击 Clash，若浏览器询问是否打开客户端，确认即可。',
        '也可以复制订阅链接，在客户端的订阅或配置页面选择从 URL 导入，保存并更新。',
        '选择节点，并在客户端开启所需的连接模式。'] },
    { name: 'V2Ray', supported: 'v2rayN、v2rayNG', steps: [
        'Android 设备可以点击仪表盘的 V2Ray 直接导入 v2rayNG。',
        'v2rayN 或未自动打开时，点击 V2Ray 后复制专用链接，在客户端的订阅分组添加地址并更新。',
        '选择一个客户端支持的节点后连接。'] },
    { name: 'Shadowrocket', supported: 'iOS', steps: [
        '点击仪表盘的 Shadowrocket，确认打开应用并添加订阅。',
        '手动导入时复制 Shadowrocket 专用链接，在应用右上角添加 Subscribe，再更新订阅。',
        '选择可用节点，打开连接开关。'] },
    { name: 'Surge', supported: 'iOS、macOS', steps: [
        '点击仪表盘的 Surge，确认从 URL 导入配置。',
        '手动导入时复制 Surge 专用链接，在配置页面选择从 URL 下载并保存。',
        '选择导入的配置并开启连接。'] },
    { name: 'Quantumult X', supported: 'iOS、macOS', steps: [
        '点击仪表盘的 Quantumult X，确认添加远程服务器资源。',
        '若未唤起客户端，可复制对应链接，在服务器资源中手动添加并更新。',
        '目前订阅提供兼容的 Shadowsocks 节点。'] },
    { name: 'sing-box', supported: '官方图形客户端', steps: [
        '点击仪表盘的 sing-box，确认导入远程配置。',
        '手动导入时复制 sing-box 专用地址，新建 Remote Profile 并更新。',
        '当前提供 SS 和 VLESS，暂不提供 HY2。'] },
    { name: 'Surfboard', supported: 'Android', steps: [
        '点击仪表盘的 Surfboard，确认导入配置。',
        '手动导入时复制 Surfboard 专用链接，在配置页面选择从 URL 导入。',
        '选择导入的配置，启动连接。'] },
];
</script>

<template>
    <main v-if="authorized" class="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6" data-testid="swift-help-page">
        <header>
            <h1 class="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">使用教程</h1>
            <p class="mt-3 text-sm leading-relaxed text-gray-500 dark:text-gray-400">先下载适合设备的客户端，再返回仪表盘使用对应的快速导入入口。订阅仅限本人使用，请妥善保管专属链接。</p>
        </header>

        <SwiftDownloads />

        <section aria-labelledby="import-instructions">
            <h2 id="import-instructions" class="mb-4 text-xl font-semibold text-gray-900 dark:text-white">导入说明</h2>
            <div class="grid gap-x-10 gap-y-5 grid-cols-1 lg:grid-cols-2">
                <article v-for="client in clients" :key="client.name" class="border-t border-gray-200/80 dark:border-gray-700 pt-4 min-w-0">
                    <h3 class="text-base font-semibold text-gray-900 dark:text-white">{{ client.name }}</h3>
                    <p class="mt-1 text-xs text-gray-500 dark:text-gray-400">{{ client.supported }}</p>
                    <ol class="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
                        <li v-for="step in client.steps" :key="step">{{ step }}</li>
                    </ol>
                </article>
            </div>
        </section>

        <section class="border-t border-gray-200/80 dark:border-gray-700 pt-5">
            <h2 class="text-lg font-semibold text-gray-900 dark:text-white">常见问题</h2>
            <ul class="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
                <li>没有节点：先更新订阅，检查客户端支持格式和账户额度。</li>
                <li>连接异常：尝试其他可用线路，仍有问题请联系管理员。</li>
                <li>用量和剩余流量在仪表盘查看；更换设备时可使用原链接重新导入。</li>
                <li>链接为个人凭证，请勿转发。若怀疑泄露，请联系管理员处理。</li>
            </ul>
        </section>
    </main>
</template>
