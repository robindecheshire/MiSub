<script setup>
    import { computed } from 'vue';

    defineProps({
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
                        class="font-semibold text-red-600/80 dark:text-red-400/80 hover:underline"
                    >
                        Swift Cloud </a
                    >. All Rights Reserved.
                </template>
                <template v-else> Copyright © {{ currentYear }}. All Rights Reserved. </template>
            </p>
            <a href="/help" class="hover:text-red-500 dark:hover:text-red-400 hover:underline">使用教程</a>

        </div>
    </footer>
</template>
