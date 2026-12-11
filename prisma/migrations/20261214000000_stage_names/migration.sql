-- Custom column and closing reason names, per pipeline. Display only.
-- Null means Classic (the internal names). No data is changed.
ALTER TABLE "AppSetting" ADD COLUMN "stageNames" JSONB;
