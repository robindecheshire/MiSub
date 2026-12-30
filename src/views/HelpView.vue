<script setup>
    import SwiftDownloads from '../components/SwiftDownloads.vue';
    const stats = [
        { label: '节点地区', value: '3 地', note: '日本 / 美国 / 新加坡', color: '#e11d2e', icon: '◎' },
        { label: '线路数量', value: '8 条', note: '每人完整线路', color: 'var(--color-orange-700)', icon: '≡' },
        { label: '月流量', value: '按账户', note: '三地共享计量', color: 'var(--color-amber-700)', icon: '◐' },
        { label: '导入格式', value: '4 种', note: 'Clash / V2Ray / Shadowrocket / Surge', color: '#f97316', icon: '▣' },
    ];
    const clients = [
        {
            name: 'Clash（Windows / macOS / Android）',
            steps: [
                '复制管理员发给你的订阅链接，或在面板里点「Clash → 一键导入 Clash」',
                'Clash Verge：左侧「订阅」→ 粘贴链接 → 导入',
                '在「代理」里选一个节点，开启系统代理即可',
                '更新订阅：订阅卡片上点刷新按钮',
            ],
        },
        {
            name: 'V2Ray（v2rayN / v2rayNG）',
            steps: [
                '在便捷导入中选择 V2Ray。Android 可选择一键导入 v2rayNG。',
                '使用 v2rayN 时，复制 V2Ray 链接，在「订阅分组」中新增分组并粘贴地址。',
                '保存后更新订阅，选择线路。如客户端无法识别某种协议，请使用支持该协议的版本。',
            ],
        },
        {
            name: 'Shadowrocket（iOS）',
            steps: [
                '复制订阅链接，或在面板里点「Shadowrocket → 一键导入 Shadowrocket」',
                '打开 Shadowrocket，右上角 + → 类型选 Subscribe → 粘贴链接 → 完成',
                '选中订阅里的节点，打开顶部开关',
                '更新订阅：左滑订阅 → 更新',
            ],
        },
        {
            name: 'Surge（iOS / macOS）',
            steps: [
                '复制订阅链接，或在面板里点「Surge → 一键导入 Surge」',
                'Surge 首页「从 URL 下载配置」→ 粘贴链接',
                '选中配置后开启开关',
            ],
        },
    ];
</script>

<template>
    <main class="mx-auto max-w-3xl px-4 py-10">
        <RouterLink to="/account" class="mb-5 inline-block rounded-full bg-red-600 px-5 py-3 text-white">查看用量与一键导入 →</RouterLink>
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
            订阅仅限本人使用，请妥善保管链接。更换设备时可以使用原链接重新导入。
        </p>

        <section
            class="mt-6 rounded-2xl border border-red-200 bg-red-50 p-4 dark:border-red-500/30 dark:bg-red-500/10"
        >
            <h2 class="text-sm font-semibold text-red-700 dark:text-red-300">公告</h2>
            <p class="mt-1 text-sm text-red-600 dark:text-red-200">
                节点覆盖日本、美国、新加坡。维护或线路变更会在这里通知。
            </p>
        </section>

        <SwiftDownloads />
        <section v-for="client in clients" :key="client.name" class="mt-8">
            <h2 class="text-lg font-semibold text-gray-900 dark:text-white">{{ client.name }}</h2>
            <ol class="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
                <li v-for="step in client.steps" :key="step">{{ step }}</li>
            </ol>
        </section>

        <section class="mt-8">
            <h2 class="text-lg font-semibold text-gray-900 dark:text-white">常见问题</h2>
            <ul class="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
                <li>导入后没节点：先更新一次订阅，还不行就找管理员。</li>
                <li>某个节点连不上：换同地区的另一条线路，节点会不定期维护。</li>
                <li>流量查询：在「我的订阅」查看本月已用和剩余额度。</li>
                <li>不要把订阅链接分享给别人，请妥善保管。</li>
            </ul>
        </section>
    </main>
</template>
