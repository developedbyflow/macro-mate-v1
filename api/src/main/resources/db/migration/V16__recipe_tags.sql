-- What a recipe is good for, like breakfast or mediterranean: codes from RecipeTags, or words of whoever writes the recipe.
ALTER TABLE recipes ADD COLUMN tags text[] NOT NULL DEFAULT '{}';

-- "auto" means the app reads it from the ingredients. Anything else is what someone chose instead.
ALTER TABLE recipes ADD COLUMN diet character varying(20) NOT NULL DEFAULT 'auto';

-- The new version sends the new fields to the phones.
UPDATE recipes SET version = (SELECT nextval('sync_version'));
