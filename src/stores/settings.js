import { defineStore } from 'pinia';
import { ref } from 'vue';
import { DEFAULT_SETTINGS } from '@/constants/default-settings';
import { migrateSwiftBrand } from '@/constants/swift-brand.js';

export const useSettingsStore = defineStore('settings', () => {
    const config = ref({ ...DEFAULT_SETTINGS });

    function setConfig(newConfig) {
        config.value = migrateSwiftBrand({ ...DEFAULT_SETTINGS, ...newConfig });
    }

    function updateConfig(updates) {
        config.value = migrateSwiftBrand({ ...config.value, ...updates });
    }

    return {
        config,
        setConfig,
        updateConfig,
    };
});
