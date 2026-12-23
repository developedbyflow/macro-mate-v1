-- The role someone gets when they join with this link.
ALTER TABLE kitchen_invites ADD COLUMN can_edit boolean NOT NULL DEFAULT true;
