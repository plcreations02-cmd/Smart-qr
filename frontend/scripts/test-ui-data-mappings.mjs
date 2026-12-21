import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

const frontendRoot = path.resolve(import.meta.dirname, "..");

function loadExportedHelper(relPath, exportName) {
  const sourcePath = path.join(frontendRoot, relPath);
  const source = fs.readFileSync(sourcePath, "utf8");
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;

  const mod = { exports: {} };
  const fakeRequire = (specifier) => {
    if (specifier === "@/lib/env") {
      return { env: { apiBaseUrl: "http://localhost:4000/api" } };
    }
    if (specifier === "@/lib/auth") {
      return { getAuthSession: () => null };
    }
    return {};
  };

  const fn = new Function("exports", "require", "module", transpiled);
  fn(mod.exports, fakeRequire, mod);
  assert.equal(typeof mod.exports[exportName], "function", `Missing export ${exportName}`);
  return mod.exports[exportName];
}

const normalizeSalesLeadItem = loadExportedHelper(
  "src/lib/sales-leads-api.ts",
  "normalizeSalesLeadItem"
);
const normalizeAdminChangeRequestItem = loadExportedHelper(
  "src/lib/admin-api.ts",
  "normalizeAdminChangeRequestItem"
);

// 1. Sales Follow-ups: assignedSales takes priority
const assignedLead = normalizeSalesLeadItem({
  id: "lead_1",
  status: "CONVERTED",
  contactName: "LiveQA Contact",
  businessName: "LiveQA Lead Cafe",
  createdBySalesId: "exec_creator",
  assignedSalesId: "exec_assigned",
  createdBySales: {
    id: "exec_creator",
    fullName: "Creator Exec",
    email: "creator@example.test",
  },
  assignedSales: {
    id: "exec_assigned",
    fullName: "LiveQA Sales 426196",
    email: "liveqa_sales@example.test",
    username: "liveqa_sales",
  },
  convertedMemberProfileId: "prof_1",
  convertedMemberProfile: {
    id: "prof_1",
    businessName: "LiveQA Lead Cafe",
    ownerName: "LiveQA Owner",
  },
  createdAt: "2026-12-22T00:00:00.000Z",
  updatedAt: "2026-12-22T00:00:00.000Z",
});
assert.equal(assignedLead.salesExecutiveId, "exec_assigned");
assert.equal(assignedLead.salesExecutive?.fullName, "LiveQA Sales 426196");
assert.equal(assignedLead.convertedMemberId, "prof_1");
assert.equal(assignedLead.convertedMember?.businessName, "LiveQA Lead Cafe");

// 2. Sales Follow-ups: falls back to createdBySales when assignedSales is null
const creatorOnlyLead = normalizeSalesLeadItem({
  id: "lead_2",
  status: "NEW",
  createdBySalesId: "exec_creator",
  assignedSalesId: null,
  createdBySales: {
    id: "exec_creator",
    fullName: "Creator Exec",
    email: "creator@example.test",
  },
  assignedSales: null,
  createdAt: "2026-12-22T00:00:00.000Z",
  updatedAt: "2026-12-22T00:00:00.000Z",
});
assert.equal(creatorOnlyLead.salesExecutiveId, "exec_creator");
assert.equal(creatorOnlyLead.salesExecutive?.fullName, "Creator Exec");

// 3. Sales Follow-ups: unassigned stays null
const unassignedLead = normalizeSalesLeadItem({
  id: "lead_3",
  status: "NEW",
  createdBySalesId: null,
  assignedSalesId: null,
  createdBySales: null,
  assignedSales: null,
  createdAt: "2026-12-22T00:00:00.000Z",
  updatedAt: "2026-12-22T00:00:00.000Z",
});
assert.equal(unassignedLead.salesExecutiveId, null);
assert.equal(unassignedLead.salesExecutive, null);

// 4. Change Requests: memberProfile maps to member.businessName + ownerName + email
const changeReq = normalizeAdminChangeRequestItem({
  id: "cr_1",
  fieldName: "address",
  requestedValue: "456 LiveQA Corrected Avenue",
  status: "REJECTED",
  resolutionNote: "LiveQA test rejection verified",
  createdAt: "2026-12-22T00:00:00.000Z",
  memberProfile: {
    id: "prof_1",
    businessName: "LiveQA Lead Cafe 426196",
    ownerName: "LiveQA Owner 426196",
    createdBySalesId: "exec_assigned",
    user: {
      id: "user_1",
      email: "liveqa_lead@example.test",
    },
  },
});
assert.equal(changeReq.member?.id, "prof_1");
assert.equal(changeReq.member?.businessName, "LiveQA Lead Cafe 426196");
assert.equal(changeReq.member?.ownerName, "LiveQA Owner 426196");
assert.equal(changeReq.member?.email, "liveqa_lead@example.test");
assert.equal(changeReq.reviewNote, "LiveQA test rejection verified");

// 5. Change Requests: missing memberProfile stays null
const orphanChangeReq = normalizeAdminChangeRequestItem({
  id: "cr_2",
  fieldName: "address",
  status: "PENDING",
  createdAt: "2026-12-22T00:00:00.000Z",
  memberProfile: null,
});
assert.equal(orphanChangeReq.member, null);

console.log("PASS: 5/5 UI data mapping regression assertions succeeded.");
