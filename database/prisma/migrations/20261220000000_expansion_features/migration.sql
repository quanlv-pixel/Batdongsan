-- CreateEnum
CREATE TYPE "BoostTier" AS ENUM ('FREE', 'SILVER', 'DIAMOND');

-- CreateEnum
CREATE TYPE "EmploymentType" AS ENUM ('FULL_TIME', 'PARTNER');

-- CreateEnum
CREATE TYPE "ContractStatus" AS ENUM ('ACTIVE', 'EXPIRED');

-- CreateEnum
CREATE TYPE "ConsignmentStatus" AS ENUM ('NEW', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "FinancialReadiness" AS ENUM ('CASH_READY', 'PRE_APPROVED_LOAN', 'EXPLORING_LOAN', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "UrgencyLevel" AS ENUM ('WITHIN_30_DAYS', 'ONE_TO_THREE_MONTHS', 'THREE_TO_SIX_MONTHS', 'BROWSING');

-- CreateEnum
CREATE TYPE "LeadRating" AS ENUM ('S', 'A', 'B', 'C');

-- AlterTable: listings (VIP/Featured boost columns)
ALTER TABLE "listings"
ADD COLUMN "boostTier" "BoostTier" NOT NULL DEFAULT 'FREE',
ADD COLUMN "boostPriority" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "boostExpiresAt" TIMESTAMP(3);

-- AlterTable: contact_requests (lead qualification & weighted score columns)
ALTER TABLE "contact_requests"
ADD COLUMN "financialReadiness" "FinancialReadiness",
ADD COLUMN "urgencyLevel" "UrgencyLevel",
ADD COLUMN "leadScore" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN "leadRating" "LeadRating" NOT NULL DEFAULT 'C',
ADD COLUMN "leadScoreBreakdown" JSONB;

-- CreateTable: agent_contracts
CREATE TABLE "agent_contracts" (
    "id" TEXT NOT NULL,
    "agentId" TEXT NOT NULL,
    "contractCode" TEXT NOT NULL,
    "employmentType" "EmploymentType" NOT NULL DEFAULT 'FULL_TIME',
    "baseSalaryVnd" BIGINT NOT NULL DEFAULT 0,
    "commissionRate" DOUBLE PRECISION NOT NULL DEFAULT 2.0,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3),
    "status" "ContractStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "agent_contracts_pkey" PRIMARY KEY ("id")
);

-- CreateTable: consignment_requests
CREATE TABLE "consignment_requests" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "assignedAgentId" TEXT,
    "title" TEXT NOT NULL,
    "propertyType" "PropertyType" NOT NULL,
    "transactionType" "TransactionType" NOT NULL,
    "expectedPriceVnd" BIGINT NOT NULL,
    "areaSqm" DOUBLE PRECISION NOT NULL,
    "province" TEXT NOT NULL,
    "district" TEXT NOT NULL,
    "ward" TEXT,
    "notes" TEXT,
    "status" "ConsignmentStatus" NOT NULL DEFAULT 'NEW',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "consignment_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "listings_status_boostPriority_createdAt_idx" ON "listings"("status", "boostPriority", "createdAt");

-- CreateIndex
CREATE INDEX "contact_requests_leadRating_leadScore_idx" ON "contact_requests"("leadRating", "leadScore");

-- CreateIndex
CREATE UNIQUE INDEX "agent_contracts_agentId_key" ON "agent_contracts"("agentId");

-- CreateIndex
CREATE UNIQUE INDEX "agent_contracts_contractCode_key" ON "agent_contracts"("contractCode");

-- CreateIndex
CREATE INDEX "agent_contracts_status_idx" ON "agent_contracts"("status");

-- CreateIndex
CREATE INDEX "consignment_requests_ownerId_idx" ON "consignment_requests"("ownerId");

-- CreateIndex
CREATE INDEX "consignment_requests_assignedAgentId_idx" ON "consignment_requests"("assignedAgentId");

-- CreateIndex
CREATE INDEX "consignment_requests_status_idx" ON "consignment_requests"("status");

-- AddForeignKey
ALTER TABLE "agent_contracts" ADD CONSTRAINT "agent_contracts_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consignment_requests" ADD CONSTRAINT "consignment_requests_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consignment_requests" ADD CONSTRAINT "consignment_requests_assignedAgentId_fkey" FOREIGN KEY ("assignedAgentId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Enable Row Level Security (Supabase posture parity)
ALTER TABLE "public"."agent_contracts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."consignment_requests" ENABLE ROW LEVEL SECURITY;
