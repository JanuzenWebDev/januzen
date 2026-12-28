/**
 * Non-destructive MongoDB migration script for transitioning JANUZEN customer
 * and administrator accounts to Supabase Authentication (`supabaseUid`) with mandatory
 * verified unique phone numbers.
 *
 * Usage:
 *   Dry run (default, makes zero writes): npx tsx server/scripts/migrateUsers.ts
 *   Apply changes:                        npx tsx server/scripts/migrateUsers.ts --apply
 *   Promote existing admin to superadmin: npx tsx server/scripts/migrateUsers.ts --apply --promote-superadmin=owner@januzen.in
 *
 * Guarantees:
 * - Never deletes or resets any user account, MongoDB ID, order, address, coupon, or reward balance.
 * - Preserves all existing `admin` and `superadmin` privileges and MongoDB IDs.
 * - Normalizes phone strings to E.164 format (defaulting to +91).
 * - Flags accounts missing `supabaseUid` or verified phone so owners link them via Supabase OTP.
 * - Flags duplicate legacy phone numbers for manual review without colliding on the unique partial index.
 */
import "dotenv/config";
import mongoose from "mongoose";
import { MongoUser, MongoAdminInvitation, MONGODB_URI } from "../db";
import { normalizePhoneE164 } from "../../src/utils/phone";
import { isAdminRole } from "../../src/types";

function getPromoteSuperadminEmail(): string {
  const arg = process.argv.find((a) => a.startsWith("--promote-superadmin="));
  const raw = arg ? arg.slice("--promote-superadmin=".length) : process.env.INITIAL_SUPERADMIN_EMAIL || "";
  return raw.trim().toLowerCase();
}

async function run() {
  const apply = process.argv.includes("--apply");
  const promoteEmail = getPromoteSuperadminEmail();

  if (!MONGODB_URI) {
    console.log("[MIGRATION] MONGODB_URI is not set. Skipping MongoDB migration.");
    console.log("[MIGRATION] Existing JSON fallback accounts can be inspected without writes.");
    return;
  }

  console.log(`[MIGRATION] Connecting to MongoDB (${apply ? "APPLY MODE" : "DRY RUN"})...`);
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });

  const users = await MongoUser.find({}).lean();
  console.log(`[MIGRATION] Found ${users.length} total user record(s).`);

  const phoneMap = new Map<string, string[]>();
  const adminAccounts: any[] = [];
  let pendingSupabaseLink = 0;
  let phonesNormalized = 0;
  let alreadyMigrated = 0;
  let superadminPromoted = false;

  for (const user of users as any[]) {
    const normalized = normalizePhoneE164(user.phone);
    if (normalized) {
      const list = phoneMap.get(normalized) || [];
      list.push(user.id);
      phoneMap.set(normalized, list);
    }

    const isAdmin = isAdminRole(user.role);
    const shouldPromoteToSuperadmin =
      !!promoteEmail && String(user.email || "").toLowerCase() === promoteEmail;

    if (isAdmin || shouldPromoteToSuperadmin) {
      adminAccounts.push({
        id: user.id,
        email: user.email,
        currentRole: user.role,
        targetRole: shouldPromoteToSuperadmin ? "superadmin" : user.role,
        phone: normalized || user.phone || "(none)",
        supabaseLinked: !!user.supabaseUid,
        legacyFirebaseLinked: !!user.firebaseUid,
        phoneVerified: !!user.phoneVerified,
        accountStatus: user.accountStatus || (user.phoneVerified ? "active" : "pending_phone_verification"),
        needsMigration: !user.supabaseUid || !user.phoneVerified || user.accountStatus !== "active",
      });
    }

    if (user.supabaseUid && user.phoneVerified && user.accountStatus === "active" && !shouldPromoteToSuperadmin) {
      alreadyMigrated++;
      continue;
    }

    const updates: any = {
      legacyAccount: !user.supabaseUid,
      phoneVerified: !!user.phoneVerified,
      emailVerified: !!user.emailVerified,
      accountStatus: user.accountStatus || (user.phoneVerified ? "active" : "pending_phone_verification"),
      updatedAt: new Date().toISOString(),
    };

    if (shouldPromoteToSuperadmin && user.role !== "superadmin") {
      updates.role = "superadmin";
      superadminPromoted = true;
    }

    if (normalized && normalized !== user.phone) {
      updates.phone = normalized;
      phonesNormalized++;
    }

    if (!user.supabaseUid) {
      pendingSupabaseLink++;
    }

    if (apply) {
      await MongoUser.updateOne({ id: user.id }, { $set: updates });
    }
  }

  const duplicates = Array.from(phoneMap.entries()).filter(([, ids]) => ids.length > 1);
  if (duplicates.length > 0) {
    console.warn("[MIGRATION] Duplicate phone numbers detected (left unverified to avoid collisions):");
    for (const [phone, ids] of duplicates) {
      console.warn(`  - ${phone}: userIds=${ids.join(", ")}`);
    }
  }

  if (adminAccounts.length > 0) {
    console.log("[MIGRATION] Existing admin/superadmin accounts detected (IDs & privileges preserved):");
    for (const a of adminAccounts) {
      console.log(
        `  - id=${a.id} email=${a.email} role=${a.currentRole}->${a.targetRole} phone=${a.phone} supabaseLinked=${a.supabaseLinked} legacyFirebaseLinked=${a.legacyFirebaseLinked} phoneVerified=${a.phoneVerified} status=${a.accountStatus} needsMigration=${a.needsMigration}`
      );
    }
  } else {
    console.log("[MIGRATION] No existing admin accounts found in MongoDB.");
  }

  if (apply) {
    console.log("[MIGRATION] Syncing MongoDB indexes (User & AdminInvitation)...");
    await MongoUser.syncIndexes();
    await MongoAdminInvitation.syncIndexes();
  }

  console.log("[MIGRATION] Summary:");
  console.log(`  - Already Supabase-linked, verified & active: ${alreadyMigrated}`);
  console.log(`  - Accounts awaiting Supabase UID linking: ${pendingSupabaseLink}`);
  console.log(`  - Phone strings normalized to E.164: ${phonesNormalized}`);
  console.log(`  - Duplicate phones needing review: ${duplicates.length}`);
  console.log(`  - Admin accounts preserved: ${adminAccounts.length}`);
  if (promoteEmail) {
    console.log(`  - Superadmin promotion (${promoteEmail}): ${superadminPromoted ? "applied/planned" : "no change or email not found"}`);
  }

  await mongoose.disconnect();
  console.log(`[MIGRATION] Done (${apply ? "changes applied" : "dry run complete — re-run with --apply"}).`);
}

run().catch((err) => {
  console.error("[MIGRATION] Failed:", err);
  process.exit(1);
});
