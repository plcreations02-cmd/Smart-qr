export const ALLOWED_QR_FIELDS = [
  'businessName',
  'logoUrl',
  'description',
  'category',
  'mobile',
  'whatsappNumber',
  'email',
  'address',
  'locationUrl',
  'websiteUrl',
  'instagram',
  'facebook',
  'youtube',
  'openingHours',
  'productsServices',
  'googleReviewUrl',
] as const;

export type AllowedQrField = (typeof ALLOWED_QR_FIELDS)[number];

export const ALLOWED_QR_FIELD_SET: ReadonlySet<string> = new Set(ALLOWED_QR_FIELDS);

export const MANDATORY_QR_FIELDS = ['businessName', 'category'] as const;

export type QrFieldCategory = 'identity' | 'contact' | 'links' | 'social' | 'details' | 'reviews';

export interface QrFieldMetadata {
  key: AllowedQrField;
  label: string;
  mandatory: boolean;
  category: QrFieldCategory;
}

export const QR_FIELD_METADATA: readonly QrFieldMetadata[] = [
  { key: 'businessName', label: 'Business Name', mandatory: true, category: 'identity' },
  { key: 'logoUrl', label: 'Business Logo', mandatory: false, category: 'identity' },
  { key: 'description', label: 'About / Description', mandatory: false, category: 'identity' },
  { key: 'category', label: 'Business Category', mandatory: true, category: 'identity' },
  { key: 'mobile', label: 'Phone / Mobile Number', mandatory: false, category: 'contact' },
  { key: 'whatsappNumber', label: 'WhatsApp Number', mandatory: false, category: 'contact' },
  { key: 'email', label: 'Email Address', mandatory: false, category: 'contact' },
  { key: 'address', label: 'Business Address', mandatory: false, category: 'contact' },
  { key: 'locationUrl', label: 'Google Maps Location', mandatory: false, category: 'links' },
  { key: 'websiteUrl', label: 'Website URL', mandatory: false, category: 'links' },
  { key: 'instagram', label: 'Instagram', mandatory: false, category: 'social' },
  { key: 'facebook', label: 'Facebook', mandatory: false, category: 'social' },
  { key: 'youtube', label: 'YouTube', mandatory: false, category: 'social' },
  { key: 'openingHours', label: 'Opening Hours', mandatory: false, category: 'details' },
  { key: 'productsServices', label: 'Products & Services', mandatory: false, category: 'details' },
  { key: 'googleReviewUrl', label: 'Google Review Link', mandatory: false, category: 'reviews' },
] as const;

export const SOCIAL_QR_FIELDS = ['instagram', 'facebook', 'youtube'] as const;
export type SocialQrField = (typeof SOCIAL_QR_FIELDS)[number];
