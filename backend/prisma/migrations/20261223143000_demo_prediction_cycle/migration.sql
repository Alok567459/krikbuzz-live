-- DropIndex
DROP INDEX "predictions_userId_matchId_inningsNumber_overNumber_predict_key";

-- AlterTable
ALTER TABLE "matches" ADD COLUMN     "currentCycleStartSeq" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "cycle" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "predictions" ADD COLUMN     "cycle" INTEGER NOT NULL DEFAULT 1;

-- CreateIndex
CREATE UNIQUE INDEX "predictions_userId_matchId_cycle_inningsNumber_overNumber_p_key" ON "predictions"("userId", "matchId", "cycle", "inningsNumber", "overNumber", "predictionType");

