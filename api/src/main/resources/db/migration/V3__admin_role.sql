INSERT INTO roles (id, name, normalized_name)
VALUES (gen_random_uuid(), 'admin', 'ADMIN')
ON CONFLICT (normalized_name) DO NOTHING;
