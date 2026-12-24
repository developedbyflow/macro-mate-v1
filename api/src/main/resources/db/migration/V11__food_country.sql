-- The country the values come from, as a two-letter code. Nothing for foods that are the same everywhere, like bananas.
ALTER TABLE foods ADD COLUMN country varchar(2);
