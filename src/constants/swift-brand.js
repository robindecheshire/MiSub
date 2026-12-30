export const SWIFT_BRAND = 'Swift Cloud';
export const SWIFT_WEBDAV_PATH = '/SwiftCloud';
export const SWIFT_BACKUP_TEMPLATE = 'swift-cloud-backup-{datetime}.json';

// Upgrade only old stock defaults. Never move an already configured remote
// directory or rename a previously created backup.
export function migrateSwiftBrand(settings = {}) {
    const next = { ...settings };
    if (next.FileName === 'MiSub') next.FileName = SWIFT_BRAND;
    if (next.webdavBackup && !next.webdavBackup.enabled &&
        !next.webdavBackup.endpoint && !next.webdavBackup.lastBackupFile) {
        const backup = { ...next.webdavBackup };
        if (backup.remotePath === '/MiSub') backup.remotePath = SWIFT_WEBDAV_PATH;
        if (backup.filenameTemplate === 'misub-backup-{datetime}.json') backup.filenameTemplate = SWIFT_BACKUP_TEMPLATE;
        next.webdavBackup = backup;
    }
    return next;
}
