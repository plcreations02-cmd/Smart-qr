import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const BASE = process.env.E2E_API_BASE_URL || 'http://localhost:4000/api';
const prisma = new PrismaClient();
const runId = Date.now().toString(36);

const adminEmail = `e2e-admin-${runId}@smartqr-e2e.local`;
const adminPass = crypto.randomBytes(16).toString('base64url');
const memberAEmail = `e2e-a-${runId}@smartqr-e2e.local`;
const memberAPass = crypto.randomBytes(16).toString('base64url');
const memberAMobile = `+9191${String(Date.now()).slice(-8)}`;
const memberBEmail = `e2e-b-${runId}@smartqr-e2e.local`;
const memberBPass = crypto.randomBytes(16).toString('base64url');
const memberBMobile = `+9190${String(Date.now()).slice(-8)}`;
const bruteEmail = `e2e-brute-${runId}@smartqr-e2e.local`;

async function req(path, opts = {}) {
  const res = await fetch(`${BASE}${path}`, {
    ...opts,
    headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
  });
  let body = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  return { status: res.status, body, headers: res.headers };
}

const results = [];
async function check(name, fn) {
  try {
    await fn();
    results.push({ name, pass: true });
    console.log(`PASS: ${name}`);
  } catch (err) {
    results.push({ name, pass: false, error: err.message });
    console.error(`FAIL: ${name} -> ${err.message}`);
    throw err;
  }
}

try {
  await check('DB identity is strictly plcreations_smartqr / smartqr_app', async () => {
    const r = await req('/health/db');
    assert.equal(r.status, 200);
    assert.equal(r.body.status, 'ok');
    assert.equal(r.body.databaseVerified, true);
    assert.equal(r.body.roleVerified, true);
  });

  await check('Helmet security headers active and X-Powered-By hidden', async () => {
    const r = await req('/health');
    assert.equal(r.status, 200);
    assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(r.headers.get('x-powered-by'), null);
    assert.ok(r.headers.get('x-frame-options'));
  });

  const settings = await prisma.platformSettings.findUnique({ where: { id: 'default' } });
  const feeInr = settings?.registrationFeeInr ?? 100;

  await prisma.user.create({
    data: {
      email: adminEmail,
      passwordHash: await bcrypt.hash(adminPass, 10),
      role: 'SUPER_ADMIN',
      isActive: true,
      accountStatus: 'ACTIVE',
    },
  });

  let regAId;
  await check('Step 1: Member A registers (pending)', async () => {
    const r = await req('/registrations', {
      method: 'POST',
      body: JSON.stringify({
        email: memberAEmail,
        password: memberAPass,
        businessName: 'E2E Sunrise Cafe',
        ownerName: 'Asha E2E',
        mobile: memberAMobile,
        category: 'Food & Beverages',
      }),
    });
    assert.equal(r.status, 201);
    assert.equal(r.body.status, 'PENDING_PAYMENT');
    assert.equal('passwordHash' in r.body, false);
    regAId = r.body.registrationId;
  });

  await check('Step 2: Member A submits payment proof & blocks wrong email/amount', async () => {
    const wrongEmail = await req(`/registrations/${regAId}/payments`, {
      method: 'POST',
      body: JSON.stringify({
        email: 'attacker@smartqr-e2e.local',
        amountInr: feeInr,
        transactionRef: `UTR-ATK-${runId}`,
      }),
    });
    assert.equal(wrongEmail.status, 403);

    const wrongAmt = await req(`/registrations/${regAId}/payments`, {
      method: 'POST',
      body: JSON.stringify({
        email: memberAEmail,
        amountInr: feeInr + 1,
        transactionRef: `UTR-AMT-${runId}`,
      }),
    });
    assert.equal(wrongAmt.status, 400);

    const ok = await req(`/registrations/${regAId}/payments`, {
      method: 'POST',
      body: JSON.stringify({
        email: memberAEmail,
        amountInr: feeInr,
        transactionRef: `UTR-E2E-${runId}`,
        paymentMethod: 'UPI',
        payerName: 'Asha E2E',
        proofUrl: 'https://example.com/e2e-proof.png',
      }),
    });
    assert.equal(ok.status, 201);
    assert.equal(ok.body.applicationStatus, 'PAYMENT_SUBMITTED');
  });

  let adminToken;
  await check('Step 3: Super Admin logs in, approves Member A, blocks duplicate approval', async () => {
    const login = await req('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: adminEmail, password: adminPass, portalRole: 'SUPER_ADMIN' }),
    });
    assert.equal(login.status, 200);
    adminToken = login.body.accessToken;

    const approve = await req(`/admin/registrations/${regAId}/decision`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ decision: 'APPROVE', decisionNote: 'E2E verified' }),
    });
    assert.ok(approve.status === 200 || approve.status === 201);
    assert.equal(approve.body.applicationStatus, 'APPROVED');

    const dup = await req(`/admin/registrations/${regAId}/decision`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ decision: 'APPROVE' }),
    });
    assert.equal(dup.status, 409);
  });

  let tokenA;
  await check('Step 4: Approved Member A logs in & invalid JWT is rejected', async () => {
    const badJwt = await req('/auth/me', { headers: { Authorization: 'Bearer invalid.jwt.token' } });
    assert.equal(badJwt.status, 401);

    const login = await req('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: memberAEmail, password: memberAPass, portalRole: 'MEMBER' }),
    });
    assert.equal(login.status, 200);
    assert.equal('passwordHash' in login.body.user, false);
    tokenA = login.body.accessToken;
  });

  await check('Step 5: Member A updates business profile & unsafe URLs rejected', async () => {
    const badUrl = await req('/members/me/profile', {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ googleReviewUrl: 'javascript:alert(1)' }),
    });
    assert.equal(badUrl.status, 400);

    const ok = await req('/members/me/profile', {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        businessName: '=E2E Sunrise Cafe',
        description: 'Freshly brewed coffee and pastries.',
        websiteUrl: 'https://sunrisecafe.example',
        googleReviewUrl: 'https://g.page/sunrise-cafe/review',
        feedbackEnabled: true,
        socialLinks: { instagram: 'https://instagram.com/sunrisecafe' },
      }),
    });
    assert.equal(ok.status, 200);
  });

  let qrA;
  await check('Step 6: Permanent QR generated, idempotent, PNG/PDF valid', async () => {
    const g1 = await req('/members/me/qr', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.ok(g1.status === 200 || g1.status === 201);
    qrA = g1.body;

    const g2 = await req('/members/me/qr', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(g2.body.uniqueCode, qrA.uniqueCode);
    assert.equal(g2.body.publicUrl, qrA.publicUrl);

    const pngRes = await fetch(`${BASE}/members/me/qr/download/png`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(pngRes.status, 200);
    const pngBuf = Buffer.from(await pngRes.arrayBuffer());
    assert.equal(pngBuf[0], 0x89);
    assert.equal(pngBuf[1], 0x50);

    const pdfRes = await fetch(`${BASE}/members/me/qr/download/pdf`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(pdfRes.status, 200);
    const pdfBuf = Buffer.from(await pdfRes.arrayBuffer());
    assert.equal(pdfBuf.subarray(0, 5).toString('ascii'), '%PDF-');
  });

  await check('Step 7 & 8: Public QR scan & feedback submission with privacy', async () => {
    const pub = await req(`/public/q/${qrA.uniqueCode}`);
    assert.equal(pub.status, 200);
    assert.equal('email' in pub.body.business, false);
    assert.equal('passwordHash' in pub.body.business, false);
    assert.equal('mobile' in pub.body.business, false);

    const fb = await req(`/public/q/${qrA.uniqueCode}/feedback`, {
      method: 'POST',
      body: JSON.stringify({
        customerName: 'Vikram',
        rating: 5,
        message: 'Great hospitality and spotless cafe!',
      }),
    });
    assert.equal(fb.status, 201);

    const badHp = await req(`/public/q/${qrA.uniqueCode}/feedback`, {
      method: 'POST',
      body: JSON.stringify({ rating: 5, message: 'spam', websiteHp: 'spam.test' }),
    });
    assert.equal(badHp.status, 400);
  });

  await check('Step 9: Member ownership isolation & RBAC enforced', async () => {
    await prisma.user.create({
      data: {
        email: memberBEmail,
        passwordHash: await bcrypt.hash(memberBPass, 10),
        role: 'MEMBER',
        isActive: true,
        accountStatus: 'ACTIVE',
        memberProfile: {
          create: {
            businessName: 'E2E Other Biz',
            ownerName: 'Other Owner',
            mobile: memberBMobile,
            applicationStatus: 'APPROVED',
          },
        },
      },
    });
    const loginB = await req('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: memberBEmail, password: memberBPass, portalRole: 'MEMBER' }),
    });
    const tokenB = loginB.body.accessToken;

    const fbB = await req('/members/me/feedback', {
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    assert.equal(fbB.status, 200);
    assert.equal(fbB.body.summary.totalCount, 0);

    const fbA = await req('/members/me/feedback', {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(fbA.status, 200);
    assert.equal(fbA.body.summary.totalCount, 1);
    assert.equal(fbA.body.items[0].customerName, 'Vikram');

    const adminBlocked = await req('/admin/stats', {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(adminBlocked.status, 403);
  });

  await check('Step 10: Admin views members, payments, QR, feedback, reports & CSV formula-safe', async () => {
    const stats = await req('/admin/stats', { headers: { Authorization: `Bearer ${adminToken}` } });
    assert.equal(stats.status, 200);
    assert.ok(stats.body.totalRegistrations >= 2);
    assert.ok(stats.body.totalFeedback >= 1);

    const csvRes = await fetch(`${BASE}/admin/reports/members?format=csv`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(csvRes.status, 200);
    const csvText = await csvRes.text();
    assert.equal(csvText.toLowerCase().includes('passwordhash'), false);
    assert.ok(csvText.includes("'=E2E Sunrise Cafe"));

    const logs = await req('/admin/audit-logs?page=1&limit=10', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(logs.status, 200);
    assert.ok(logs.body.items.length >= 1);
  });

  await check('Security: Login brute-force protection triggers 429 after 10 attempts', async () => {
    let saw429 = false;
    for (let i = 0; i < 12; i++) {
      const r = await req('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: bruteEmail, password: 'wrong-password' }),
      });
      if (r.status === 429) {
        saw429 = true;
        break;
      }
    }
    assert.equal(saw429, true);
  });

  console.log(`\nALL_E2E_SECURITY_CHECKS_PASSED: ${results.length}/${results.length}`);
} finally {
  const testUsers = await prisma.user.findMany({
    where: { email: { in: [adminEmail, memberAEmail, memberBEmail] } },
    select: { id: true },
  });
  const ids = testUsers.map((u) => u.id);
  if (ids.length > 0) {
    await prisma.auditLog.deleteMany({ where: { actorId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
  }
  await prisma.$disconnect();
}
