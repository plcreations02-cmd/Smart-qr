export const MEMBER_EDITABLE_PROFILE_FIELDS = [
  'businessName',
  'ownerName',
  'category',
  'feedbackEnabled',
  'whatsappNumber',
  'contactPhone',
  'locationUrl',
  'openingHours',
  'productsServices',
] as const;

export type MemberEditableProfileField = (typeof MEMBER_EDITABLE_PROFILE_FIELDS)[number];

export const MEMBER_EDITABLE_FIELD_SET: ReadonlySet<string> = new Set<string>(
  MEMBER_EDITABLE_PROFILE_FIELDS,
);

export const MEMBER_LOCKED_PROFILE_FIELDS = [
  'logoUrl',
  'logoMeta',
  'bannerUrl',
  'bannerMeta',
  'description',
  'websiteUrl',
  'googleReviewUrl',
  'feedbackUrl',
  'socialLinks',
  'address',
  'mobile',
  'qrTheme',
] as const;

export const CHANGE_REQUEST_ALLOWED_FIELDS = [
  'logoUrl',
  'bannerUrl',
  'description',
  'websiteUrl',
  'googleReviewUrl',
  'feedbackUrl',
  'socialLinks',
  'address',
  'mobile',
  'qrTheme',
] as const;

export const CHANGE_REQUEST_ALLOWED_FIELD_SET: ReadonlySet<string> = new Set<string>(
  CHANGE_REQUEST_ALLOWED_FIELDS,
);

export function findDisallowedMemberProfileFields(body: Record<string, unknown>): string[] {
  return Object.keys(body).filter((key) => !MEMBER_EDITABLE_FIELD_SET.has(key));
}
