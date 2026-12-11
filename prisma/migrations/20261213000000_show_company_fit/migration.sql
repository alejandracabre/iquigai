-- Company fit is optional and hidden by default. Existing rows get false; no data is changed.
ALTER TABLE "AppSetting" ADD COLUMN "showCompanyFit" BOOLEAN NOT NULL DEFAULT false;
