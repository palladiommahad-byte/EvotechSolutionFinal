-- The Google Drive cloud backup feature was removed (Nov 2026).
-- Drop its tables, which held the Google OAuth client secret and the
-- encrypted Drive access token. Local database backups are not affected.
DROP TABLE IF EXISTS google_drive_backup_settings;
DROP TABLE IF EXISTS google_drive_backup_configuration;
