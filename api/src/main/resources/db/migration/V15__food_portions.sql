-- Portions named by whoever adds the food, like "large cup" or "handful", each with its weight. The first one is the main one.
ALTER TABLE foods ADD COLUMN portions jsonb NOT NULL DEFAULT '[]';

-- The weight of one piece becomes a portion without a name. The new version sends the change to the phones.
-- The old column stays, unused, so the previous version of the app still runs on this database.
UPDATE foods
SET portions = jsonb_build_array(jsonb_build_object('name', null, 'nameEn', null, 'grams', unit_weight_g)),
    updated_at = now(),
    version = (SELECT nextval('sync_version'))
WHERE unit_weight_g IS NOT NULL;
