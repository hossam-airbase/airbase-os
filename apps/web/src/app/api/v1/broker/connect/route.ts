import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@db/index.ts";
import { brokerAccounts, brokerCredentialsVault } from "@db/schema.ts";
import { verifyBearerRequest, syncAuthenticatedUser } from "@airbase/server/auth.ts";
import { recordAuditEvent, updateSettings } from "@airbase/server/db-helpers.ts";
import { CapitalBrokerError } from "@airbase/broker/capital-adapter.ts";
import { setBrokerSession } from "@airbase/broker/registry.ts";
import { encryptBrokerCredentials, isVaultPersistenceConfigured } from "@airbase/broker/vault.ts";

const ConnectSchema = z.object({
  environment: z.enum(["DEMO", "LIVE"]),
  apiKey: z.string().min(4).max(256),
  identifier: z.string().min(2).max(256),
  apiPassword: z.string().min(2).max(256),
  saveToVault: z.boolean().optional(),
});

export async function POST(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded) return NextResponse.json({ error: "AUTHENTICATION_REQUIRED" }, { status: 401 });

  try {
    const parsed = ConnectSchema.parse(await req.json());
    await syncAuthenticatedUser(decoded);

    const session = setBrokerSession(decoded.uid, parsed.environment, {
      apiKey: parsed.apiKey.trim(),
      identifier: parsed.identifier.trim(),
      apiPassword: parsed.apiPassword,
    });

    const { activeAccountId, accounts } = await session.authenticate(true);

    for (const acc of accounts) {
      await db
        .insert(brokerAccounts)
        .values({
          userUid: decoded.uid,
          brokerId: "capital_com",
          accountId: acc.accountId,
          accountName: acc.accountName,
          environment: parsed.environment,
          accountType: acc.accountType,
          status: acc.status,
          currency: acc.currency,
          hedgingMode: acc.hedgingMode,
          balance: String(acc.balance),
          equity: String(acc.equity),
          availableFunds: String(acc.available),
          marginUsed: String(acc.deposit),
          isActiveSelection: acc.accountId === activeAccountId,
          verifiedAt: null,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [brokerAccounts.userUid, brokerAccounts.brokerId, brokerAccounts.environment, brokerAccounts.accountId],
          set: {
            accountName: acc.accountName,
            status: acc.status,
            currency: acc.currency,
            hedgingMode: acc.hedgingMode,
            balance: String(acc.balance),
            equity: String(acc.equity),
            availableFunds: String(acc.available),
            marginUsed: String(acc.deposit),
            updatedAt: new Date(),
          },
        });
    }

    let vaultSaved = false;
    let vaultNotice: string | null = null;
    if (parsed.saveToVault) {
      if (isVaultPersistenceConfigured()) {
        const envelope = encryptBrokerCredentials({
          apiKey: parsed.apiKey.trim(),
          identifier: parsed.identifier.trim(),
          apiPassword: parsed.apiPassword,
        });
        await db
          .insert(brokerCredentialsVault)
          .values({
            userUid: decoded.uid,
            brokerId: "capital_com",
            environment: parsed.environment,
            keyVersion: envelope.keyVersion,
            ivHex: envelope.ivHex,
            authTagHex: envelope.authTagHex,
            ciphertextBase64: envelope.ciphertextBase64,
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: [brokerCredentialsVault.userUid, brokerCredentialsVault.brokerId, brokerCredentialsVault.environment],
            set: {
              keyVersion: envelope.keyVersion,
              ivHex: envelope.ivHex,
              authTagHex: envelope.authTagHex,
              ciphertextBase64: envelope.ciphertextBase64,
              updatedAt: new Date(),
            },
          });
        vaultSaved = true;
      } else {
        vaultNotice = "Session connected in server memory only. Set AIRBASE_VAULT_MASTER_KEY in Settings -> Secrets to persist encrypted credentials.";
      }
    }

    await updateSettings(decoded.uid, {
      activeEnvironment: parsed.environment,
      activeAccountId: activeAccountId ?? accounts[0]?.accountId ?? null,
    });
    await recordAuditEvent({
      userUid: decoded.uid,
      environment: parsed.environment,
      eventType: "BROKER_CONNECTED",
      source: "CAPITAL_COM_ADAPTER",
      payload: { accountCount: accounts.length, brokerActiveAccountId: activeAccountId, vaultSaved },
    });

    return NextResponse.json({
      environment: parsed.environment,
      brokerActiveAccountId: activeAccountId,
      verifiedAccountId: session.getVerifiedAccountId(),
      accounts,
      vaultSaved,
      vaultNotice,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "INVALID_CREDENTIALS_PAYLOAD" }, { status: 400 });
    }
    if (error instanceof CapitalBrokerError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
    }
    return NextResponse.json({ error: error instanceof Error ? error.message : "Broker connection failed." }, { status: 500 });
  }
}
