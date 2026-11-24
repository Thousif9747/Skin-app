-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'VIEWER',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Drug" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "genericName" TEXT NOT NULL,
    "brandNames" TEXT NOT NULL,
    "drugClass" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "RashType" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "definition" TEXT NOT NULL,
    "description" TEXT,
    "typicalDistribution" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "drug_rash_associations" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "drugId" TEXT NOT NULL,
    "rashTypeId" TEXT NOT NULL,
    "typicalOnsetMinDays" INTEGER NOT NULL,
    "typicalOnsetMaxDays" INTEGER NOT NULL,
    "systemicFeaturesExpected" TEXT NOT NULL,
    "documented_probability_label" TEXT NOT NULL,
    "base_probability_score" REAL NOT NULL,
    "rashDetails" TEXT,
    "furtherInvestigation" TEXT,
    "references" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "drug_rash_associations_drugId_fkey" FOREIGN KEY ("drugId") REFERENCES "Drug" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "drug_rash_associations_rashTypeId_fkey" FOREIGN KEY ("rashTypeId") REFERENCES "RashType" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "cases" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "drugId" TEXT,
    "rashTypeId" TEXT,
    "systemicSymptoms" TEXT NOT NULL,
    "durationDays" INTEGER NOT NULL,
    "drugStartDate" DATETIME NOT NULL,
    "rashOnsetDate" DATETIME NOT NULL,
    "latencyDays" INTEGER NOT NULL,
    "computedResult" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "cases_drugId_fkey" FOREIGN KEY ("drugId") REFERENCES "Drug" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "cases_rashTypeId_fkey" FOREIGN KEY ("rashTypeId") REFERENCES "RashType" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
