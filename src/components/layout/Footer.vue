<script setup>
    import { computed } from 'vue';
    import { useI18n } from '../../i18n/index.js';
    const { t } = useI18n();

    defineProps({
        showHelp: { type: Boolean, default: false },
        hideBranding: {
            type: Boolean,
            default: false,
        },
    });

    const currentYear = computed(() => new Date().getFullYear());
</script>

<template>
    <footer class="app-footer w-full text-center border-t border-gray-200 dark:border-white/10 mt-8">
        <div
            class="flex flex-col sm:flex-row items-center justify-center gap-2 text-xs text-gray-500 dark:text-gray-400"
        >
            <p>
                <template v-if="!hideBranding">
                    Copyright © {{ currentYear }}
                    <a
                        href="#"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="font-semibold text-primary-600/80 dark:text-primary-400/80 hover:opacity-80"
                    >
                        Swift Cloud </a
                    >. All Rights Reserved.
                </template>
                <template v-else> Copyright © {{ currentYear }}. All Rights Reserved. </template>
            </p>
            <RouterLink v-if="showHelp" to="/help" class="hover:text-primary-500 dark:hover:text-primary-400 hover:opacity-80">{{ t('nav.help') }}</RouterLink>

        </div>
    </footer>
</template>
