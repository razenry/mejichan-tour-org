-- Optional PostgreSQL Row-Level Security (RLS) defense-in-depth policy script.
-- Apply ONLY with a non-superuser application database role when ready to enforce
-- DB-level tenant isolation in addition to server-side Prisma authorization guards.
--
-- Application sessions set transaction-local context via:
--   SET LOCAL app.current_user_id = '<userId>';
--   SET LOCAL app.current_user_role = '<USER|SUPER_ADMIN>';

ALTER TABLE "Tournament" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Player" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "UserConfig" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "UserBridgeToken" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tournament_tenant_isolation ON "Tournament";
CREATE POLICY tournament_tenant_isolation ON "Tournament"
  USING (
    current_setting('app.current_user_role', true) = 'SUPER_ADMIN'
    OR "ownerId" = NULLIF(current_setting('app.current_user_id', true), '')
  );

DROP POLICY IF EXISTS player_tenant_isolation ON "Player";
CREATE POLICY player_tenant_isolation ON "Player"
  USING (
    current_setting('app.current_user_role', true) = 'SUPER_ADMIN'
    OR "ownerId" = NULLIF(current_setting('app.current_user_id', true), '')
  );

DROP POLICY IF EXISTS user_config_tenant_isolation ON "UserConfig";
CREATE POLICY user_config_tenant_isolation ON "UserConfig"
  USING (
    current_setting('app.current_user_role', true) = 'SUPER_ADMIN'
    OR "userId" = NULLIF(current_setting('app.current_user_id', true), '')
  );

DROP POLICY IF EXISTS bridge_token_tenant_isolation ON "UserBridgeToken";
CREATE POLICY bridge_token_tenant_isolation ON "UserBridgeToken"
  USING (
    current_setting('app.current_user_role', true) = 'SUPER_ADMIN'
    OR "userId" = NULLIF(current_setting('app.current_user_id', true), '')
  );
