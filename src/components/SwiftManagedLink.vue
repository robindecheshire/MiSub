<script setup>
import { computed, ref, watch } from 'vue';
import { useI18n } from '../i18n/index.js';
import CopyButton from './ui/CopyButton.vue';
import BaseIcon from './ui/BaseIcon.vue';
import { SWIFT_SUBSCRIPTION_ORIGIN } from '../lib/adminLink.js';
import { managedClientImport } from '../lib/managedClientImport.js';

const props = defineProps({ subscription: String, active: Boolean, loading: Boolean });
const emit = defineEmits(['qrcode']);
const { t } = useI18n();
const formats = [
    { id: 'universal', label: 'universal', icon: '', key: '' },
    { id: 'Clash', label: 'Clash', icon: 'clash-original.png', key: 'clash' },
    { id: 'Shadowrocket', label: 'Shadowrocket', icon: 'shadowrocket-official.jpg', key: 'shadowrocket' },
    { id: 'Surge', label: 'Surge', icon: 'surge-official.jpg', key: 'surge' },
    { id: 'QuantumultX', label: 'Quantumult X', icon: 'quantumultx-official.jpg', key: 'quanx' },
    { id: 'Singbox', label: 'sing-box', icon: 'singbox-official.png', key: 'singbox' },
    { id: 'Surfboard', label: 'Surfboard', icon: 'surfboard-official.png', key: 'surfboard' },
    { id: 'V2Ray', label: 'V2Ray', icon: 'v2rayng-official.png', key: 'base64' },
];
const selected = ref(formats[0].id);
const current = computed(() => formats.find((format) => format.id === selected.value) || formats[0]);
const base = computed(() => {
    if (!props.active || typeof props.subscription !== 'string') return '';
    const prefix = SWIFT_SUBSCRIPTION_ORIGIN + '/s/';
    return props.subscription.startsWith(prefix) && /^[a-zA-Z0-9_-]{43}$/.test(props.subscription.slice(prefix.length))
        ? props.subscription : '';
});
const address = computed(() => base.value && (current.value.key
    ? base.value + '?format=' + current.value.key : base.value));
const label = (format) => format.id === 'universal' ? t('dashboard.linkCard.universalFormat') : format.label;
const importLabel = computed(() => t('dashboard.linkCard.managedImport', { app: selected.value === 'V2Ray' ? 'v2rayNG' : current.value.label }));
const notice = ref(false);
watch([base, selected], () => { notice.value = false; });
function launch() {
    if (!address.value || selected.value === 'universal') return;
    const deepLink = managedClientImport(selected.value, address.value);
    if (!deepLink) return;
    notice.value = true;
    window.location.href = deepLink;
}
function showQr() {
    if (address.value) emit('qrcode', address.value, t('dashboard.linkCard.qrTitle') + ' · ' + label(current.value));
}
</script>

<template>
    <section class="space-y-3 min-w-0 list-item-animation" data-testid="managed-subscription-link" style="--delay-index: 3">
        <div v-if="address" class="overflow-hidden border border-gray-200/80 dark:border-white/10 bg-gray-50/90 dark:bg-gray-800/60 misub-radius-lg">
            <label class="sr-only" for="swift-managed-url">{{ t('dashboard.linkCard.linkField') }}</label>
            <textarea
                id="swift-managed-url"
                :value="address" readonly rows="3" spellcheck="false" style="field-sizing: content"
                autocomplete="off" autocapitalize="off"
                :aria-label="t('dashboard.linkCard.linkField')"
                class="block w-full resize-none bg-transparent text-xs leading-relaxed font-mono break-all p-3 text-gray-700 dark:text-gray-200 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-500/40"
                data-testid="managed-link-value"
            ></textarea>
            <div class="flex items-center justify-between flex-wrap gap-1.5 border-t border-gray-200/70 dark:border-white/10 px-2.5 py-1">
                <span class="text-xs text-gray-500 dark:text-gray-400">{{ t('dashboard.linkCard.managedPrivate') }}</span>
                <div class="flex items-center gap-0.5 ml-auto">
                    <button type="button" data-testid="managed-qr-link" @click="showQr"
                        class="inline-flex h-9 w-9 items-center justify-center rounded-lg text-gray-500 dark:text-gray-400 hover:text-primary-600 hover:bg-primary-500/10 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary-500/40"
                        :title="t('dashboard.linkCard.showQrCode')" :aria-label="t('dashboard.linkCard.showQrCode')">
                        <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
                            <rect x="3" y="3" width="7" height="7" rx="1.2"/><rect x="14" y="3" width="7" height="7" rx="1.2"/><rect x="3" y="14" width="7" height="7" rx="1.2"/><path d="M14 14h3v3h-3zM18 14h3v3m0 4h-3v-3m-4 3v-2M6 6h1m10 0h1M6 17h1"/>
                        </svg>
                    </button>
                    <CopyButton data-testid="managed-copy-link" variant="icon" :value="address" :title="t('dashboard.linkCard.copyLink')" />
                </div>
            </div>
        </div>
        <div v-else role="status" data-testid="managed-unavailable" class="min-h-12 flex items-center text-sm leading-relaxed text-red-500 bg-gray-100/80 dark:bg-gray-800/60 misub-radius-lg px-3 py-3 border border-gray-200/70 dark:border-white/10">
            {{ t(loading ? 'dashboard.linkCard.managedVerifying' : 'dashboard.linkCard.managedUnavailable') }}
        </div>
        <div class="flex items-center justify-between gap-2">
            <span class="text-sm font-medium text-gray-700 dark:text-gray-300">{{ t('dashboard.linkCard.managedSelectFormat') }}</span>
            <RouterLink to="/help" class="shrink-0 text-xs font-medium text-gray-500 hover:text-primary-600 dark:text-gray-400 dark:hover:text-primary-400">{{ t('dashboard.linkCard.managedHelp') }} ↗</RouterLink>
        </div>
        <div class="grid grid-cols-1 min-[350px]:grid-cols-2 gap-2 w-full" data-testid="managed-format-grid" role="group" :aria-label="t('dashboard.linkCard.managedSelectFormat')">
            <button
                v-for="format in formats" :key="format.id" type="button"
                :data-format="format.id" :aria-pressed="selected === format.id"
                class="w-full min-w-0 inline-flex items-center justify-center gap-1.5 px-2 sm:px-3 py-2 min-h-11 text-xs font-semibold misub-radius-pill border transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary-500/40"
                :class="selected === format.id
                    ? 'bg-primary-600 border-primary-600 text-white shadow-sm shadow-primary-500/20'
                    : 'bg-white dark:bg-gray-800/60 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-white/10 hover:bg-primary-50 hover:border-primary-200 dark:hover:bg-gray-800'"
                @click="selected = format.id"
            >
                <img v-if="format.icon" :src="'/icons/clients/' + format.icon" class="h-6 w-6 rounded-full shrink-0 bg-white object-contain" alt="" />
                <BaseIcon v-else path="M13.19 10.81l-2.38 2.38m.39 4.61-1.6 1.6a4 4 0 0 1-5.66-5.66l4-4a4 4 0 0 1 5.66 0m-2.4 4.6a4 4 0 0 0 5.66 0l4-4a4 4 0 0 0-5.66-5.66l-1.6 1.6" class-name="h-5 w-5 shrink-0 mx-0.5" />
                <span class="break-words text-left min-w-0">{{ label(format) }}</span>
            </button>
        </div>
        <button v-if="selected !== 'universal' && address" type="button" data-testid="managed-import" @click="launch"
            class="flex min-h-11 w-full items-center justify-center gap-2 px-3 py-2.5 misub-radius-pill bg-primary-600 hover:bg-primary-700 text-white font-semibold text-sm shadow-sm transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary-500/50">
            <img :src="'/icons/clients/' + current.icon" class="h-5 w-5 rounded-full bg-white shrink-0 object-contain" alt="" />
            {{ importLabel }}
            <span aria-hidden="true">↗</span>
        </button>
        <p v-if="address && ['QuantumultX', 'Singbox'].includes(selected)" class="text-xs text-gray-500 dark:text-gray-400">{{ t(selected === 'QuantumultX' ? 'dashboard.linkCard.quanxCompatibility' : 'dashboard.linkCard.singboxCompatibility') }}</p>
        <p v-if="address" class="text-xs leading-relaxed text-gray-500 dark:text-gray-400" role="status">
            {{ notice ? t('dashboard.linkCard.managedFallback') : selected === 'universal' ? t('dashboard.linkCard.managedChooseClient') : t('dashboard.linkCard.managedClientHint') }}
        </p>
    </section>
</template>