import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const {
  MEMBER_EDITABLE_PROFILE_FIELDS,
  MEMBER_LOCKED_PROFILE_FIELDS,
  findDisallowedMemberProfileFields,
} = require('../dist/members/member-profile-whitelist.constants.js');
const {
  detectImageExtensionByMagicBytes,
  validateAndSanitizeSvg,
  UPLOADS_ASSET_FILENAME_REGEX,
} = require('../dist/uploads/uploads.service.js');
const { STRONG_PASSWORD_REGEX } = require('../dist/auth/dto/change-password.dto.js');

// 1. Strict 9-field member whitelist
const expectedAllowed = [
  'businessName',
  'ownerName',
  'category',
  'feedbackEnabled',
  'whatsappNumber',
  'contactPhone',
  'locationUrl',
  'openingHours',
  'productsServices',
];
assert.equal(MEMBER_EDITABLE_PROFILE_FIELDS.length, 9);
assert.deepEqual([...MEMBER_EDITABLE_PROFILE_FIELDS].sort(), [...expectedAllowed].sort());

assert.deepEqual(
  findDisallowedMemberProfileFields({
    businessName: 'Demo Shop',
    whatsappNumber: '+91 9876543210',
    feedbackEnabled: true,
  }),
  [],
);

for (const locked of MEMBER_LOCKED_PROFILE_FIELDS) {
  const disallowed = findDisallowedMemberProfileFields({ businessName: 'Demo', [locked]: 'x' });
  assert.deepEqual(disallowed, [locked], `Locked field "${locked}" must be rejected`);
}

// 2. Magic byte detection
const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
assert.deepEqual(detectImageExtensionByMagicBytes(pngHeader), { ext: 'png', mimeType: 'image/png' });

const jpgHeader = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
assert.deepEqual(detectImageExtensionByMagicBytes(jpgHeader), {
  ext: 'jpg',
  mimeType: 'image/jpeg',
});

const webpHeader = Buffer.from('RIFF\x00\x00\x00\x00WEBP', 'binary');
assert.deepEqual(detectImageExtensionByMagicBytes(webpHeader), {
  ext: 'webp',
  mimeType: 'image/webp',
});

assert.equal(detectImageExtensionByMagicBytes(Buffer.from('not-an-image')), null);

// 3. SVG sanitizer
const cleanSvg = Buffer.from(
  '<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><circle cx="5" cy="5" r="4"/></svg>',
);
const sanitized = validateAndSanitizeSvg(cleanSvg).toString('utf8');
assert.equal(sanitized.startsWith('<svg'), true);
assert.equal(sanitized.includes('<?xml'), false);

const badSvgs = [
  '<svg><script>alert(1)</script></svg>',
  '<svg onload="alert(1)"></svg>',
  '<svg><a href="javascript:alert(1)">x</a></svg>',
  '<svg><foreignObject></foreignObject></svg>',
  '<svg><iframe src="https://evil.example"></iframe></svg>',
  '<svg><object data="x"></object></svg>',
  '<svg><embed src="x"/></svg>',
  '<svg><image xlink:href="https://evil.example/a.png"/></svg>',
  '<div>not svg</div>',
];
for (const payload of badSvgs) {
  assert.throws(() => validateAndSanitizeSvg(Buffer.from(payload)), /SVG/);
}

// 4. Upload filename regex
assert.equal(UPLOADS_ASSET_FILENAME_REGEX.test('a1b2c3d4e5f60718293a4b5c.png'), true);
assert.equal(UPLOADS_ASSET_FILENAME_REGEX.test('a1b2c3d4e5f60718293a4b5c.svg'), true);
assert.equal(UPLOADS_ASSET_FILENAME_REGEX.test('../secret.png'), false);
assert.equal(UPLOADS_ASSET_FILENAME_REGEX.test('a1b2c3d4e5f60718293a4b5c.exe'), false);

// 5. Strong password regex
assert.equal(STRONG_PASSWORD_REGEX.test('StrongPass1'), true);
assert.equal(STRONG_PASSWORD_REGEX.test('weakpass'), false);
assert.equal(STRONG_PASSWORD_REGEX.test('NoNumberPass'), false);
assert.equal(STRONG_PASSWORD_REGEX.test('Short1A'), false);

console.log('RBAC_WHITELIST_AND_UPLOAD_SECURITY_TESTS: PASS');
