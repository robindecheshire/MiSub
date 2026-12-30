<script setup>
    import { ref, computed } from 'vue';
    import { useUIStore } from '../../stores/ui.js';
    import { useI18n } from '../../i18n/index.js';
    import { getProfileShareIdentifier } from '../../utils/profile-link.js';
    import CopyButton from '../ui/CopyButton.vue';
    import SwiftLink from '../SwiftLink.vue';
    import SwiftImport from '../SwiftImport.vue';
    import { loadAdminLink, SWIFT_SUBSCRIPTION_ORIGIN } from '../../lib/adminLink.js';

    const props = defineProps({
        managedMode: Boolean,
        managedLoading: Boolean,
        managedSubscription: String,
        managedActive: Boolean,
        config: Object,
        profiles: Array,
        compact: {
            type: Boolean,
            default: false,
        },
    });

    const emit = defineEmits(['qrcode']);

    const uiStore = useUIStore();
    const { t } = useI18n();

    const formats = computed(() => (props.managedMode || props.managedSubscription) ? ['universal', 'Clash', 'V2Ray', 'Shadowrocket', 'Surge'] : ['universal', 'Clash', 'Shadowrocket', 'Surge']);
    const selectedFormat = ref('universal');
    const selectedId = ref('default');
    const managed = computed(() => props.managedMode || !!props.managedSubscription);
    const effectiveProfiles = computed(() => managed.value ? [] : (props.profiles || []));
    const personalSubscription = Symbol('personal subscription');
    const loadPersonalLink = (account) => loadAdminLink(SWIFT_SUBSCRIPTION_ORIGIN, account);
    const openImport = ref('');
    const showManagedImport = ref(false);
    const copyImportLink = async (url) => { await navigator.clipboard.writeText(url); openImport.value = ''; };

    const formatLabel = (format) => {
        if (format === 'universal') return t('dashboard.linkCard.universalFormat');
        if (format === 'singbox-new') return t('dashboard.linkCard.singboxNewFormat');
        if (format === 'singbox-legacy') return t('dashboard.linkCard.singboxLegacyFormat');
        return format;
    };
    const isSingboxFormat = computed(() =>
        ['singbox-new', 'singbox-legacy'].includes(selectedFormat.value)
    );
    const singboxVersionLabel = computed(() =>
        selectedFormat.value === 'singbox-legacy' ? 'sing-box 1.12–1.13' : 'sing-box 1.14+'
    );
    const isStableToken = (value) =>
        typeof value === 'string' &&
        value.trim() === value &&
        value !== 'auto' &&
        /^[a-zA-Z0-9-_]+$/.test(value);

    const hasProfiles = computed(() => (props.profiles || []).length > 0);
    const mainTokenReady = computed(() => isStableToken(props.config?.mytoken));
    const profileTokenReady = computed(() => isStableToken(props.config?.profileToken));

    const setupTasks = computed(() => {
        const tasks = [];
        if (managed.value) return tasks;
        if (!mainTokenReady.value) {
            tasks.push({
                id: 'main-token',
                title: t('dashboard.linkCard.mainTokenTitle'),
                description: t('dashboard.linkCard.mainTokenDesc'),
                to: '/dashboard/settings?focus=mytoken',
            });
        }
        if (!hasProfiles.value) {
            tasks.push({
                id: 'profile',
                title: t('dashboard.linkCard.profileTitle'),
                description: t('dashboard.linkCard.profileDesc'),
                to: '/dashboard/subscriptions?focus=profiles',
            });
        }
        if (hasProfiles.value && !profileTokenReady.value) {
            tasks.push({
                id: 'profile-token',
                title: t('dashboard.linkCard.profileTokenTitle'),
                description: t('dashboard.linkCard.profileTokenDesc'),
                to: '/dashboard/settings?focus=profileToken',
            });
        }
        return tasks;
    });

    const hasSetupTasks = computed(() => setupTasks.value.length > 0);

    const requiredToken = computed(() => {
        return selectedId.value === 'default'
            ? {
                  type: 'mytoken',
                  value: props.config?.mytoken,
                  name: t('dashboard.linkCard.tokenNameMain'),
              }
            : {
                  type: 'profileToken',
                  value: props.config?.profileToken,
                  name: t('dashboard.linkCard.tokenNameShare'),
              };
    });

    const isLinkValid = computed(() => managed.value ? (props.managedActive && !!props.managedSubscription) : isStableToken(requiredToken.value.value));

    const subLink = computed(() => {
        if (managed.value) {
            if (!props.managedActive) return '订阅暂不可导入';
            return props.managedSubscription + (selectedFormat.value === 'universal' ? '' : '?format=' + (selectedFormat.value === 'V2Ray' ? 'base64' : selectedFormat.value.toLowerCase()));
        }
        if (!isLinkValid.value) {
            return t('dashboard.linkCard.configureTokenFirst', { name: requiredToken.value.name });
        }

        const origin = window.location.origin;
        const token = requiredToken.value.value;
        let baseUrl =
            selectedId.value === 'default'
                ? `${origin}/${token}`
                : `${origin}/${token}/${selectedId.value}`;

        if (selectedFormat.value === 'universal') {
            return baseUrl;
        }

        if (selectedFormat.value === 'singbox-new') {
            return `${baseUrl}?singbox`;
        }
        if (selectedFormat.value === 'singbox-legacy') {
            return `${baseUrl}?singbox&sbver=legacy`;
        }

        const targetMapping = { QuanX: 'quanx', Shadowrocket: 'base64' };
        const formatKey = targetMapping[selectedFormat.value] || selectedFormat.value.toLowerCase();
        return `${baseUrl}?${formatKey}`;
    });

    const importLinks = computed(() => {
        if (!isLinkValid.value) return [];
        const origin = window.location.origin;
        const token = requiredToken.value.value;
        const base =
            selectedId.value === 'default'
                ? `${origin}/${token}`
                : `${origin}/${token}/${selectedId.value}`;
        const clashUrl = `${base}?clash`;
        const srUrl = `${base}?base64`;
        const surgeUrl = `${base}?surge`;
        return [
            {
                name: 'Clash 订阅链接', copyLabel: '复制 Clash 订阅链接', copyUrl: clashUrl,
                href: `clash://install-config?url=${encodeURIComponent(clashUrl)}&name=${encodeURIComponent('Swift Cloud')}`,
            },
            {
                name: 'Shadowrocket 订阅链接', copyLabel: '复制 Shadowrocket 订阅链接', copyUrl: srUrl,
                href: `shadowrocket://add/sub://${btoa(srUrl)}?remark=${encodeURIComponent('Swift Cloud')}`,
            },
            {
                name: 'Surge 订阅链接', copyLabel: '复制 Surge 订阅链接', copyUrl: surgeUrl,
                href: `surge:///install-config?url=${encodeURIComponent(surgeUrl)}`,
            },
        ];
    });

    // 二维码用的链接。sing-box 官方 App 的扫码只认 sing-box://import-remote-profile
    // 这种深链（见 sing-box 客户端规范与 libbox 的 GenerateRemoteProfileImportLink），
    // 普通 https 订阅地址扫码会被拒（"Not a valid sing-box remote profile URI"）。
    // 注意：sing-box:// 深链只有官方 sing-box App（SFA/SFM）会处理，
    // 其它用 sing-box 内核的客户端（Hiddify、Karing 等）并不认这个 scheme，
    // 它们仍用普通 https 订阅地址。所以只在格式选了 Sing-Box 时转成深链，
    // 其它格式保持原样，避免把其它客户端的扫码也搞坏。
    const qrLink = computed(() => {
        if (!isSingboxFormat.value || !isLinkValid.value) {
            return subLink.value;
        }
        const baseProfileName =
            selectedId.value === 'default'
                ? 'Swift Cloud'
                : (props.profiles || []).find(
                      (p) => getProfileShareIdentifier(p) === selectedId.value
                  )?.name || 'Swift Cloud';
        const profileName = `${baseProfileName} (${singboxVersionLabel.value})`;
        return `sing-box://import-remote-profile?url=${encodeURIComponent(subLink.value)}#${encodeURIComponent(profileName)}`;
    });

    const qrTitle = computed(() =>
        isSingboxFormat.value
            ? `${t('dashboard.linkCard.qrTitle')} · ${formatLabel(selectedFormat.value)}`
            : t('dashboard.linkCard.qrTitle')
    );
</script>

<template>
    <div>
        <div
            class="bg-white/90 dark:bg-gray-900/80 backdrop-blur-md misub-radius-lg border border-gray-100/80 dark:border-white/10 shadow-sm transition-all duration-300"
            :class="compact ? 'p-4' : 'p-6'"
        >
            <h3
                class="font-bold text-gray-900 dark:text-white mb-4 list-item-animation"
                :class="compact ? 'text-base' : 'text-lg'"
                style="--delay-index: 0"
            >
                {{ t('dashboard.linkCard.title') }}
            </h3>

            <div
                v-if="selectedId !== personalSubscription && hasSetupTasks"
                class="mb-4 rounded-[var(--misub-radius-md)] border border-amber-200/80 bg-amber-50/80 p-3 text-amber-800 dark:border-amber-400/20 dark:bg-amber-500/10 dark:text-amber-200 list-item-animation"
                style="--delay-index: 1"
            >
                <p class="text-sm font-semibold">{{ t('dashboard.linkCard.setupTitle') }}</p>
                <div class="mt-2 grid gap-2">
                    <router-link
                        v-for="task in setupTasks"
                        :key="task.id"
                        :to="task.to"
                        class="block rounded-[var(--misub-radius-sm)] border border-current/15 bg-white/50 px-3 py-2 text-xs hover:bg-white/80 dark:bg-white/10 dark:hover:bg-white/15 transition-colors"
                    >
                        <span class="block font-semibold">{{ task.title }}</span>
                        <span class="mt-0.5 block opacity-80">{{ task.description }}</span>
                    </router-link>
                </div>
            </div>

            <div class="mb-4 list-item-animation" style="--delay-index: 2">
                <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{{
                    t('dashboard.linkCard.selectContent')
                }}</label>
                <select
                    v-model="selectedId"
                    class="w-full px-3 py-2.5 bg-white/80 dark:bg-gray-800/70 border border-gray-200/80 dark:border-white/10 misub-radius-lg shadow-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary-500/40 focus:border-primary-500 text-sm text-gray-900 dark:text-white input-enhanced"
                >
                    <option value="default">
                        {{ managed ? 'Swift Cloud · 全部线路' : t('dashboard.linkCard.defaultSubscription') }}
                    </option>
                    <option v-if="!managed" :value="personalSubscription">SC-Meter · 个人订阅</option>
                    <option
                        v-for="profile in effectiveProfiles"
                        :key="profile.id"
                        :value="getProfileShareIdentifier(profile)"
                    >
                        {{ profile.name }}
                    </option>
                </select>
            </div>

            <SwiftLink
                v-if="selectedId === personalSubscription"
                account="personal"
                :load-link="loadPersonalLink"
            />
            <div v-else class="mb-5 list-item-animation" style="--delay-index: 3">
                <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">{{
                    t('dashboard.linkCard.selectFormat')
                }}</label>
                <div class="grid gap-2" :class="compact ? 'grid-cols-2' : 'grid-cols-3'">
                    <button
                        v-for="(format, index) in formats"
                        :key="format"
                        @click="selectedFormat = format"
                        :aria-pressed="selectedFormat === format"
                        class="min-h-11 px-3 py-2.5 text-xs font-medium misub-radius-lg border transition-colors flex justify-center items-center text-center list-item-animation"
                        :style="{ '--delay-index': index }"
                        :class="[
                            selectedFormat === format
                                ? 'bg-primary-600 text-white border-primary-600 shadow-sm shadow-primary-500/30'
                                : 'bg-white/70 dark:bg-gray-800/60 text-gray-700 dark:text-gray-300 border-gray-200/70 dark:border-white/10 hover:bg-white dark:hover:bg-gray-800',
                        ]"
                    >
                        {{ formatLabel(format) }}
                    </button>
                </div>
            </div>

            <div v-if="selectedId !== personalSubscription" class="relative list-item-animation" style="--delay-index: 4">
                <!-- 链接不可用时用可换行的文本块展示原因，避免单行 input 把文案截断 -->
                <div
                    v-if="!isLinkValid"
                    class="w-full min-h-12 flex items-center text-sm leading-relaxed text-red-500 dark:text-red-500 bg-gray-100/80 dark:bg-gray-800/60 misub-radius-lg px-3 py-3 border border-gray-200/70 dark:border-white/10"
                >
                    {{ managed ? (managedLoading ? '正在后台验证订阅链接…' : '订阅暂不可导入，刷新后重试') : t('dashboard.linkCard.configureTokenFirst', { name: requiredToken.name }) }}
                </div>
                <input
                    v-else
                    type="text"
                    :value="managed ? '专属链接 · 点击右侧复制' : qrLink"
                    readonly
                    class="w-full min-h-12 text-sm text-gray-600 dark:text-gray-300 bg-gray-100/80 dark:bg-gray-800/60 misub-radius-lg pl-3 pr-24 py-3 border border-gray-200/70 dark:border-white/10 focus-visible:outline-hidden focus-visible:ring-2 font-mono input-enhanced focus-visible:ring-primary-500"
                    :aria-label="t('dashboard.linkCard.linkField')"
                />
                <div
                    v-if="isLinkValid"
                    class="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-1"
                >
                    <button
                        @click="$emit('qrcode', qrLink, qrTitle)"
                        :disabled="!isLinkValid"
                        class="flex h-11 w-11 items-center justify-center misub-radius-md text-gray-500 dark:text-gray-400 transition-colors duration-200"
                        :class="
                            isLinkValid
                                ? 'hover:text-primary-600 hover:bg-white/80 dark:hover:bg-gray-800'
                                : 'cursor-not-allowed'
                        "
                        :title="t('dashboard.linkCard.showQrCode')"
                        :aria-label="t('dashboard.linkCard.showQrCode')"
                    >
                        <svg
                            xmlns="http://www.w3.org/2000/svg"
                            class="h-5 w-5"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            stroke-width="1.5"
                        >
                            <path
                                stroke-linecap="round"
                                stroke-linejoin="round"
                                d="M3.75 4.875c0-.621.504-1.125 1.125-1.125h4.5c.621 0 1.125.504 1.125 1.125v4.5c0 .621-.504 1.125-1.125 1.125h-4.5A1.125 1.125 0 0 1 3.75 9.375v-4.5ZM3.75 14.625c0-.621.504-1.125 1.125-1.125h4.5c.621 0 1.125.504 1.125 1.125v4.5c0 .621-.504 1.125-1.125 1.125h-4.5a1.125 1.125 0 0 1-1.125-1.125v-4.5ZM13.5 4.875c0-.621.504-1.125 1.125-1.125h4.5c.621 0 1.125.504 1.125 1.125v4.5c0 .621-.504 1.125-1.125 1.125h-4.5A1.125 1.125 0 0 1 13.5 9.375v-4.5Z"
                            />
                            <path
                                stroke-linecap="round"
                                stroke-linejoin="round"
                                d="M6.75 6.75h.75v.75h-.75v-.75ZM6.75 16.5h.75v.75h-.75v-.75ZM16.5 6.75h.75v.75h-.75v-.75ZM13.5 13.5h.75v.75h-.75v-.75ZM13.5 19.5h.75v.75h-.75v-.75ZM19.5 13.5h.75v.75h-.75v-.75ZM19.5 19.5h.75v.75h-.75v-.75ZM16.5 16.5h.75v.75h-.75v-.75Z"
                            />
                        </svg>
                    </button>
                    <CopyButton
                        data-testid="managed-copy-link"
                        variant="icon"
                        :value="isLinkValid ? qrLink : ''"
                        :disabled="!isLinkValid"
                        :title="t('dashboard.linkCard.copyLink')"
                        class="h-11 w-11"
                    />
                </div>
            </div>

            <p
                v-if="!managed && selectedId !== personalSubscription && (!isLinkValid || requiredToken.value === 'auto')"
                class="text-xs text-yellow-600 dark:text-yellow-500 mt-2 list-item-animation"
                style="--delay-index: 5"
            >
                {{ t('dashboard.linkCard.hintPrefix') }}
                <span v-if="!isLinkValid">
                    {{ t('dashboard.linkCard.fixedTokenHint', { name: requiredToken.name }) }}
                    <router-link
                        to="/dashboard/settings"
                        class="font-bold underline hover:text-yellow-400"
                        >{{ t('dashboard.linkCard.settingsLink') }}</router-link
                    >
                    {{ t('dashboard.linkCard.fixedTokenHintSuffix', { name: requiredToken.name }) }}
                </span>
                <span
                    v-else-if="requiredToken.type === 'mytoken' && requiredToken.value === 'auto'"
                >
                    {{ t('dashboard.linkCard.autoTokenWarning') }}
                </span>
            </p>
            <div v-if="managed && managedActive" class="mt-4 border-t border-gray-100 pt-3 dark:border-white/10">
                <button type="button" class="text-sm font-medium text-primary-600 dark:text-primary-400" :aria-expanded="showManagedImport" @click="showManagedImport = !showManagedImport">{{ showManagedImport ? '收起便捷导入' : '便捷导入' }}</button>
                <SwiftImport v-if="showManagedImport" :url="managedSubscription" />
                <RouterLink v-else to="/help" class="float-right text-xs text-gray-500">使用教程 ↗</RouterLink>
            </div>
        </div>
    </div>
</template>

<style scoped>
    .fade-enter-active,
    .fade-leave-active {
        transition: opacity 0.2s ease;
    }
    .fade-enter-from,
    .fade-leave-to {
        opacity: 0;
    }
</style>
