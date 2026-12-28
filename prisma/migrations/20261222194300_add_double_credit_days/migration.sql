-- CreateTable
CREATE TABLE "DoubleCreditDay" (
    "date" DATE NOT NULL,
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DoubleCreditDay_pkey" PRIMARY KEY ("date")
);
