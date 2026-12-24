-- An admin checked these values when saving them, so none is an estimate any more. The new version sends it to the phones.
UPDATE foods
SET estimated_fields = '{}', updated_at = now(), version = (SELECT nextval('sync_version'))
WHERE kitchen_id IS NULL AND deleted_at IS NULL AND cardinality(estimated_fields) > 0;
