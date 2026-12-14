-- Initial schema including SSH key and SSHX session management.
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "discordId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Node" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Node_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Instance" (
    "id" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "productType" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'unknown',
    "ownerId" TEXT NOT NULL,
    "ownerDiscordId" TEXT,
    "nodeId" TEXT NOT NULL,
    "sshHost" TEXT,
    "sshPort" INTEGER NOT NULL DEFAULT 22,
    "sshUsername" TEXT,
    "sshHostKeySha256" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Instance_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "SshKey" (
    "id" TEXT NOT NULL,
    "instanceId" TEXT NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "publicKey" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "addedByDiscordId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedAt" TIMESTAMP(3),
    CONSTRAINT "SshKey_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "SshxSession" (
    "id" TEXT NOT NULL,
    "instanceId" TEXT NOT NULL,
    "requestedByDiscordId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'starting',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    CONSTRAINT "SshxSession_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "User_discordId_key" ON "User"("discordId");
CREATE UNIQUE INDEX "Node_name_key" ON "Node"("name");
CREATE UNIQUE INDEX "Instance_externalId_key" ON "Instance"("externalId");
CREATE INDEX "Instance_ownerId_idx" ON "Instance"("ownerId");
CREATE INDEX "Instance_ownerDiscordId_idx" ON "Instance"("ownerDiscordId");
CREATE INDEX "Instance_nodeId_idx" ON "Instance"("nodeId");
CREATE UNIQUE INDEX "SshKey_instanceId_fingerprint_key" ON "SshKey"("instanceId", "fingerprint");
CREATE INDEX "SshKey_instanceId_status_idx" ON "SshKey"("instanceId", "status");
CREATE INDEX "SshxSession_instanceId_status_idx" ON "SshxSession"("instanceId", "status");
CREATE INDEX "SshxSession_requestedByDiscordId_status_idx" ON "SshxSession"("requestedByDiscordId", "status");
ALTER TABLE "SshKey" ADD CONSTRAINT "SshKey_instanceId_fkey"
FOREIGN KEY ("instanceId") REFERENCES "Instance"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SshxSession" ADD CONSTRAINT "SshxSession_instanceId_fkey"
FOREIGN KEY ("instanceId") REFERENCES "Instance"("id") ON DELETE CASCADE ON UPDATE CASCADE;
