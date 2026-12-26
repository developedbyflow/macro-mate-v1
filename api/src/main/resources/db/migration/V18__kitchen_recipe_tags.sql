-- The tags a kitchen can put on its recipes, changed by its members. The recipes keep the names, not the ids.
CREATE TABLE recipe_tags (
    id uuid PRIMARY KEY,
    name varchar(40) NOT NULL,
    created_by uuid NOT NULL,
    kitchen_id uuid NOT NULL,
    created_at timestamptz NOT NULL,
    updated_at timestamptz NOT NULL,
    deleted_at timestamptz,
    version bigint NOT NULL
);

CREATE INDEX ix_recipe_tags_kitchen_id ON recipe_tags (kitchen_id);
CREATE INDEX ix_recipe_tags_version ON recipe_tags (version);

-- Only the meals stay codes. The others become words, as if the kitchen had written them.
WITH names (code, name) AS (
    VALUES ('quick', 'rapid'), ('to_go', 'la pachet'), ('dessert', 'desert'), ('mediterranean', 'mediteraneană'), ('romanian', 'românească'),
           ('italian', 'italiană'), ('asian', 'asiatică'), ('mexican', 'mexicană'), ('international', 'internațională')
)
UPDATE recipes r
SET tags = (
        SELECT array_agg(coalesce(n.name, t.tag) ORDER BY t.place)
        FROM unnest(r.tags) WITH ORDINALITY AS t (tag, place)
        LEFT JOIN names n ON n.code = t.tag
    ),
    version = (SELECT nextval('sync_version'))
WHERE r.tags && (SELECT array_agg(code) FROM names);

-- Every kitchen starts with three tags and the ones its recipes already have.
INSERT INTO recipe_tags (id, name, created_by, kitchen_id, created_at, updated_at, version)
SELECT gen_random_uuid(), t.name, k.member_id, k.id, now(), now(), (SELECT nextval('sync_version'))
FROM (
    SELECT id, coalesce(owner_id, (SELECT u.id FROM users u WHERE u.kitchen_id = kitchens.id ORDER BY u.id LIMIT 1)) AS member_id
    FROM kitchens
) k
CROSS JOIN LATERAL (
    SELECT DISTINCT ON (lower(name)) name
    FROM (
        VALUES ('rapid'), ('la pachet'), ('desert')
        UNION ALL
        SELECT unnest(r.tags) FROM recipes r WHERE r.kitchen_id = k.id AND r.deleted_at IS NULL
    ) AS used (name)
    WHERE name NOT IN ('breakfast', 'lunch', 'dinner', 'snack')
    ORDER BY lower(name), name
) t
WHERE k.member_id IS NOT NULL;
