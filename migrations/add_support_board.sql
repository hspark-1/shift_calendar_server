-- Additive PostgreSQL 16 migration. Run on the chosen database before enabling the API.
BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TABLE support_posts (
  post_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_user_id uuid REFERENCES users(user_id) ON DELETE SET NULL,
  category text NOT NULL CHECK (category IN ('BUG_REPORT', 'USAGE_QUESTION', 'FEATURE_REQUEST')),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 100),
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 4000),
  requested_audience text NOT NULL CHECK (requested_audience IN ('PRIVATE', 'BOARD')),
  publication_status text NOT NULL,
  workflow_status text NOT NULL DEFAULT 'RECEIVED' CHECK (workflow_status IN ('RECEIVED', 'IN_REVIEW', 'ANSWERED', 'CLOSED')),
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  published_at timestamptz,
  withdrawn_at timestamptz,
  CHECK (
    (requested_audience = 'PRIVATE' AND publication_status IN ('PRIVATE', 'WITHDRAWN')) OR
    (requested_audience = 'BOARD' AND publication_status IN ('PENDING', 'PUBLISHED', 'HIDDEN', 'WITHDRAWN'))
  ),
  CHECK (publication_status <> 'PUBLISHED' OR published_at IS NOT NULL),
  CHECK (requested_audience <> 'PRIVATE' OR published_at IS NULL),
  CHECK ((publication_status = 'WITHDRAWN') = (withdrawn_at IS NOT NULL))
);

CREATE INDEX idx_support_posts_board
  ON support_posts(published_at DESC, post_id DESC) WHERE publication_status = 'PUBLISHED';
CREATE INDEX idx_support_posts_board_category
  ON support_posts(category, published_at DESC, post_id DESC) WHERE publication_status = 'PUBLISHED';
-- Also supports the users FK action, including withdrawn posts.
CREATE INDEX idx_support_posts_author ON support_posts(author_user_id, created_at DESC, post_id DESC);
CREATE INDEX idx_support_posts_queue
  ON support_posts(created_at, post_id) WHERE workflow_status IN ('RECEIVED', 'IN_REVIEW') OR publication_status = 'PENDING';

CREATE TABLE support_replies (
  reply_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES support_posts(post_id) ON DELETE CASCADE,
  author_kind text NOT NULL CHECK (author_kind IN ('AUTHOR', 'DEVELOPER')),
  operator_id text,
  audience text NOT NULL CHECK (audience IN ('OWNER_ONLY', 'BOARD')),
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  hidden_at timestamptz,
  UNIQUE (post_id, reply_id),
  CHECK (
    (author_kind = 'AUTHOR' AND operator_id IS NULL AND audience = 'OWNER_ONLY') OR
    (author_kind = 'DEVELOPER' AND operator_id IS NOT NULL)
  )
);

CREATE INDEX idx_support_replies_post ON support_replies(post_id, created_at, reply_id);
CREATE INDEX idx_support_replies_board
  ON support_replies(post_id, created_at, reply_id) WHERE audience = 'BOARD' AND hidden_at IS NULL;
CREATE INDEX idx_support_replies_developer
  ON support_replies(post_id, created_at DESC) WHERE author_kind = 'DEVELOPER' AND hidden_at IS NULL;

CREATE FUNCTION support_preserve_audience() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_TABLE_NAME = 'support_posts' THEN
    IF OLD.requested_audience IS DISTINCT FROM NEW.requested_audience THEN
      RAISE check_violation USING MESSAGE = 'SUPPORT_AUDIENCE_IMMUTABLE';
    END IF;
  ELSIF OLD.audience IS DISTINCT FROM NEW.audience THEN
    RAISE check_violation USING MESSAGE = 'SUPPORT_AUDIENCE_IMMUTABLE';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER support_preserve_post_audience BEFORE UPDATE OF requested_audience ON support_posts
  FOR EACH ROW EXECUTE FUNCTION support_preserve_audience();
CREATE TRIGGER support_preserve_reply_audience BEFORE UPDATE OF audience ON support_replies
  FOR EACH ROW EXECUTE FUNCTION support_preserve_audience();

CREATE TABLE support_reports (
  report_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_user_id uuid NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  post_id uuid NOT NULL REFERENCES support_posts(post_id) ON DELETE CASCADE,
  reply_id uuid,
  reported_author_user_id uuid REFERENCES users(user_id) ON DELETE CASCADE,
  target text NOT NULL,
  reason text NOT NULL CHECK (reason IN ('SPAM', 'ABUSE', 'PERSONAL_INFORMATION', 'OTHER')),
  status text NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'RESOLVED', 'DISMISSED')),
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  resolved_at timestamptz,
  FOREIGN KEY (post_id, reply_id) REFERENCES support_replies(post_id, reply_id) ON DELETE CASCADE,
  CHECK (
    (target = 'POST' AND reply_id IS NULL AND reported_author_user_id IS NULL) OR
    (target = 'AUTHOR' AND reply_id IS NULL AND reported_author_user_id IS NOT NULL) OR
    (target = 'OFFICIAL_REPLY' AND reply_id IS NOT NULL AND reported_author_user_id IS NULL)
  ),
  CHECK ((status = 'OPEN') = (resolved_at IS NULL))
);

CREATE UNIQUE INDEX uq_support_reports_post ON support_reports(reporter_user_id, post_id) WHERE target = 'POST';
CREATE UNIQUE INDEX uq_support_reports_author ON support_reports(reporter_user_id, reported_author_user_id) WHERE target = 'AUTHOR';
CREATE UNIQUE INDEX uq_support_reports_reply ON support_reports(reporter_user_id, reply_id) WHERE target = 'OFFICIAL_REPLY';
CREATE INDEX idx_support_reports_reporter ON support_reports(reporter_user_id);
CREATE INDEX idx_support_reports_author ON support_reports(reported_author_user_id) WHERE reported_author_user_id IS NOT NULL;
CREATE INDEX idx_support_reports_post ON support_reports(post_id, reply_id);
CREATE INDEX idx_support_reports_open ON support_reports(created_at, report_id) WHERE status = 'OPEN';

CREATE TABLE support_user_blocks (
  block_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  blocker_user_id uuid NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  blocked_user_id uuid NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  UNIQUE (blocker_user_id, blocked_user_id),
  CHECK (blocker_user_id <> blocked_user_id)
);
CREATE INDEX idx_support_blocks_blocked ON support_user_blocks(blocked_user_id);
CREATE INDEX idx_support_blocks_page ON support_user_blocks(blocker_user_id, created_at DESC, block_id DESC);

CREATE TABLE support_terms_acceptances (
  user_id uuid NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  version text NOT NULL CHECK (char_length(version) BETWEEN 1 AND 64),
  accepted_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  PRIMARY KEY (user_id, version)
);

CREATE TABLE support_idempotency_receipts (
  user_id uuid NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  operation text NOT NULL,
  target_post_id uuid REFERENCES support_posts(post_id) ON DELETE CASCADE,
  idempotency_key uuid NOT NULL,
  request_hash text NOT NULL CHECK (request_hash ~ '^[0-9a-f]{64}$'),
  result_post_id uuid NOT NULL REFERENCES support_posts(post_id) ON DELETE CASCADE,
  result_reply_id uuid,
  expires_at timestamptz NOT NULL,
  UNIQUE NULLS NOT DISTINCT (user_id, operation, target_post_id, idempotency_key),
  FOREIGN KEY (result_post_id, result_reply_id) REFERENCES support_replies(post_id, reply_id) ON DELETE CASCADE,
  CHECK (
    (operation = 'CREATE_POST' AND target_post_id IS NULL AND result_reply_id IS NULL) OR
    (operation = 'ADD_REPLY' AND target_post_id IS NOT NULL AND target_post_id = result_post_id AND result_reply_id IS NOT NULL)
  )
);
CREATE INDEX idx_support_receipts_target ON support_idempotency_receipts(target_post_id) WHERE target_post_id IS NOT NULL;
CREATE INDEX idx_support_receipts_result ON support_idempotency_receipts(result_post_id, result_reply_id);
CREATE INDEX idx_support_receipts_expiry ON support_idempotency_receipts(expires_at);

CREATE TABLE support_write_rate_limits (
  user_id uuid NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  operation text NOT NULL CHECK (operation IN ('CREATE_POST', 'ADD_REPLY', 'REPORT', 'READ')),
  window_start timestamptz NOT NULL,
  used_count integer NOT NULL CHECK (used_count > 0),
  expires_at timestamptz NOT NULL CHECK (expires_at = window_start + interval '1 hour'),
  PRIMARY KEY (user_id, operation, window_start)
);
CREATE INDEX idx_support_rate_expiry ON support_write_rate_limits(expires_at);

CREATE TABLE support_write_restrictions (
  restriction_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES users(user_id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);

CREATE TABLE support_board_operators (
  operator_id text PRIMARY KEY CHECK (operator_id ~ '^[A-Za-z0-9_.-]{1,64}$'),
  os_username text NOT NULL,
  db_role name NOT NULL,
  enabled boolean NOT NULL DEFAULT true,
  UNIQUE (os_username, db_role)
);

CREATE TABLE support_moderation_actions (
  action_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  operator_id text NOT NULL,
  object_id uuid NOT NULL,
  action text NOT NULL CHECK (action IN ('REVIEW', 'APPROVE', 'HIDE_POST', 'REPLY', 'HIDE_REPLY', 'CLOSE', 'RESOLVE_REPORT', 'DISMISS_REPORT', 'RESTRICT', 'UNRESTRICT')),
  reason_code text NOT NULL CHECK (reason_code IN ('REVIEWED', 'SPAM', 'ABUSE', 'PERSONAL_INFORMATION', 'OTHER')),
  created_at timestamptz NOT NULL DEFAULT statement_timestamp()
);
CREATE INDEX idx_support_actions_object ON support_moderation_actions(object_id, created_at DESC);
CREATE INDEX idx_support_actions_age ON support_moderation_actions(created_at);

COMMENT ON TABLE support_posts IS 'Anonymous customer support posts. Account deletion detaches the author while preserving the post.';
COMMENT ON TABLE support_replies IS 'Support conversation with immutable audience. The author relationship follows the post.';
COMMENT ON TABLE support_reports IS 'One report per reporter and target kind/object. Author reports follow the reported account.';
COMMENT ON TABLE support_user_blocks IS 'Account-scoped support board blocks.';
COMMENT ON TABLE support_terms_acceptances IS 'Per-account acceptance of support board terms versions.';
COMMENT ON TABLE support_idempotency_receipts IS 'Expiring request fingerprints and result references, without copied content.';
COMMENT ON TABLE support_write_rate_limits IS 'Independent per-account, per-operation PostgreSQL hourly counters.';
COMMENT ON TABLE support_write_restrictions IS 'Time-limited support board writing restriction.';
COMMENT ON TABLE support_board_operators IS 'Provisioned operator principals for the internal moderation CLI.';
COMMENT ON TABLE support_moderation_actions IS 'Operator action metadata without user IDs or message bodies.';
COMMIT;
