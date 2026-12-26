-- Photos of single steps: [{"step": 0, "photoId": "..."}], where step is the line of the instructions, from 0.
ALTER TABLE recipes ADD COLUMN step_photos jsonb NOT NULL DEFAULT '[]';

-- A link to a clip about the recipe. Empty when there is none.
ALTER TABLE recipes ADD COLUMN video_url character varying(500) NOT NULL DEFAULT '';

-- The new version sends the new fields to the phones.
UPDATE recipes SET version = (SELECT nextval('sync_version'));
