-- The starting foods are like any other food typed by hand. The new version sends the change to the phones.
UPDATE foods
SET source = 'manual', updated_at = now(), version = (SELECT nextval('sync_version'))
WHERE source = 'generic';
