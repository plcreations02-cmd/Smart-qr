import { Prisma } from '@prisma/client';

export const PAYMENT_AMOUNT_INR = 100;

export const SAFE_PAYMENT_SELECT = {
  id: true,
  memberProfileId: true,
  amountInr: true,
  transactionRef: true,
  paymentMethod: true,
  payerName: true,
  proofUrl: true,
  proofNote: true,
  paymentDate: true,
  status: true,
  decisionNote: true,
  reviewedById: true,
  submittedAt: true,
  reviewedAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.PaymentSubmissionSelect;

export const SAFE_MEMBER_PROFILE_SELECT = {
  id: true,
  userId: true,
  businessName: true,
  ownerName: true,
  mobile: true,
  category: true,
  logoUrl: true,
  logoMeta: true,
  bannerUrl: true,
  bannerMeta: true,
  description: true,
  websiteUrl: true,
  googleReviewUrl: true,
  feedbackUrl: true,
  whatsappNumber: true,
  contactPhone: true,
  locationUrl: true,
  socialLinks: true,
  openingHours: true,
  productsServices: true,
  qrTheme: true,
  qrSelectedFields: true,
  qrConfigConfirmed: true,
  qrConfigConfirmedAt: true,
  feedbackEnabled: true,
  address: true,
  createdBySalesId: true,
  registrationApprovalStatus: true,
  registrationDecisionNote: true,
  registrationReviewedAt: true,
  applicationStatus: true,
  decisionNote: true,
  reviewedById: true,
  reviewedAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.MemberProfileSelect;

export const SAFE_QR_CODE_SELECT = {
  id: true,
  memberProfileId: true,
  uniqueCode: true,
  publicUrl: true,
  isActive: true,
  scanCount: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.QrCodeSelect;

export const PUBLIC_BUSINESS_PROFILE_SELECT = {
  businessName: true,
  category: true,
  logoUrl: true,
  bannerUrl: true,
  description: true,
  websiteUrl: true,
  googleReviewUrl: true,
  feedbackUrl: true,
  whatsappNumber: true,
  contactPhone: true,
  locationUrl: true,
  socialLinks: true,
  openingHours: true,
  productsServices: true,
  qrTheme: true,
  feedbackEnabled: true,
  address: true,
  updatedAt: true,
} satisfies Prisma.MemberProfileSelect;

export const SAFE_USER_SELECT = {
  id: true,
  email: true,
  username: true,
  fullName: true,
  phone: true,
  role: true,
  isActive: true,
  accountStatus: true,
  createdAt: true,
  updatedAt: true,
  memberProfile: {
    select: SAFE_MEMBER_PROFILE_SELECT,
  },
} satisfies Prisma.UserSelect;

export type SafePayment = Prisma.PaymentSubmissionGetPayload<{
  select: typeof SAFE_PAYMENT_SELECT;
}>;

export type SafeMemberProfile = Prisma.MemberProfileGetPayload<{
  select: typeof SAFE_MEMBER_PROFILE_SELECT;
}>;

export type SafeQrCode = Prisma.QrCodeGetPayload<{
  select: typeof SAFE_QR_CODE_SELECT;
}>;

export type PublicBusinessProfile = Prisma.MemberProfileGetPayload<{
  select: typeof PUBLIC_BUSINESS_PROFILE_SELECT;
}>;

export type SafeUser = Prisma.UserGetPayload<{
  select: typeof SAFE_USER_SELECT;
}>;
