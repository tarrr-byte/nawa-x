-- Rename the existing column without losing tenant login data.
ALTER TABLE "tenants" RENAME COLUMN "username" TO "email";

-- Rename the existing unique index.
ALTER INDEX "tenants_username_key" RENAME TO "tenants_email_key";