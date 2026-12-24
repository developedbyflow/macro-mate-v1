-- Whether the values are for the cooked food. Meat, fish, grains and legumes are uncooked unless someone says so.
ALTER TABLE foods ADD COLUMN cooked boolean NOT NULL DEFAULT false;

-- The app now shows the state next to the name, so it leaves the name. The new version sends the change to the phones.
UPDATE foods
SET name = regexp_replace(name, '\s*\(negătit\)$', ''),
    name_en = regexp_replace(name_en, '\s*\(uncooked\)$', ''),
    updated_at = now(),
    version = (SELECT nextval('sync_version'))
WHERE category IN ('poultry', 'red_meat', 'fish_seafood', 'grains_pasta', 'legumes')
  AND (name ~ '\(negătit\)$' OR name_en ~ '\(uncooked\)$');
