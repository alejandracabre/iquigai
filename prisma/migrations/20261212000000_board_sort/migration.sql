-- Board column sorts, saved per pipeline and column so they follow the owner across devices.
ALTER TABLE "AppSetting" ADD COLUMN "boardSort" JSONB;
