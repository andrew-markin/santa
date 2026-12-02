// Schema migrations, applied in order. The database stores how many of them it has
// applied in `PRAGMA user_version`, so migration N brings the schema to version N.
// Never edit a migration that has been deployed — add a new one instead.
export const migrations: string[] = [
  // 1: users with their VK ID, their sign-in sessions, and their consent to the privacy policy
  `
  CREATE TABLE users (
    id              INTEGER PRIMARY KEY,
    vk_id           INTEGER NOT NULL UNIQUE,
    first_name      TEXT NOT NULL,
    last_name       TEXT NOT NULL DEFAULT '',
    avatar_url      TEXT NOT NULL DEFAULT '', -- empty when the VK profile has no photo
    consent_at      TEXT, -- ISO 8601 UTC; NULL until the user accepted the privacy policy
    consent_version TEXT, -- the version of the policy they accepted, see POLICY_VERSION
    created_at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  ) STRICT;

  CREATE TRIGGER users_updated_at AFTER UPDATE ON users
  BEGIN
    UPDATE users SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id;
  END;

  CREATE TABLE auth_sessions (
    id         TEXT PRIMARY KEY, -- SHA-256 of the token from the cookie, hex; the token itself is not stored
    user_id    INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    expires_at TEXT NOT NULL -- moved forward while the session is in use
  ) STRICT, WITHOUT ROWID;

  CREATE INDEX auth_sessions_user_id ON auth_sessions (user_id);
  CREATE INDEX auth_sessions_expires_at ON auth_sessions (expires_at);
  `,

  // 2: games and their participants with the lots drawn at joining. Who gives to whom is not
  // stored: the circle is built from the lots every time (server/utils/circle.ts). A game
  // outlives its organizer, so deleting a user who still organizes one must not cascade.
  `
  CREATE TABLE games (
    id           INTEGER PRIMARY KEY,
    organizer_id INTEGER NOT NULL REFERENCES users (id),
    title        TEXT NOT NULL,
    budget       TEXT NOT NULL DEFAULT '', -- free text, "до 1500 ₽"; empty when not set
    notes        TEXT NOT NULL DEFAULT '',
    invite_token TEXT NOT NULL UNIQUE, -- the secret part of the invite link, /join/<token>
    draw_at      TEXT NOT NULL, -- ISO 8601 UTC; joining closes and the recipients become known
    gift_at      TEXT NOT NULL, -- ISO 8601 UTC; the game is over
    created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  ) STRICT;

  CREATE INDEX games_organizer_id ON games (organizer_id);

  CREATE TRIGGER games_updated_at AFTER UPDATE ON games
  BEGIN
    UPDATE games SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id;
  END;

  CREATE TABLE game_participants (
    game_id               INTEGER NOT NULL REFERENCES games (id) ON DELETE CASCADE,
    user_id               INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    lot                   BLOB NOT NULL, -- 16 random bytes; the circle follows their order
    joined_at             TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    left_at               TEXT, -- when the participant left or was excluded; NULL while in the game
    -- Set on the giver whose recipient changed after an exclusion, until they dismiss the notice
    recipient_changed_at  TEXT,
    PRIMARY KEY (game_id, user_id)
  ) STRICT, WITHOUT ROWID;

  CREATE INDEX game_participants_user_id ON game_participants (user_id);
  `,

  // 3: wishlists. There is one wishlist per user, shared by all their games, so it is simply
  // the entries with that owner. `kind` is 'wish' for the owner's own wishes and 'idea' for
  // what their givers add: a gift of their own or a note about a wish (`parent_id`).
  `
  CREATE TABLE entries (
    id         INTEGER PRIMARY KEY,
    owner_id   INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE, -- whose wishlist
    author_id  INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE, -- who wrote it
    parent_id  INTEGER REFERENCES entries (id) ON DELETE CASCADE, -- the wish a note is about; NULL for a top-level entry
    kind       TEXT NOT NULL, -- 'wish' | 'idea'
    title      TEXT NOT NULL,
    note       TEXT NOT NULL DEFAULT '',
    link       TEXT NOT NULL DEFAULT '',
    position   INTEGER NOT NULL, -- the order among the owner's wishes
    booked_by  INTEGER REFERENCES users (id) ON DELETE SET NULL, -- who booked a wish; NULL when free
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  ) STRICT;

  CREATE INDEX entries_owner_id ON entries (owner_id);
  CREATE INDEX entries_author_id ON entries (author_id);
  CREATE INDEX entries_parent_id ON entries (parent_id);

  CREATE TRIGGER entries_updated_at AFTER UPDATE ON entries
  BEGIN
    UPDATE entries SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id;
  END;
  `
]
