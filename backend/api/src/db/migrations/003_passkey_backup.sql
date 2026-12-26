-- What the device last reported: synced, able to sync but not synced yet, or tied to one device.
-- Empty until an older account signs in again.
ALTER TABLE passkeys ADD COLUMN backup text CHECK (backup IN ('synced', 'not_synced', 'device_only'));
