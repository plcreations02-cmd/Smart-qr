import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "../..");

// 1. Parse backend CHANGE_REQUEST_ALLOWED_FIELDS
const backendConst = fs.readFileSync(
  path.join(root, "backend/src/members/member-profile-whitelist.constants.ts"),
  "utf8"
);
const backendMatch = backendConst.match(/CHANGE_REQUEST_ALLOWED_FIELDS\s*=\s*\[([\s\S]*?)\]\s*as const/);
assert.ok(backendMatch, "CHANGE_REQUEST_ALLOWED_FIELDS not found");
const backendKeys = [...backendMatch[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
assert.equal(backendKeys.length, 10, `Expected 10 backend locked fields, got ${backendKeys.length}`);

// 2. Parse frontend LOCKED_FIELD_OPTIONS keys
const editorSrc = fs.readFileSync(
  path.join(root, "frontend/src/components/member/business-profile-editor.tsx"),
  "utf8"
);
const feMatch = editorSrc.match(/LOCKED_FIELD_OPTIONS:\s*readonly\s+LockedFieldOption\[\]\s*=\s*\[([\s\S]*?)\]\s*as const/);
assert.ok(feMatch, "LOCKED_FIELD_OPTIONS not found");
const feKeys = [...feMatch[1].matchAll(/key:\s*"([^"]+)"/g)].map((m) => m[1]);

assert.deepEqual(
  [...feKeys].sort(),
  [...backendKeys].sort(),
  `Frontend LOCKED_FIELD_OPTIONS keys must match backend CHANGE_REQUEST_ALLOWED_FIELDS.\nFE: ${feKeys}\nBE: ${backendKeys}`
);

// 3. Ensure Website URL maps specifically to websiteUrl
assert.ok(
  feMatch[1].includes('{ key: "websiteUrl", label: "Website URL" }'),
  "Website URL must map to key 'websiteUrl'"
);

// 4. Ensure registrations-panel guards detail.payments and re-fetches full detail
const regPanelSrc = fs.readFileSync(
  path.join(root, "frontend/src/components/admin/registrations-panel.tsx"),
  "utf8"
);
assert.ok(
  regPanelSrc.includes("(detail.payments ?? []).length"),
  "registrations-panel must guard detail.payments with nullish fallback"
);
assert.ok(
  regPanelSrc.includes("const refreshed = await getAdminRegistrationDetail(selectedRegId);"),
  "handleRegistrationDecision must re-fetch full registration detail"
);

// 5. Ensure Sales Wallet copy mentions QR activation trigger
const walletSrc = fs.readFileSync(
  path.join(root, "frontend/src/components/sales/sales-wallet-panel.tsx"),
  "utf8"
);
assert.ok(
  walletSrc.includes("permanent QR code is activated"),
  "sales-wallet-panel copy should explain QR activation requirement"
);

// 6. Ensure Payment Approval/Rejection buttons depend on payment status (SUBMITTED), NOT registration status
assert.ok(
  regPanelSrc.includes('const isPaymentPending = latestPaymentStatus === "SUBMITTED";'),
  "registrations-panel must check latestPaymentStatus === SUBMITTED"
);
assert.ok(
  regPanelSrc.includes("const canRecordOfflinePayment = Boolean(") &&
    regPanelSrc.includes("(latestPayment && isPaymentPending) || canRecordOfflinePayment"),
  "canDecidePayment must enable SUBMITTED payments and offline recording when no payment row exists"
);
assert.ok(
  regPanelSrc.includes("registrationApprovalStatus"),
  "Current registration status must read registrationApprovalStatus before falling back to applicationStatus"
);
assert.ok(
  regPanelSrc.includes("disabled={!canDecidePayment || decisionSubmitting}"),
  "Approve/Reject Payment buttons must use canDecidePayment"
);
assert.ok(
  regPanelSrc.includes("Payment Approved") && regPanelSrc.includes("Payment Rejected"),
  "Must render explicit Payment Approved and Payment Rejected states"
);
assert.ok(
  regPanelSrc.includes("hasPaymentMetadataGap"),
  "Must show data-integrity warning when verification timestamp is missing"
);

// 7. Ensure change-request decision contracts use APPROVED / REJECTED + resolutionNote
const adminApiSrc = fs.readFileSync(path.join(root, "frontend/src/lib/admin-api.ts"), "utf8");
const salesApiSrc = fs.readFileSync(path.join(root, "frontend/src/lib/sales-api.ts"), "utf8");
const salesMgmtSrc = fs.readFileSync(
  path.join(root, "frontend/src/components/admin/sales-management-panel.tsx"),
  "utf8"
);
const salesPageSrc = fs.readFileSync(
  path.join(root, "frontend/src/app/sales/page.tsx"),
  "utf8"
);
assert.ok(
  adminApiSrc.includes('decision: "APPROVED" | "REJECTED"; resolutionNote?: string'),
  "decideAdminChangeRequest must require APPROVED | REJECTED and resolutionNote"
);
assert.ok(
  salesApiSrc.includes('decision: "APPROVED" | "REJECTED"; resolutionNote?: string'),
  "decideSalesChangeRequest must require APPROVED | REJECTED and resolutionNote"
);
assert.ok(
  salesMgmtSrc.includes('handleDecideRequest(req.id, "APPROVED")') &&
    salesMgmtSrc.includes('handleDecideRequest(req.id, "REJECTED")'),
  "Super Admin change-request buttons must send APPROVED / REJECTED"
);
assert.ok(
  salesPageSrc.includes('handleRequestDecision(req.id, "APPROVED")') &&
    salesPageSrc.includes('handleRequestDecision(req.id, "REJECTED")'),
  "Sales Executive change-request buttons must send APPROVED / REJECTED"
);

console.log("PASS: 14/14 hotfix, payment-independence & change-request decision assertions succeeded.");
