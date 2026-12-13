BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TABLE IF NOT EXISTS invitations (
  invitation_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invite_type text NOT NULL,
  inviter_user_id uuid NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  group_id uuid REFERENCES groups(group_id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  max_uses integer NOT NULL CHECK (max_uses > 0),
  used_count integer NOT NULL DEFAULT 0 CHECK (used_count >= 0 AND used_count <= max_uses),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (expires_at > created_at),
  CHECK ((invite_type = 'FRIEND_INVITE' AND group_id IS NULL)
      OR (invite_type = 'GROUP_INVITE' AND group_id IS NOT NULL))
);

CREATE INDEX IF NOT EXISTS idx_invitations_inviter ON invitations(inviter_user_id);
CREATE INDEX IF NOT EXISTS idx_invitations_group_inviter ON invitations(group_id, inviter_user_id);

CREATE TABLE IF NOT EXISTS invitation_redemptions (
  invitation_id uuid NOT NULL REFERENCES invitations(invitation_id) ON DELETE CASCADE,
  redeemed_by_user_id uuid NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  friend_request_id uuid UNIQUE REFERENCES friend_requests(request_id) ON DELETE SET NULL,
  redeemed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (invitation_id, redeemed_by_user_id)
);

CREATE INDEX IF NOT EXISTS idx_invitation_redemptions_user
  ON invitation_redemptions(redeemed_by_user_id);

CREATE TABLE IF NOT EXISTS invitation_rate_limits (
  user_id uuid NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  operation text NOT NULL CHECK (operation IN ('issue', 'resolve', 'accept', 'friend_request')),
  window_start timestamptz NOT NULL,
  hits integer NOT NULL CHECK (hits > 0),
  PRIMARY KEY (user_id, operation)
);

COMMENT ON TABLE invitations IS '공유 초대 링크. 원문 토큰 없이 해시와 발급 시점 한도를 저장한다.';
COMMENT ON TABLE invitation_redemptions IS '초대 사용 사용자별 이력. 탈퇴로 이력을 지워도 링크 누적 사용량은 복구하지 않는다.';
COMMENT ON TABLE invitation_rate_limits IS '인스턴스 공용 사용자·작업별 분당 한도. 한 키에 한 행만 유지한다.';

CREATE OR REPLACE FUNCTION fn_revoke_group_invitation_links()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_TABLE_NAME = 'groups' THEN
    UPDATE invitations SET revoked_at = now()
    WHERE group_id = NEW.group_id AND revoked_at IS NULL;
  ELSE
    UPDATE invitations SET revoked_at = now()
    WHERE group_id = NEW.group_id AND inviter_user_id = NEW.user_id AND revoked_at IS NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_revoke_invitation_links_on_group_delete ON groups;
CREATE TRIGGER trg_revoke_invitation_links_on_group_delete
AFTER UPDATE OF deleted_at ON groups FOR EACH ROW
WHEN (OLD.deleted_at IS NULL AND NEW.deleted_at IS NOT NULL)
EXECUTE FUNCTION fn_revoke_group_invitation_links();

DROP TRIGGER IF EXISTS trg_revoke_invitation_links_on_member_change ON group_members;
CREATE TRIGGER trg_revoke_invitation_links_on_member_change
AFTER UPDATE OF role, removed_at ON group_members FOR EACH ROW
WHEN (OLD.removed_at IS NULL AND OLD.role IN ('OWNER', 'ADMIN')
      AND (NEW.removed_at IS NOT NULL OR NEW.role NOT IN ('OWNER', 'ADMIN')))
EXECUTE FUNCTION fn_revoke_group_invitation_links();

COMMIT;
