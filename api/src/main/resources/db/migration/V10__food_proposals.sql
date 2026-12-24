-- Whether someone asked for their kitchen's food to go into the general base: 'proposed', 'rejected' or nothing.
ALTER TABLE foods ADD COLUMN proposal varchar(20);
