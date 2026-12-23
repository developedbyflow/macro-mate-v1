-- The links sent by email: confirm the account, reset the password, change the email.
-- Only a hash of each token is kept, so reading this table isn't enough to use a link.
CREATE TABLE email_links (
    token_hash varchar(64) PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    purpose varchar(20) NOT NULL,
    new_email varchar(256),
    expires_at timestamptz NOT NULL
);

CREATE INDEX ix_email_links_user_id ON email_links (user_id);
