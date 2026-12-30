<script setup>
    import {
        ref,
        onMounted,
        onUnmounted,
        defineAsyncComponent,
        nextTick,
        computed,
        watch,
    } from 'vue';
    import { useToastStore } from '../stores/toast.js';
    import { getProfileShareIdentifier } from '../utils/profile-link.js';
    import { hasStoredLocale, useI18n } from '../i18n/index.js';
    import QRCode from 'qrcode';
    import { api } from '../lib/http.js';
    import ProfileGrid from '../components/public/ProfileGrid.vue';
    import BaseIcon from '../components/ui/BaseIcon.vue';
    import { parseCustomPageSource } from '../utils/custom-page-source.js';
    import { copyTextToClipboard } from '../utils/clipboard.js';

    const isDev = import.meta.env.DEV;

    const NodePreviewModal = defineAsyncComponent(
        () => import('../components/modals/NodePreview/NodePreviewModal.vue')
    );
    const AnnouncementCard = defineAsyncComponent(
        () => import('../components/features/AnnouncementCard.vue')
    );
    const GuestbookModal = defineAsyncComponent(
        () => import('../components/modals/GuestbookModal.vue')
    );
    const QuickImportModal = defineAsyncComponent(
        () => import('../components/modals/QuickImportModal.vue')
    );
    const CustomPublicRenderer = defineAsyncComponent(
        () => import('../components/public/CustomPublicRenderer.vue')
    );

    const publicProfiles = ref([]);
    const loading = ref(true);
    const error = ref(null);
    const { showToast } = useToastStore();
    const { t, setLocale } = useI18n();
    const config = ref({});
    const announcement = computed(() => config.value.announcement);
    const heroConfig = computed(
        () =>
            config.value.hero || {
                title1: t('publicProfiles.heroTitle1'),
                title2: t('publicProfiles.heroTitle2'),
                description: t('publicProfiles.heroDescription'),
            }
    );
    const guestbookConfig = computed(() => config.value.guestbook || {});
    const customPageConfig = computed(() => config.value.customPage || {});
    const parsedCustomPageSource = computed(() =>
        parseCustomPageSource(
            customPageConfig.value.content || '',
            customPageConfig.value.css || ''
        )
    );
    const isInitialLoading = computed(
        () =>
            loading.value &&
            !error.value &&
            publicProfiles.value.length === 0 &&
            Object.keys(config.value || {}).length === 0
    );

    const initialDocumentTitle = typeof document !== 'undefined' ? document.title : '';
    const initialDescription =
        typeof document !== 'undefined'
            ? document.querySelector('meta[name="description"]')?.getAttribute('content') || ''
            : '';

    const ensureDescriptionMeta = () => {
        if (typeof document === 'undefined') return null;
        let el = document.querySelector('meta[name="description"]');
        if (!el) {
            el = document.createElement('meta');
            el.setAttribute('name', 'description');
            document.head.appendChild(el);
        }
        return el;
    };

    const applyCustomPageDocumentMeta = () => {
        if (typeof document === 'undefined') return;
        if (customPageConfig.value.enabled !== true) return;

        const parsed = parsedCustomPageSource.value;
        if (parsed.title) {
            document.title = parsed.title;
        }

        if (parsed.description) {
            const meta = ensureDescriptionMeta();
            meta?.setAttribute('content', parsed.description);
        }
    };

    const restoreCustomPageDocumentMeta = () => {
        if (typeof document === 'undefined') return;
        document.title = initialDocumentTitle;
        const meta = document.querySelector('meta[name="description"]');
        if (!meta) return;
        if (initialDescription) {
            meta.setAttribute('content', initialDescription);
        } else {
            meta.remove();
        }
    };

    const showGuestbookModal = ref(false);
    const showQuickImportModal = ref(false);
    const selectedProfileForImport = ref(null);

    const handleGuestbookTrigger = () => {
        if (guestbookConfig.value && guestbookConfig.value.enabled === false) {
            showToast(t('publicProfiles.guestbookDisabled'), 'warning');
            return;
        }
        showGuestbookModal.value = true;
    };

    const handleGuestbookEvent = () => {
        handleGuestbookTrigger();
    };

    const fetchPublicProfiles = async () => {
        try {
            loading.value = true;
            error.value = null;
            const data = await api.get('/api/public/profiles');
            if (data.success) {
                publicProfiles.value = data.data;
                config.value = data.config || {};

                // 应用服务端默认显示语言（仅当访客未显式选择过语言时）
                const serverLocale = config.value.defaultLocale;
                if (serverLocale && !hasStoredLocale()) {
                    setLocale(serverLocale);
                }
            } else {
                error.value = t('publicProfiles.fetchFailed');
            }
        } catch (err) {
            error.value = t('publicProfiles.fetchFailed');
            console.error('Fetch error:', err);
        } finally {
            loading.value = false;
        }
    };

    const copyLink = async (profile) => {
        const token = config.value.profileToken || 'profiles';
        const identifier = getProfileShareIdentifier(profile);
        const link = `${window.location.origin}/${token}/${identifier}`;

        const ok = await copyTextToClipboard(link);
        showToast(
            ok ? t('publicProfiles.linkCopied') : t('publicProfiles.copyFailedManual'),
            ok ? 'success' : 'error'
        );
    };

    const showPreviewModal = ref(false);
    const previewProfileId = ref(null);
    const previewProfileName = ref('');

    const handlePreview = (profile) => {
        previewProfileId.value = profile.id;
        previewProfileName.value = profile.name;
        showPreviewModal.value = true;
    };

    const handleQuickImport = (profile) => {
        selectedProfileForImport.value = profile;
        showQuickImportModal.value = true;
    };

    // QR Code in Card
    const expandedQRCards = ref(new Set());
    const qrCanvasRefs = ref({});

    const registerQrCanvas = (profileId, canvas) => {
        if (!canvas) return;
        qrCanvasRefs.value[profileId] = canvas;
    };

    const toggleQRCode = async (profile) => {
        const profileId = profile.id;
        if (expandedQRCards.value.has(profileId)) {
            expandedQRCards.value.delete(profileId);
        } else {
            expandedQRCards.value.add(profileId);
            await nextTick();
            const canvas = qrCanvasRefs.value[profileId];
            if (canvas) {
                const token = config.value.profileToken || 'profiles';
                const identifier = getProfileShareIdentifier(profile);
                const link = `${window.location.origin}/${token}/${identifier}`;
                try {
                    await QRCode.toCanvas(canvas, link, {
                        width: 200,
                        margin: 2,
                        color: { dark: '#000000', light: '#FFFFFF' },
                    });
                } catch (err) {
                    // 生成失败时卡片内是空白，访客会以为功能坏了，需给出提示
                    console.error('Failed to generate QR code:', err);
                    showToast(t('publicProfiles.qrGenerateFailed'), 'error');
                }
            }
        }
    };

    const isQRExpanded = (profileId) => expandedQRCards.value.has(profileId);

    const downloadQRCode = (profile) => {
        const canvas = qrCanvasRefs.value[profile.id];
        if (!canvas) return;
        const url = canvas.toDataURL('image/png');
        const link = document.createElement('a');
        link.download = `${profile.name || 'subscription'}-qrcode.png`;
        link.href = url;
        link.click();
        showToast(t('publicProfiles.qrDownloaded'), 'success');
    };

    const ICONS = {
        feedback:
            'M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z',
        error: 'M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z',
        empty: 'M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2-2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4',
    };

    onMounted(() => {
        fetchPublicProfiles();
        if (typeof window !== 'undefined') {
            window.addEventListener('open-guestbook', handleGuestbookEvent);
        }
    });

    watch(
        () => [
            customPageConfig.value.enabled,
            parsedCustomPageSource.value.title,
            parsedCustomPageSource.value.description,
        ],
        () => {
            if (customPageConfig.value.enabled === true) {
                applyCustomPageDocumentMeta();
            } else {
                restoreCustomPageDocumentMeta();
            }
        },
        { immediate: true }
    );

    onUnmounted(() => {
        if (typeof window !== 'undefined') {
            window.removeEventListener('open-guestbook', handleGuestbookEvent);
        }
        restoreCustomPageDocumentMeta();
    });
</script>

<template>
    <div
        class="min-h-screen bg-transparent transition-colors duration-500 selection:bg-primary-500/30 selection:text-white relative"
    >
        <template v-if="isInitialLoading">
            <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-14">
                <div class="space-y-6 animate-pulse">
                    <div class="h-12 w-40 rounded-full bg-white/70 dark:bg-white/10"></div>
                    <div class="space-y-4">
                        <div
                            class="h-12 w-full max-w-3xl rounded-3xl bg-white/80 dark:bg-white/10"
                        ></div>
                        <div
                            class="h-12 w-full max-w-2xl rounded-3xl bg-white/70 dark:bg-white/10"
                        ></div>
                        <div
                            class="h-4 w-full max-w-4xl rounded-full bg-white/60 dark:bg-white/10"
                        ></div>
                        <div
                            class="h-4 w-full max-w-3xl rounded-full bg-white/50 dark:bg-white/10"
                        ></div>
                    </div>

                    <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 pt-4">
                        <div
                            v-for="i in 6"
                            :key="i"
                            class="h-[260px] rounded-[28px] bg-white/70 dark:bg-white/5 border border-white/60 dark:border-white/5"
                        ></div>
                    </div>
                </div>
            </div>
        </template>

        <!-- 自定义渲染模式 -->
        <CustomPublicRenderer
            v-else-if="config.customPage?.enabled"
            :class="
                customPageConfig.useDefaultLayout !== false
                    ? 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-12'
                    : 'min-h-[100dvh] w-full'
            "
            :content="config.customPage.content"
            :css="config.customPage.css"
            :config="config"
            :profiles="publicProfiles"
        >
            <template #hero>
                <!-- Default Hero for Placeholder -->
                <div class="relative pt-10 pb-10 lg:pt-16 lg:pb-14 z-10 overflow-visible">
                    <div class="max-w-7xl mx-auto px-6 sm:px-8 lg:px-12">
                        <h1
                            class="text-4xl sm:text-6xl lg:text-8xl font-black tracking-tight leading-[1.1] mb-8 break-words"
                        >
                            <span class="block text-gray-900 dark:text-white">{{
                                heroConfig.title1
                            }}</span>
                            <span
                                class="block text-3xl sm:text-5xl lg:text-7xl bg-clip-text text-transparent bg-gradient-to-r from-primary-600 via-red-500 to-red-500 dark:from-primary-400 dark:via-red-400 dark:to-red-400 bg-[length:200%_auto] animate-gradient pb-2 mt-2"
                            >
                                {{ heroConfig.title2 }}
                            </span>
                        </h1>
                        <p
                            class="text-base md:text-lg text-gray-500 dark:text-gray-400 leading-relaxed font-medium max-w-5xl"
                        >
                            {{ heroConfig.description }}
                        </p>
                    </div>
                </div>
            </template>

            <template #announcements>
                <div
                    v-if="announcement && announcement.enabled"
                    class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-8"
                >
                    <AnnouncementCard :announcement="announcement" />
                </div>
            </template>

            <template #profiles>
                <div v-if="loading" role="status" aria-live="polite">
                    {{ t('publicProfiles.loading') }}
                </div>
                <div v-else-if="error" role="alert">
                    <p>{{ error }}</p>
                    <button type="button" @click="fetchPublicProfiles">
                        {{ t('publicProfiles.retry') }}
                    </button>
                </div>
                <div v-else-if="publicProfiles.length === 0" role="status">
                    {{ t('publicProfiles.empty') }}
                </div>
                <ProfileGrid
                    v-else
                    :profiles="publicProfiles"
                    :is-qr-expanded="isQRExpanded"
                    :profile-token="config.profileToken || 'profiles'"
                    @quick-import="handleQuickImport"
                    @toggle-qr="toggleQRCode"
                    @preview="handlePreview"
                    @copy-link="copyLink"
                    @download-qr="downloadQRCode"
                    @register-canvas="registerQrCanvas"
                />
            </template>

            <template #guestbook>
                <button
                    v-if="guestbookConfig?.enabled !== false"
                    @click="handleGuestbookTrigger"
                    class="px-6 py-2 bg-red-500 text-white rounded-lg"
                >
                    {{ t('publicProfiles.guestbook') }}
                </button>
            </template>
        </CustomPublicRenderer>

        <!-- 默认布局模式 -->
        <template v-else>
            <!-- Hero Section (Left Aligned & Open) -->
            <div
                class="relative pt-6 pb-8 sm:pt-10 sm:pb-10 lg:pt-16 lg:pb-14 z-10 overflow-visible"
            >
                <div
                    class="max-w-7xl mx-auto px-6 sm:px-8 lg:px-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center relative"
                >
                    <!-- Left Content: Text (Wider column for no-wrap) -->
                    <div class="text-left relative z-20 lg:col-span-12 xl:col-span-12">
                        <!-- Badge -->
                        <div
                            class="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-primary-200/50 dark:border-white/10 bg-white/50 dark:bg-white/5 backdrop-blur-md mb-8 shadow-sm animate-fade-in-up"
                        >
                            <span class="relative flex h-2 w-2">
                                <span
                                    class="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary-400 opacity-75"
                                ></span>
                                <span
                                    class="relative inline-flex rounded-full h-2 w-2 bg-primary-500"
                                ></span>
                            </span>
                            <span
                                class="text-xs font-bold text-primary-700 dark:text-primary-300 tracking-widest uppercase"
                                >{{ t('publicProfiles.badge') }}</span
                            >
                        </div>

                        <div v-if="isInitialLoading" class="max-w-5xl space-y-4 animate-pulse">
                            <div
                                class="h-10 w-44 rounded-2xl bg-white/75 dark:bg-white/10 sm:h-14 sm:w-56 lg:h-16 lg:w-72"
                            ></div>
                            <div
                                class="h-10 w-56 rounded-2xl bg-white/70 dark:bg-white/10 sm:h-14 sm:w-72 lg:h-16 lg:w-96"
                            ></div>
                            <div
                                class="h-4 w-full max-w-3xl rounded-full bg-white/65 dark:bg-white/10"
                            ></div>
                            <div
                                class="h-4 w-5/6 max-w-2xl rounded-full bg-white/55 dark:bg-white/10"
                            ></div>
                        </div>

                        <template v-else>
                            <h1
                                class="text-4xl sm:text-6xl lg:text-8xl font-black tracking-tight leading-[1.1] mb-8 animate-fade-in-up delay-100 break-words"
                            >
                                <span class="block text-gray-900 dark:text-white drop-shadow-sm">
                                    {{ heroConfig.title1 }}
                                </span>
                                <span
                                    class="block text-3xl sm:text-5xl lg:text-7xl bg-clip-text text-transparent bg-gradient-to-r from-primary-600 via-red-500 to-red-500 dark:from-primary-400 dark:via-red-400 dark:to-red-400 bg-[length:200%_auto] animate-gradient pb-2 mt-2"
                                >
                                    {{ heroConfig.title2 }}
                                </span>
                            </h1>

                            <p
                                class="text-base md:text-lg text-gray-500 dark:text-gray-400 leading-relaxed font-medium max-w-5xl mb-10 animate-fade-in-up delay-200 break-words"
                            >
                                {{ heroConfig.description }}
                            </p>
                        </template>
                    </div>
                </div>
            </div>

            <!-- Content Section -->
            <div class="relative z-20 pb-24">
                <!-- Subscription Section -->
                <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <!-- Announcement Section -->
                    <AnnouncementCard
                        v-if="announcement && announcement.enabled"
                        :announcement="announcement"
                        class="mb-10"
                    />

                    <!-- Loading State -->
                    <div
                        v-if="loading"
                        class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8"
                    >
                        <div
                            v-for="i in 6"
                            :key="i"
                            class="h-[300px] bg-white dark:bg-gray-800 misub-radius-lg p-6 shadow-sm border border-gray-100 dark:border-gray-700 animate-pulse"
                        >
                            <div class="flex items-center gap-4 mb-6">
                                <div
                                    class="h-12 w-12 bg-gray-200 dark:bg-gray-700 misub-radius-lg"
                                ></div>
                                <div class="h-6 bg-gray-200 dark:bg-gray-700 rounded w-1/2"></div>
                            </div>
                            <div class="h-4 bg-gray-200 dark:bg-gray-700 rounded w-full mb-3"></div>
                            <div class="h-4 bg-gray-200 dark:bg-gray-700 rounded w-5/6 mb-8"></div>
                            <div
                                class="mt-auto h-12 bg-gray-100 dark:bg-gray-700/50 misub-radius-lg"
                            ></div>
                        </div>
                    </div>

                    <!-- Error State -->
                    <div
                        v-else-if="error"
                        class="text-center py-20 bg-white/50 dark:bg-gray-800/50 misub-radius-lg border border-red-100 dark:border-red-900/30 backdrop-blur-sm"
                    >
                        <div
                            class="inline-flex items-center justify-center w-20 h-20 rounded-full bg-red-50 dark:bg-red-900/20 mb-6"
                        >
                            <BaseIcon
                                :path="ICONS.error"
                                className="w-10 h-10 text-red-500 dark:text-red-400"
                            />
                        </div>
                        <h3 class="text-xl font-bold text-gray-900 dark:text-white mb-2">
                            {{ t('publicProfiles.loadFailed') }}
                        </h3>
                        <p class="text-gray-500 dark:text-gray-400 mb-6">{{ error }}</p>
                        <button
                            @click="fetchPublicProfiles"
                            class="px-6 py-2.5 bg-primary-600 hover:bg-primary-700 text-white font-medium misub-radius-lg shadow-lg shadow-primary-600/20 transition-all active:scale-95"
                        >
                            {{ t('publicProfiles.retry') }}
                        </button>
                    </div>
                    <div
                        v-else-if="publicProfiles.length === 0"
                        role="status"
                        class="py-16 text-center text-gray-500 dark:text-gray-400"
                    >
                        {{ t('publicProfiles.empty') }}
                    </div>

                    <!-- Profile Grid -->
                    <div v-else-if="publicProfiles.length > 0" class="animate-fade-in-up delay-300">
                        <ProfileGrid
                            :profiles="publicProfiles"
                            :is-qr-expanded="isQRExpanded"
                            :profile-token="config.profileToken || 'profiles'"
                            @quick-import="handleQuickImport"
                            @toggle-qr="toggleQRCode"
                            @preview="handlePreview"
                            @copy-link="copyLink"
                            @download-qr="downloadQRCode"
                            @register-canvas="registerQrCanvas"
                        />
                    </div>
                </div>

            </div>
        </template>

        <!-- Modals -->
        <NodePreviewModal
            v-if="showPreviewModal"
            :show="showPreviewModal"
            @update:show="showPreviewModal = $event"
            :profile-id="previewProfileId"
            :profile-name="previewProfileName"
            api-endpoint="/api/public/preview"
        />

        <GuestbookModal
            :show="showGuestbookModal"
            :config="guestbookConfig"
            @close="showGuestbookModal = false"
        />

        <QuickImportModal
            :show="showQuickImportModal"
            :profile="selectedProfileForImport"
            :clients="[]"
            :profile-token="config.profileToken || 'profiles'"
            @close="showQuickImportModal = false"
        />
    </div>
</template>

<style scoped>
    /* Entrance Animations */
    @keyframes fadeInUp {
        from {
            opacity: 0;
            transform: translateY(20px);
        }
        to {
            opacity: 1;
            transform: translateY(0);
        }
    }

    .animate-fade-in-up {
        animation: fadeInUp 0.8s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        opacity: 0;
    }

    .delay-100 {
        animation-delay: 100ms;
    }
    .delay-200 {
        animation-delay: 200ms;
    }
    .delay-300 {
        animation-delay: 300ms;
    }

    /* Custom Scrollbar for nicer feel */
    ::-webkit-scrollbar {
        width: 6px;
    }

    ::-webkit-scrollbar-track {
        background: transparent;
    }

    ::-webkit-scrollbar-thumb {
        background: var(--color-slate-300);
        border-radius: 3px;
    }

    ::-webkit-scrollbar-thumb:hover {
        background: var(--color-slate-400);
    }

    .dark ::-webkit-scrollbar-thumb {
        background: var(--color-slate-600);
    }

    .dark ::-webkit-scrollbar-thumb:hover {
        background: var(--color-slate-500);
    }
</style>
