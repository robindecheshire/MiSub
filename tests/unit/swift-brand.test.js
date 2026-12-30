import { describe, expect, it } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { useSettingsStore } from '../../src/stores/settings.js';
import { migrateSwiftBrand } from '../../src/constants/swift-brand.js';
import { DEFAULT_SETTINGS } from '../../src/constants/default-settings.js';
import { DEFAULT_SETTINGS as serverDefaults } from '../../functions/modules/config.js';

describe('Swift Cloud customer-facing defaults', () => {
    it('updates old stock branding without mutating input', () => {
        const old = { FileName: 'MiSub', webdavBackup: {enabled:false, endpoint:'', remotePath:'/MiSub', filenameTemplate:'misub-backup-{datetime}.json'} };
        const migrated = migrateSwiftBrand(old);
        expect(migrated.FileName).toBe('Swift Cloud');
        expect(migrated.webdavBackup.remotePath).toBe('/SwiftCloud');
        expect(migrated.webdavBackup.filenameTemplate).toBe('swift-cloud-backup-{datetime}.json');
        expect(old.webdavBackup.remotePath).toBe('/MiSub');
    });
    it('preserves custom names and actual configured backup destinations', () => {
        const old = {FileName:'My custom name', webdavBackup:{enabled:true, endpoint:'https://dav.example', remotePath:'/MiSub', filenameTemplate:'misub-backup-{datetime}.json'}};
        expect(migrateSwiftBrand(old)).toEqual(old);
    });
    it('also migrates the settings store when data or cached configuration is loaded', () => {
        setActivePinia(createPinia());
        const store = useSettingsStore();
        store.setConfig({FileName:'MiSub', webdavBackup:{enabled:false, endpoint:'', remotePath:'/MiSub', filenameTemplate:'misub-backup-{datetime}.json'}});
        expect(store.config.FileName).toBe('Swift Cloud');
        expect(store.config.webdavBackup.remotePath).toBe('/SwiftCloud');
    });
    it('has consistent new defaults on frontend and backend', () => {
        for(const defaults of [DEFAULT_SETTINGS,serverDefaults]) {
            expect(defaults.FileName).toBe('Swift Cloud');
            expect(defaults.webdavBackup.remotePath).toBe('/SwiftCloud');
            expect(defaults.webdavBackup.filenameTemplate).toBe('swift-cloud-backup-{datetime}.json');
        }
    });
});
