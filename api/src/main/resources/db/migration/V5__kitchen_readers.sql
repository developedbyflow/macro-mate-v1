-- A reader sees everything in the kitchen but can't change it. The owner can always change it.
ALTER TABLE users ADD COLUMN can_edit_kitchen boolean NOT NULL DEFAULT true;
