<script setup>
    import { computed } from 'vue';
    import { useVersionStore } from '../../stores/version';
    import packageJson from '../../../package.json';

    defineProps({
        hideBranding: {
            type: Boolean,
            default: false,
        },
    });

    const versionStore = useVersionStore();
    const currentYear = computed(() => new Date().getFullYear());
    const currentVersion = packageJson.version;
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
                        class="font-semibold text-red-600/80 dark:text-red-400/80 hover:underline"
                    >
                        Swift Cloud </a
                    >. All Rights Reserved.
                </template>
                <template v-else> Copyright © {{ currentYear }}. All Rights Reserved. </template>
            </p>
            <a href="/help" class="hover:text-red-500 dark:hover:text-red-400 hover:underline">使用教程</a>
            <button
                @click="versionStore.openModal"
                class="px-1.5 py-0.5 rounded bg-gray-100 dark:bg-white/5 text-[9px] font-mono hover:text-red-500 dark:hover:text-red-400 transition-colors cursor-pointer opacity-80 hover:opacity-100 border border-transparent hover:border-red-500/30 touch-target-min"
            >
                v{{ currentVersion }}
            </button>
        </div>
    </footer>
</template>
