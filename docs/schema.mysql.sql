-- Generated from the versioned Alembic migration. Prefer alembic upgrade head.
CREATE TABLE alembic_version (
    version_num VARCHAR(32) NOT NULL, 
    CONSTRAINT alembic_version_pkc PRIMARY KEY (version_num)
);

-- Running upgrade  -> bff2cab03220

CREATE TABLE users (
    email VARCHAR(254) NOT NULL, 
    name VARCHAR(80) NOT NULL, 
    password_hash VARCHAR(255) NOT NULL, 
    remember_history BOOL NOT NULL, 
    id INTEGER NOT NULL AUTO_INCREMENT, 
    created_at DATETIME NOT NULL, 
    PRIMARY KEY (id)
);

CREATE UNIQUE INDEX ix_users_email ON users (email);

CREATE TABLE auth_sessions (
    jti VARCHAR(64) NOT NULL, 
    expires_at DATETIME NOT NULL, 
    id INTEGER NOT NULL AUTO_INCREMENT, 
    created_at DATETIME NOT NULL, 
    user_id INTEGER NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX ix_auth_sessions_jti ON auth_sessions (jti);

CREATE INDEX ix_auth_sessions_user_id ON auth_sessions (user_id);

CREATE TABLE favorites (
    title VARCHAR(500) NOT NULL, 
    url VARCHAR(2048) NOT NULL, 
    description TEXT NOT NULL, 
    id INTEGER NOT NULL AUTO_INCREMENT, 
    created_at DATETIME NOT NULL, 
    user_id INTEGER NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX ix_favorites_user_id ON favorites (user_id);

CREATE TABLE saved_searches (
    query VARCHAR(500) NOT NULL, 
    mode VARCHAR(30) NOT NULL, 
    focus VARCHAR(30) NOT NULL, 
    id INTEGER NOT NULL AUTO_INCREMENT, 
    created_at DATETIME NOT NULL, 
    user_id INTEGER NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX ix_saved_searches_user_id ON saved_searches (user_id);

CREATE TABLE search_history (
    query VARCHAR(500) NOT NULL, 
    mode VARCHAR(30) NOT NULL, 
    focus VARCHAR(30) NOT NULL, 
    id INTEGER NOT NULL AUTO_INCREMENT, 
    created_at DATETIME NOT NULL, 
    user_id INTEGER NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX ix_search_history_user_id ON search_history (user_id);

CREATE TABLE search_journeys (
    name VARCHAR(120) NOT NULL, 
    id INTEGER NOT NULL AUTO_INCREMENT, 
    created_at DATETIME NOT NULL, 
    user_id INTEGER NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX ix_search_journeys_user_id ON search_journeys (user_id);

CREATE TABLE workspaces (
    name VARCHAR(120) NOT NULL, 
    id INTEGER NOT NULL AUTO_INCREMENT, 
    created_at DATETIME NOT NULL, 
    user_id INTEGER NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX ix_workspaces_user_id ON workspaces (user_id);

CREATE TABLE journey_items (
    journey_id INTEGER NOT NULL, 
    parent_id INTEGER, 
    query VARCHAR(500) NOT NULL, 
    mode VARCHAR(30) NOT NULL, 
    focus VARCHAR(30) NOT NULL, 
    id INTEGER NOT NULL AUTO_INCREMENT, 
    created_at DATETIME NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(journey_id) REFERENCES search_journeys (id) ON DELETE CASCADE, 
    FOREIGN KEY(parent_id) REFERENCES journey_items (id) ON DELETE SET NULL
);

CREATE INDEX ix_journey_items_journey_id ON journey_items (journey_id);

CREATE TABLE workspace_items (
    workspace_id INTEGER NOT NULL, 
    kind VARCHAR(30) NOT NULL, 
    title VARCHAR(500) NOT NULL, 
    content JSON NOT NULL, 
    id INTEGER NOT NULL AUTO_INCREMENT, 
    created_at DATETIME NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(workspace_id) REFERENCES workspaces (id) ON DELETE CASCADE
);

CREATE INDEX ix_workspace_items_workspace_id ON workspace_items (workspace_id);

INSERT INTO alembic_version (version_num) VALUES ('bff2cab03220');

