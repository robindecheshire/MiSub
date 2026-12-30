<script setup>
import { computed, ref, watch } from 'vue';
import QRCode from 'qrcode';
import { useI18n } from '../i18n/index.js';
import CopyButton from './ui/CopyButton.vue';
import { SWIFT_SUBSCRIPTION_ORIGIN } from '../lib/adminLink.js';
import { managedClientImport } from '../lib/managedClientImport.js';

const props = defineProps({ subscription: String, active: Boolean, loading: Boolean });
const emit = defineEmits(['qrcode']);
const { t } = useI18n();
const formats = [
    { id: 'Clash', label: 'Clash', icon: 'clash-reference.webp', key: 'clash' },
    { id: 'Shadowrocket', label: 'Shadowrocket', icon: 'shadowrocket-reference.webp', key: 'shadowrocket' },
    { id: 'Surge', label: 'Surge', icon: 'surge-reference.svg', key: 'surge' },
    { id: 'QuantumultX', label: 'Quantumult X', icon: 'quantumultx-reference.webp', key: 'quanx' },
    { id: 'Singbox', label: 'sing-box', icon: 'singbox-reference.svg', key: 'singbox' },
    { id: 'Surfboard', label: 'Surfboard', icon: 'surfboard-reference.svg', key: 'surfboard' },
    { id: 'V2Ray', label: 'V2Ray', icon: 'v2rayng-official.png', key: 'base64' },
];
const base = computed(() => {
    if (!props.active || typeof props.subscription !== 'string') return '';
    const prefix = SWIFT_SUBSCRIPTION_ORIGIN + '/s/';
    return props.subscription.startsWith(prefix) && /^[a-zA-Z0-9_-]{43}$/.test(props.subscription.slice(prefix.length))
        ? props.subscription : '';
});
const selected = ref(null);
const current = computed(() => formats.find(format => format.id === selected.value));
const addressFor = format => base.value && base.value + '?format=' + format.key;
const hrefFor = format => managedClientImport(format.id, addressFor(format));
const address = computed(() => current.value ? addressFor(current.value) : '');
const qrImage = ref('');
let generation = 0;
// QR generation is local to the authenticated page. Never send the private URL
// to a QR service, persist it or show an old image after a session change.
watch(base, async value => {
    selected.value = null;
    qrImage.value = '';
    const id = ++generation;
    if (!value) return;
    try {
        const svg = await QRCode.toString(value, { type: 'svg', width: 180, margin: 2, errorCorrectionLevel: 'M' });
        if (id === generation && base.value === value) qrImage.value = 'data:image/svg+xml;base64,' + btoa(svg);
    } catch { /* The button can still open the existing QR modal. */ }
}, { immediate: true });
function showBaseQr() {
    if (base.value) emit('qrcode', base.value, t('dashboard.linkCard.qrTitle'));
}
function showQr() {
    if (address.value) emit('qrcode', address.value, t('dashboard.linkCard.qrTitle') + ' · ' + current.value.label);
}
</script>

<template>
    <section class="managed-subscription-layout space-y-3 min-w-0 list-item-animation" data-testid="managed-subscription-link" style="--delay-index: 3">
        <div v-if="base" class="flex items-center gap-1.5 min-w-0 rounded-xl border border-gray-200/80 dark:border-white/10 bg-gray-50/90 dark:bg-gray-800/60 p-2">
            <label for="swift-managed-url" class="sr-only">{{ t('dashboard.linkCard.linkField') }}</label>
            <textarea id="swift-managed-url" :value="base" readonly rows="2" spellcheck="false" autocomplete="off" autocapitalize="off"
                style="field-sizing: content" data-testid="managed-link-value"
                class="min-w-0 flex-1 resize-none bg-transparent text-xs leading-relaxed font-mono break-all p-2 text-gray-700 dark:text-gray-200 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary-500/40 rounded-lg"></textarea>
            <CopyButton data-testid="managed-base-copy" variant="icon" :value="base" :title="t('dashboard.linkCard.copyLink')" />
        </div>
        <div v-else role="status" data-testid="managed-unavailable" class="min-h-12 flex items-center text-sm leading-relaxed text-red-500 bg-gray-100/80 dark:bg-gray-800/60 misub-radius-lg px-3 py-3 border border-gray-200/70 dark:border-white/10">
            {{ t(loading ? 'dashboard.linkCard.managedVerifying' : 'dashboard.linkCard.managedUnavailable') }}
        </div>
        <div v-if="base" class="managed-client-layout grid gap-3 items-start">
            <div class="min-w-0 space-y-3">
                <div class="flex flex-wrap items-center justify-between gap-1">
                    <span class="text-sm font-medium text-gray-700 dark:text-gray-300">{{ t('dashboard.linkCard.managedSelectFormat') }}</span>
                    <RouterLink to="/help" class="shrink-0 text-xs font-medium text-gray-500 hover:text-primary-600 dark:text-gray-400 dark:hover:text-primary-400">{{ t('dashboard.linkCard.managedHelp') }} ↗</RouterLink>
                </div>
                <div class="flex flex-wrap items-start gap-2 w-full" data-testid="managed-format-grid" role="group" :aria-label="t('dashboard.linkCard.managedSelectFormat')">
                    <a
                        v-for="format in formats" :key="format.id"
                        :data-format="format.id" :href="hrefFor(format)"
                        :aria-label="t('dashboard.linkCard.managedImport', { app: format.label })"
                        class="inline-flex flex-none max-w-full min-w-0 items-center justify-center gap-1.5 px-2.5 py-1.5 min-h-10 text-sm font-medium misub-radius-pill border transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary-500/40 bg-gray-50/90 dark:bg-gray-800/60 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-white/10 hover:bg-primary-50 hover:border-primary-300 hover:text-primary-700 dark:hover:bg-gray-800"
                        @click="selected = format.id"
                    >
                        <span class="inline-flex h-7 w-7 shrink-0 items-center justify-center bg-white rounded-full p-1">
                            <img :src="'/icons/clients/' + format.icon" class="h-5 w-5 object-contain" alt="" />
                        </span>
                        <span class="break-words text-left min-w-0">{{ format.label }}</span>
                    </a>
                </div>
            </div>
            <div class="flex flex-col items-center gap-2 text-center min-w-0">
                <button type="button" data-testid="managed-base-qr" @click="showBaseQr"
                    class="block w-full max-w-[132px] aspect-square rounded-xl border border-gray-200 bg-white p-1 hover:border-primary-400 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary-500/40"
                    :title="t('dashboard.linkCard.showQrCode')" :aria-label="t('dashboard.linkCard.showQrCode')">
                    <img v-if="qrImage" data-testid="managed-inline-qr" :src="qrImage" alt="" class="block w-full h-full object-contain" />
                    <span v-else class="text-xs text-gray-500">{{ t('dashboard.linkCard.showQrCode') }}</span>
                </button>
                <p class="text-xs leading-snug text-gray-500 dark:text-gray-400">{{ t('dashboard.linkCard.managedQrCaption') }}</p>
            </div>
        </div>
        <p v-if="base && !current" class="text-xs leading-relaxed text-gray-500 dark:text-gray-400">{{ t('dashboard.linkCard.managedChooseClient') }}</p>
        <!-- Manual copy and QR are optional fallbacks only after the direct app link is clicked. -->
        <div v-if="address" class="flex flex-wrap gap-1 items-center justify-between text-xs text-gray-500 dark:text-gray-400">
            <span role="status">{{ t('dashboard.linkCard.managedFallback') }} · {{ current.label }}</span>
            <div class="flex items-center gap-0.5 ml-auto">
                <button type="button" data-testid="managed-qr-link" @click="showQr"
                    class="inline-flex h-8 w-8 items-center justify-center rounded-lg hover:text-primary-600 hover:bg-primary-500/10 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary-500/40"
                    :title="t('dashboard.linkCard.showQrCode')" :aria-label="t('dashboard.linkCard.showQrCode')">
                    <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
                            <rect x="3" y="3" width="7" height="7" rx="1.2"/><rect x="14" y="3" width="7" height="7" rx="1.2"/><rect x="3" y="14" width="7" height="7" rx="1.2"/><path d="M14 14h3v3h-3zM18 14h3v3m0 4h-3v-3m-4 3v-2M6 6h1m10 0h1M6 17h1"/>
                        </svg>
                </button>
                <CopyButton data-testid="managed-copy-link" variant="icon" :value="address" :title="t('dashboard.linkCard.copyLink')" />
            </div>
        </div>
        <p v-if="address && ['QuantumultX', 'Singbox'].includes(selected)" class="text-xs text-gray-500 dark:text-gray-400">{{ t(selected === 'QuantumultX' ? 'dashboard.linkCard.quanxCompatibility' : 'dashboard.linkCard.singboxCompatibility') }}</p>
    </section>
</template>

<style scoped>
.managed-subscription-layout { container-type: inline-size; }
@container (min-width: 340px) {
    .managed-client-layout { grid-template-columns: minmax(0, 1fr) 124px; }
}
</style>
