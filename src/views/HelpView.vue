<script setup>
    const stats = [
        { label: '节点地区', value: '3 地', note: '日本 / 美国 / 新加坡', color: '#e11d2e', icon: '◎' },
        { label: '线路数量', value: '8 条', note: '每人完整线路', color: '#22c55e', icon: '≡' },
        { label: '月流量', value: '200 GB', note: '三地共享计量', color: '#0ea5e9', icon: '◐' },
        { label: '支持客户端', value: '3 种', note: 'Clash / Shadowrocket / Surge', color: '#f97316', icon: '▣' },
    ];
    const clients = [
        {
            name: 'Clash（Windows / macOS / Android）',
            steps: [
                '复制管理员发给你的订阅链接，或在面板里点「一键导入 Clash」',
                'Clash Verge：左侧「订阅」→ 粘贴链接 → 导入',
                '在「代理」里选一个节点，开启系统代理即可',
                '更新订阅：订阅卡片上点刷新按钮',
            ],
        },
        {
            name: 'Shadowrocket（iOS）',
            steps: [
                '复制订阅链接，或在面板里点「一键导入 Shadowrocket」',
                '打开 Shadowrocket，右上角 + → 类型选 Subscribe → 粘贴链接 → 完成',
                '选中订阅里的节点，打开顶部开关',
                '更新订阅：左滑订阅 → 更新',
            ],
        },
        {
            name: 'Surge（iOS / macOS）',
            steps: [
                '复制订阅链接，或在面板里点「一键导入 Surge」',
                'Surge 首页「从 URL 下载配置」→ 粘贴链接',
                '选中配置后开启开关',
            ],
        },
    ];
</script>

<template>
    <main class="mx-auto max-w-3xl px-4 py-10">
        <div class="rounded-lg bg-red-600 px-4 py-3 text-sm font-medium text-white">
            新手上路？先看下面对应客户端的导入步骤，轻松上手！
        </div>
        <div class="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div v-for="stat in stats" :key="stat.label" class="rounded-lg bg-white p-4 shadow-sm dark:bg-gray-800">
                <div class="flex items-center gap-3">
                    <div class="flex h-12 w-12 items-center justify-center rounded-xl text-white" :style="{ background: stat.color }">
                        {{ stat.icon }}
                    </div>
                    <div>
                        <div class="text-xs text-gray-500 dark:text-gray-400">{{ stat.label }}</div>
                        <div class="text-xl font-bold text-gray-900 dark:text-white">{{ stat.value }}</div>
                    </div>
                </div>
                <div class="mt-3 rounded bg-gray-50 px-2 py-1 text-xs text-gray-500 dark:bg-white/5 dark:text-gray-400">{{ stat.note }}</div>
            </div>
        </div>
        <h1 class="mt-8 text-2xl font-bold text-gray-900 dark:text-white">使用教程</h1>
        <p class="mt-2 text-sm text-gray-500 dark:text-gray-400">
            Swift Cloud 仅供朋友同事使用。订阅链接每人独立，请勿转发；链接泄露或失效请直接联系管理员重置。
        </p>

        <section
            class="mt-6 rounded-2xl border border-red-200 bg-red-50 p-4 dark:border-red-500/30 dark:bg-red-500/10"
        >
            <h2 class="text-sm font-semibold text-red-700 dark:text-red-300">公告</h2>
            <p class="mt-1 text-sm text-red-600 dark:text-red-200">
                节点覆盖日本、美国、新加坡。维护或线路变更会在这里通知。
            </p>
        </section>

        <section v-for="client in clients" :key="client.name" class="mt-8">
            <h2 class="text-lg font-semibold text-gray-900 dark:text-white">{{ client.name }}</h2>
            <ol class="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
                <li v-for="step in client.steps" :key="step">{{ step }}</li>
            </ol>
        </section>

        <section class="mt-8 rounded-2xl border border-gray-200 bg-white/70 p-4 dark:border-white/10 dark:bg-gray-800/60">
            <h2 class="text-sm font-semibold text-gray-900 dark:text-white">声明</h2>
            <ul class="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
                <li>本服务仅供朋友同事个人使用，不对外开放注册与售卖。</li>
                <li>订阅链接每人独立，请勿转发、共享或转售；多地同时使用会被提醒，严重者停用。</li>
                <li>请勿用于违法违规用途；因滥用导致节点或账号异常，管理员可直接停用且不另行通知。</li>
                <li>节点为自建线路，速度与可用性不作保证，维护期间可能短暂中断。</li>
                <li>重要数据请自行备份，服务到期或停用后不提供数据导出。</li>
            </ul>
        </section>

        <section class="mt-8">
            <h2 class="text-lg font-semibold text-gray-900 dark:text-white">常见问题</h2>
            <ul class="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
                <li>导入后没节点：先更新一次订阅，还不行就找管理员。</li>
                <li>某个节点连不上：换同地区的另一条线路，节点会不定期维护。</li>
                <li>流量和到期：客户端订阅信息里可查看已用流量与到期日。</li>
                <li>不要把订阅链接分享给别人，多地同时使用会被提醒，严重会停用。</li>
            </ul>
        </section>
    </main>
</template>
