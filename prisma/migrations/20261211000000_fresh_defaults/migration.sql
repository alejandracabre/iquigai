-- New installs start with empty lead rules and an empty scoring filter.
--
-- Installs that already have cards keep what they use today. Up to v0.2.1 a
-- missing row meant the shipped defaults, so write those defaults into a row
-- that does not exist yet, before the column defaults change. Saved rows are
-- never touched. Settings then offers to clear the old defaults.
INSERT INTO "LeadPreference" ("id", "roleTitles", "remoteOnly", "places", "skipTerms", "autoDisqualify", "excludedIndustries", "hireProvince", "provinceRule", "updatedAt")
SELECT 1,
       '["Senior","Staff","Principal","Lead","Group PM","Head of Product","Director of Product"]',
       true,
       '["Montreal","Quebec"]',
       '["product marketing","product designer","project manager","product owner","agency","crypto"]',
       false,
       '[]',
       'Quebec',
       true,
       CURRENT_TIMESTAMP
WHERE EXISTS (SELECT 1 FROM "Record")
  AND NOT EXISTS (SELECT 1 FROM "LeadPreference" WHERE "id" = 1);

INSERT INTO "SyncState" ("id", "scoreTitles", "scorePlaces")
SELECT 1,
       E'Senior Product Manager\nSenior PM\nStaff Product Manager\nStaff PM\nPrincipal Product Manager\nPrincipal PM\nGroup Product Manager\nGroup PM\nLead Product Manager\nLead PM\nHead of Product\nDirector of Product\nProduct Lead',
       E'Montreal\nQuebec\nCanada'
WHERE EXISTS (SELECT 1 FROM "Record")
  AND NOT EXISTS (SELECT 1 FROM "SyncState" WHERE "id" = 1);

ALTER TABLE "LeadPreference"
  ALTER COLUMN "roleTitles" SET DEFAULT '[]',
  ALTER COLUMN "remoteOnly" SET DEFAULT false,
  ALTER COLUMN "places" SET DEFAULT '[]',
  ALTER COLUMN "skipTerms" SET DEFAULT '[]',
  ALTER COLUMN "hireProvince" SET DEFAULT '',
  ALTER COLUMN "provinceRule" SET DEFAULT false;

ALTER TABLE "SyncState"
  ALTER COLUMN "scoreTitles" SET DEFAULT '',
  ALTER COLUMN "scorePlaces" SET DEFAULT '';

ALTER TABLE "Offer" ALTER COLUMN "currency" SET DEFAULT '';
