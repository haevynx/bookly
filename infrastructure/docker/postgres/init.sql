-- Enabled on database initialization for UUID generation and GiST Exclusion Constraints
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "btree_gist";
