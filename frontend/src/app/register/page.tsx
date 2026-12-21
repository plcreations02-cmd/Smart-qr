/* eslint-disable @next/next/no-img-element */
"use client";

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  AtSign,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Eye,
  EyeOff,
  FileImage,
  Gift,
  HelpCircle,
  Link2,
  Loader2,
  Lock,
  Mail,
  MapPin,
  Phone,
  Upload,
  User,
  X,
} from "lucide-react";
import { PlLogo } from "@/components/brand/pl-logo";
import {
  BUSINESS_CATEGORIES,
  DEFAULT_REGISTRATION_FEE_INR,
  PAYMENT_METHODS,
  RegistrationApiError,
  createRegistration,
  getRegistrationConfig,
  submitRegistrationPayment,
  type BusinessCategory,
  type CreateRegistrationResponse,
  type PaymentMethod,
  type RegistrationConfig,
  type SubmitPaymentResponse,
} from "@/lib/registration-api";

type RegistrationStep = 1 | 2 | 3;

type FieldErrors = Record<string, string>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_PATTERN = /^[a-zA-Z0-9._-]{3,40}$/;
const PASSWORD_UPPER_PATTERN = /[A-Z]/;
const PASSWORD_LOWER_PATTERN = /[a-z]/;
const PASSWORD_NUMBER_PATTERN = /[0-9]/;
const ALLOWED_PROOF_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
]);
const MAX_PROOF_FILE_BYTES = 500 * 1024;

function validatePassword(password: string): string {
  if (!password) {
    return "Please create a password.";
  }
  if (password.length < 8) {
    return "Password must be at least 8 characters long.";
  }
  if (!PASSWORD_UPPER_PATTERN.test(password)) {
    return "Password must include at least one uppercase letter.";
  }
  if (!PASSWORD_LOWER_PATTERN.test(password)) {
    return "Password must include at least one lowercase letter.";
  }
  if (!PASSWORD_NUMBER_PATTERN.test(password)) {
    return "Password must include at least one number.";
  }
  return "";
}

function isValidHttpsUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export default function RegisterPage() {
  const router = useRouter();
  const [step, setStep] = useState<RegistrationStep>(1);
  const [config, setConfig] = useState<RegistrationConfig | null>(null);
  const [isLoadingConfig, setIsLoadingConfig] = useState(true);

  const [ownerName, setOwnerName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [businessName, setBusinessName] = useState("");
  const [category, setCategory] = useState<BusinessCategory>("Retail");
  const [address, setAddress] = useState("");
  const [referralCode, setReferralCode] = useState("");

  const [registration, setRegistration] =
    useState<CreateRegistrationResponse | null>(null);

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("UPI");
  const [payerName, setPayerName] = useState("");
  const [transactionRef, setTransactionRef] = useState("");
  const [proofNote, setProofNote] = useState("");
  const [proofUrlInput, setProofUrlInput] = useState("");
  const [proofFileDataUri, setProofFileDataUri] = useState("");
  const [proofFileName, setProofFileName] = useState("");
  const [proofFileError, setProofFileError] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [paymentResult, setPaymentResult] =
    useState<SubmitPaymentResponse | null>(null);

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [serverError, setServerError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const refParam = new URLSearchParams(window.location.search).get("ref");
      if (refParam && refParam.trim()) {
        setReferralCode(refParam.trim().toUpperCase());
      }
    }

    let cancelled = false;
    setIsLoadingConfig(true);
    getRegistrationConfig()
      .then((data) => {
        if (!cancelled) {
          setConfig(data);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setConfig(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingConfig(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const registrationFeeInr =
    config && typeof config.registrationFeeInr === "number" && config.registrationFeeInr >= 0
      ? config.registrationFeeInr
      : DEFAULT_REGISTRATION_FEE_INR;

  const clearFieldError = (field: string) => {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (serverError) {
      setServerError("");
    }
  };

  const handleStep1Submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    const errors: FieldErrors = {};
    const trimmedOwnerName = ownerName.trim();
    const trimmedUsername = username.trim().toLowerCase();
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedMobile = mobile.trim();
    const trimmedBusinessName = businessName.trim();
    const trimmedAddress = address.trim();
    const trimmedReferralCode = referralCode.trim().toUpperCase();

    if (!trimmedOwnerName) {
      errors.ownerName = "Full name is required.";
    }
    if (!trimmedUsername) {
      errors.username = "Username is required.";
    } else if (!USERNAME_PATTERN.test(trimmedUsername)) {
      errors.username =
        "Username must be 3–40 characters using letters, numbers, dot, underscore, or hyphen.";
    }
    if (!trimmedEmail) {
      errors.email = "Email address is required.";
    } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
      errors.email = "Please enter a valid email address.";
    }

    const passwordError = validatePassword(password);
    if (passwordError) {
      errors.password = passwordError;
    }

    if (!confirmPassword) {
      errors.confirmPassword = "Please confirm your password.";
    } else if (password !== confirmPassword) {
      errors.confirmPassword = "Passwords do not match.";
    }

    if (!trimmedBusinessName) {
      errors.businessName = "Business name is required.";
    }
    if (!category) {
      errors.category = "Please select a business category.";
    }
    if (!trimmedAddress) {
      errors.address = "Business address is required.";
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setServerError("");
      return;
    }

    setFieldErrors({});
    setServerError("");
    setIsSubmitting(true);

    try {
      const created = await createRegistration({
        ownerName: trimmedOwnerName,
        username: trimmedUsername,
        email: trimmedEmail,
        password,
        businessName: trimmedBusinessName,
        category,
        address: trimmedAddress,
        ...(trimmedMobile ? { mobile: trimmedMobile } : {}),
        ...(trimmedReferralCode ? { referralCode: trimmedReferralCode } : {}),
      });

      setRegistration(created);
      setPayerName(trimmedOwnerName);
      router.push("/login?registered=1");
    } catch (error) {
      if (error instanceof RegistrationApiError) {
        if (error.status === 409) {
          setServerError(
            error.message ||
              "An account or application with this email already exists. Check your application status instead.",
          );
        } else {
          setServerError(error.message);
        }
      } else {
        setServerError(
          "Unable to create your registration right now. Please try again.",
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleProofFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    setProofFileError("");
    clearFieldError("proofUrl");

    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    if (!ALLOWED_PROOF_MIME_TYPES.has(file.type)) {
      setProofFileError("Only PNG, JPEG, or WebP images are allowed.");
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      return;
    }

    if (file.size > MAX_PROOF_FILE_BYTES) {
      setProofFileError(
        `File is too large (${Math.round(file.size / 1024)} KB). Maximum size is 500 KB.`,
      );
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setProofFileDataUri(reader.result);
        setProofFileName(file.name);
        setProofUrlInput("");
      } else {
        setProofFileError("Could not read the selected image file.");
      }
    };
    reader.onerror = () => {
      setProofFileError("Could not read the selected image file.");
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveProofFile = () => {
    setProofFileDataUri("");
    setProofFileName("");
    setProofFileError("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleStep2Submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting || !registration) {
      return;
    }

    const errors: FieldErrors = {};
    const trimmedRef = transactionRef.trim();
    const trimmedPayerName = payerName.trim();
    const trimmedProofNote = proofNote.trim();
    const trimmedProofUrl = proofUrlInput.trim();

    if (!trimmedRef) {
      errors.transactionRef = "Transaction reference / UTR is required.";
    } else if (trimmedRef.length < 4) {
      errors.transactionRef =
        "Transaction reference / UTR must be at least 4 characters.";
    }

    if (proofFileError) {
      errors.proofUrl = proofFileError;
    } else if (!proofFileDataUri && trimmedProofUrl && !isValidHttpsUrl(trimmedProofUrl)) {
      errors.proofUrl = "Proof URL must start with https://";
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setServerError("");
      return;
    }

    const finalProofUrl = proofFileDataUri || trimmedProofUrl || undefined;

    setFieldErrors({});
    setServerError("");
    setIsSubmitting(true);

    try {
      const submitted = await submitRegistrationPayment(
        registration.registrationId,
        {
          email: registration.email,
          amountInr: registrationFeeInr,
          transactionRef: trimmedRef,
          paymentMethod,
          ...(trimmedPayerName ? { payerName: trimmedPayerName } : {}),
          ...(finalProofUrl ? { proofUrl: finalProofUrl } : {}),
          ...(trimmedProofNote ? { proofNote: trimmedProofNote } : {}),
        },
      );

      setPaymentResult(submitted);
      setStep(3);
    } catch (error) {
      if (error instanceof RegistrationApiError) {
        setServerError(error.message);
      } else {
        setServerError(
          "Unable to submit payment details right now. Please try again.",
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen w-full flex-col items-center justify-center overflow-x-hidden bg-[#FFFBF7] px-4 py-6 sm:px-6 lg:px-8">
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            "radial-gradient(circle at 20% 20%, rgba(255, 237, 213, 0.55) 0%, rgba(255, 251, 247, 0.92) 52%, #FFFBF7 100%)",
        }}
        aria-hidden="true"
      />

      <svg
        viewBox="0 0 600 420"
        fill="none"
        className="pointer-events-none fixed -top-10 right-0 w-[440px] opacity-75"
        aria-hidden="true"
      >
        <path
          d="M20 -20C95 140 240 235 455 245C520 248 575 235 620 210V-40H20V-20Z"
          fill="url(#reg-top-peach-arc)"
        />
        <defs>
          <linearGradient
            id="reg-top-peach-arc"
            x1="80"
            y1="0"
            x2="540"
            y2="250"
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="#FDBA74" stopOpacity="0.8" />
            <stop offset="0.55" stopColor="#FED7AA" stopOpacity="0.5" />
            <stop offset="1" stopColor="#FFEDD5" stopOpacity="0.15" />
          </linearGradient>
        </defs>
      </svg>

      <div className="relative z-10 w-full max-w-[680px]">
        <div className="mb-4 flex items-center justify-between gap-4">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#4B5563] transition-colors hover:text-[#EA580C]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Login</span>
          </Link>
          <Link
            href="/register/status"
            className="text-[13px] font-semibold text-[#F97316] transition-colors hover:text-[#EA580C]"
          >
            Check Application Status
          </Link>
        </div>

        <div className="w-full rounded-[28px] border border-[#F3EFEA] bg-white p-5 shadow-[0_20px_60px_rgba(17,24,39,0.08)] sm:p-7">
          <div className="flex flex-col items-center text-center">
            <PlLogo variant="login" />
            <h1 className="mt-3 text-[22px] font-bold tracking-tight text-[#111827] sm:text-[24px]">
              {step === 1
                ? "Create Member Account"
                : step === 2
                  ? `Registration Payment (₹${registrationFeeInr})`
                  : "Application Submitted"}
            </h1>
            <p className="mt-1 text-[13.5px] text-[#6B7280]">
              {step === 1
                ? "Register your business to join the Smart QR Platform"
                : step === 2
                  ? "Complete the one-time registration fee and submit your payment proof"
                  : "Your application is now pending admin verification"}
            </p>
          </div>

          <div className="mt-5 flex items-center justify-center gap-2 sm:gap-3">
            {[
              { id: 1 as const, label: "Account & Business" },
              { id: 2 as const, label: "Payment" },
              { id: 3 as const, label: "Confirmation" },
            ].map((item, idx) => {
              const isCompleted = step > item.id;
              const isActive = step === item.id;
              return (
                <div key={item.id} className="flex items-center gap-2 sm:gap-3">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={
                        isCompleted
                          ? "flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#22C55E] text-white"
                          : isActive
                            ? "flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#F97316] text-[12px] font-bold text-white"
                            : "flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#F3F4F6] text-[12px] font-semibold text-[#6B7280]"
                      }
                    >
                      {isCompleted ? (
                        <Check className="h-3.5 w-3.5 stroke-[3]" />
                      ) : (
                        item.id
                      )}
                    </span>
                    <span
                      className={
                        isActive
                          ? "text-[12px] font-semibold text-[#111827] sm:text-[12.5px]"
                          : "hidden text-[12px] font-medium text-[#6B7280] sm:inline"
                      }
                    >
                      {item.label}
                    </span>
                  </div>
                  {idx < 2 ? (
                    <div
                      className={
                        step > item.id
                          ? "h-[2px] w-6 rounded-full bg-[#22C55E] sm:w-10"
                          : "h-[2px] w-6 rounded-full bg-[#E5E7EB] sm:w-10"
                      }
                    />
                  ) : null}
                </div>
              );
            })}
          </div>

          {config?.maintenanceMode ? (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[12.5px] font-medium text-amber-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>
                The platform is currently in maintenance mode. Registrations may
                experience delays.
              </span>
            </div>
          ) : null}

          {serverError ? (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[12.5px] font-medium leading-[1.45] text-red-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
              <div className="space-y-1">
                <p>{serverError}</p>
                {step === 1 && serverError.toLowerCase().includes("already") ? (
                  <Link
                    href="/register/status"
                    className="inline-block font-semibold underline hover:text-red-900"
                  >
                    Go to Check Application Status →
                  </Link>
                ) : null}
              </div>
            </div>
          ) : null}

          {step === 1 ? (
            <form
              onSubmit={handleStep1Submit}
              noValidate
              className="mt-5 space-y-3.5"
            >
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="reg-owner-name"
                    className="mb-1 block text-[12.5px] font-semibold text-[#111827]"
                  >
                    Full Name <span className="text-[#EA580C]">*</span>
                  </label>
                  <div className="flex h-10 items-center gap-2 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3 transition-colors focus-within:border-[#F97316] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#F97316]/15">
                    <User className="h-4 w-4 shrink-0 text-[#6B7280]" />
                    <input
                      id="reg-owner-name"
                      type="text"
                      value={ownerName}
                      onChange={(e) => {
                        setOwnerName(e.target.value);
                        clearFieldError("ownerName");
                      }}
                      placeholder="Your full name"
                      className="w-full bg-transparent text-[13.5px] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none"
                    />
                  </div>
                  {fieldErrors.ownerName ? (
                    <p className="mt-1 text-[11.5px] font-medium text-red-600">
                      {fieldErrors.ownerName}
                    </p>
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="reg-username"
                    className="mb-1 block text-[12.5px] font-semibold text-[#111827]"
                  >
                    Username <span className="text-[#EA580C]">*</span>
                  </label>
                  <div className="flex h-10 items-center gap-2 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3 transition-colors focus-within:border-[#F97316] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#F97316]/15">
                    <AtSign className="h-4 w-4 shrink-0 text-[#6B7280]" />
                    <input
                      id="reg-username"
                      type="text"
                      value={username}
                      onChange={(e) => {
                        setUsername(e.target.value);
                        clearFieldError("username");
                      }}
                      placeholder="e.g. anbu.cafe"
                      autoComplete="username"
                      className="w-full bg-transparent text-[13.5px] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none"
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-[#6B7280]">
                    3–40 chars: letters, numbers, . _ -
                  </p>
                  {fieldErrors.username ? (
                    <p className="mt-0.5 text-[11.5px] font-medium text-red-600">
                      {fieldErrors.username}
                    </p>
                  ) : null}
                </div>
              </div>

              <div>
                <label
                  htmlFor="reg-email"
                  className="mb-1 block text-[12.5px] font-semibold text-[#111827]"
                >
                  Email Address <span className="text-[#EA580C]">*</span>
                </label>
                <div className="flex h-10 items-center gap-2 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3 transition-colors focus-within:border-[#F97316] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#F97316]/15">
                  <Mail className="h-4 w-4 shrink-0 text-[#6B7280]" />
                  <input
                    id="reg-email"
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      clearFieldError("email");
                    }}
                    placeholder="you@business.com"
                    autoComplete="email"
                    className="w-full bg-transparent text-[13.5px] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none"
                  />
                </div>
                {fieldErrors.email ? (
                  <p className="mt-1 text-[11.5px] font-medium text-red-600">
                    {fieldErrors.email}
                  </p>
                ) : null}
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="reg-password"
                    className="mb-1 block text-[12.5px] font-semibold text-[#111827]"
                  >
                    Password <span className="text-[#EA580C]">*</span>
                  </label>
                  <div className="flex h-10 items-center gap-2 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3 transition-colors focus-within:border-[#F97316] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#F97316]/15">
                    <Lock className="h-4 w-4 shrink-0 text-[#6B7280]" />
                    <input
                      id="reg-password"
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        clearFieldError("password");
                      }}
                      placeholder="Create a password"
                      autoComplete="new-password"
                      className="w-full bg-transparent text-[13.5px] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="text-[#6B7280] transition-colors hover:text-[#111827]"
                    >
                      {showPassword ? (
                        <Eye className="h-4 w-4" />
                      ) : (
                        <EyeOff className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  <p className="mt-1 text-[11px] text-[#6B7280]">
                    8+ chars with uppercase, lowercase &amp; number
                  </p>
                  {fieldErrors.password ? (
                    <p className="mt-0.5 text-[11.5px] font-medium text-red-600">
                      {fieldErrors.password}
                    </p>
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="reg-confirm-password"
                    className="mb-1 block text-[12.5px] font-semibold text-[#111827]"
                  >
                    Confirm Password <span className="text-[#EA580C]">*</span>
                  </label>
                  <div className="flex h-10 items-center gap-2 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3 transition-colors focus-within:border-[#F97316] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#F97316]/15">
                    <Lock className="h-4 w-4 shrink-0 text-[#6B7280]" />
                    <input
                      id="reg-confirm-password"
                      type={showConfirmPassword ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        clearFieldError("confirmPassword");
                      }}
                      placeholder="Re-enter password"
                      autoComplete="new-password"
                      className="w-full bg-transparent text-[13.5px] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={
                        showConfirmPassword ? "Hide confirm password" : "Show confirm password"
                      }
                      className="text-[#6B7280] transition-colors hover:text-[#111827]"
                    >
                      {showConfirmPassword ? (
                        <Eye className="h-4 w-4" />
                      ) : (
                        <EyeOff className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  {fieldErrors.confirmPassword ? (
                    <p className="mt-1 text-[11.5px] font-medium text-red-600">
                      {fieldErrors.confirmPassword}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="reg-business-name"
                    className="mb-1 block text-[12.5px] font-semibold text-[#111827]"
                  >
                    Business Name <span className="text-[#EA580C]">*</span>
                  </label>
                  <div className="flex h-10 items-center gap-2 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3 transition-colors focus-within:border-[#F97316] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#F97316]/15">
                    <Building2 className="h-4 w-4 shrink-0 text-[#6B7280]" />
                    <input
                      id="reg-business-name"
                      type="text"
                      value={businessName}
                      onChange={(e) => {
                        setBusinessName(e.target.value);
                        clearFieldError("businessName");
                      }}
                      placeholder="Your business name"
                      className="w-full bg-transparent text-[13.5px] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none"
                    />
                  </div>
                  {fieldErrors.businessName ? (
                    <p className="mt-1 text-[11.5px] font-medium text-red-600">
                      {fieldErrors.businessName}
                    </p>
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="reg-category"
                    className="mb-1 block text-[12.5px] font-semibold text-[#111827]"
                  >
                    Business Category <span className="text-[#EA580C]">*</span>
                  </label>
                  <select
                    id="reg-category"
                    value={category}
                    onChange={(e) => {
                      setCategory(e.target.value as BusinessCategory);
                      clearFieldError("category");
                    }}
                    className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3 text-[13.5px] text-[#111827] transition-colors focus:border-[#F97316] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F97316]/15"
                  >
                    {BUSINESS_CATEGORIES.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.category ? (
                    <p className="mt-1 text-[11.5px] font-medium text-red-600">
                      {fieldErrors.category}
                    </p>
                  ) : null}
                </div>
              </div>

              <div>
                <label
                  htmlFor="reg-address"
                  className="mb-1 block text-[12.5px] font-semibold text-[#111827]"
                >
                  Business Address <span className="text-[#EA580C]">*</span>
                </label>
                <div className="flex items-start gap-2 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 transition-colors focus-within:border-[#F97316] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#F97316]/15">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#6B7280]" />
                  <textarea
                    id="reg-address"
                    rows={2}
                    value={address}
                    onChange={(e) => {
                      setAddress(e.target.value);
                      clearFieldError("address");
                    }}
                    placeholder="Street, area, city, state, PIN code"
                    className="w-full resize-none bg-transparent text-[13.5px] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none"
                  />
                </div>
                {fieldErrors.address ? (
                  <p className="mt-1 text-[11.5px] font-medium text-red-600">
                    {fieldErrors.address}
                  </p>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="reg-mobile"
                  className="mb-1 block text-[12.5px] font-semibold text-[#111827]"
                >
                  Mobile Number{" "}
                  <span className="font-normal text-[#6B7280]">
                    (Optional — no OTP required)
                  </span>
                </label>
                <div className="flex h-10 items-center gap-2 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3 transition-colors focus-within:border-[#F97316] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#F97316]/15">
                  <Phone className="h-4 w-4 shrink-0 text-[#6B7280]" />
                  <input
                    id="reg-mobile"
                    type="tel"
                    value={mobile}
                    onChange={(e) => {
                      setMobile(e.target.value);
                      clearFieldError("mobile");
                    }}
                    placeholder="+91 98765 43210"
                    className="w-full bg-transparent text-[13.5px] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="reg-referral-code"
                  className="mb-1 block text-[12.5px] font-semibold text-[#111827]"
                >
                  Referral Code{" "}
                  <span className="font-normal text-[#6B7280]">(Optional)</span>
                </label>
                <div className="flex h-10 items-center gap-2 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3 transition-colors focus-within:border-[#F97316] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#F97316]/15">
                  <Gift className="h-4 w-4 shrink-0 text-[#F97316]" />
                  <input
                    id="reg-referral-code"
                    type="text"
                    value={referralCode}
                    onChange={(e) => {
                      setReferralCode(e.target.value.toUpperCase());
                      clearFieldError("referralCode");
                    }}
                    placeholder="Enter referral code (if invited)"
                    autoComplete="off"
                    className="w-full bg-transparent font-mono text-[13.5px] uppercase text-[#111827] placeholder:font-sans placeholder:normal-case placeholder:text-[#9CA3AF] focus:outline-none"
                  />
                </div>
                {referralCode.trim() ? (
                  <p className="mt-1 text-[11px] font-medium text-[#EA580C]">
                    Referral code applied: {referralCode.trim().toUpperCase()}
                  </p>
                ) : null}
              </div>

              <div className="flex items-center justify-between rounded-xl border border-[#FFE4C8] bg-[#FFF7ED] px-3.5 py-2.5 text-[12.5px]">
                <span className="font-medium text-[#9A3412]">
                  One-time Member Registration Fee
                </span>
                <span className="text-[15px] font-extrabold text-[#EA580C]">
                  {isLoadingConfig ? `₹${registrationFeeInr}` : `₹${registrationFeeInr}`}
                </span>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#F97316] text-[14.5px] font-bold text-white shadow-[0_8px_20px_rgba(249,115,22,0.28)] transition-all hover:bg-[#EA580C] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-75"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Creating account...</span>
                  </>
                ) : (
                  <span>Create Account &amp; Sign In</span>
                )}
              </button>
            </form>
          ) : null}

          {step === 2 && registration ? (
            <form
              onSubmit={handleStep2Submit}
              noValidate
              className="mt-5 space-y-4"
            >
              <div className="rounded-2xl border border-[#FFE4C8] bg-[#FFF7ED] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[12px] font-semibold uppercase tracking-wide text-[#9A3412]">
                      Registration Fee Due
                    </p>
                    <p className="mt-0.5 text-[24px] font-extrabold text-[#EA580C]">
                      ₹{registrationFeeInr}
                    </p>
                  </div>
                  <div className="text-left sm:text-right">
                    <p className="text-[11.5px] font-medium text-[#9A3412]">
                      Application ID
                    </p>
                    <p className="font-mono text-[12px] font-bold text-[#111827]">
                      {registration.registrationId}
                    </p>
                  </div>
                </div>

                <div className="mt-3 border-t border-[#FED7AA] pt-3 text-[12.5px] leading-[1.5] text-[#7C2D12]">
                  <p className="font-semibold text-[#9A3412]">
                    Manual / UPI Payment Instructions
                  </p>
                  <p className="mt-1">
                    Transfer <strong>₹{registrationFeeInr}</strong> via UPI,
                    NEFT, IMPS, or Bank Transfer. Enter your Transaction
                    Reference / UTR below and attach your payment screenshot (or
                    an https:// proof link).
                  </p>
                  {config?.supportEmail || config?.supportPhone ? (
                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-[#9A3412]">
                      <span className="inline-flex items-center gap-1 font-medium">
                        <HelpCircle className="h-3.5 w-3.5" />
                        Need help?
                      </span>
                      {config.supportEmail ? (
                        <span className="font-semibold">
                          {config.supportEmail}
                        </span>
                      ) : null}
                      {config.supportPhone ? (
                        <span className="font-semibold">
                          {config.supportPhone}
                        </span>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="pay-method"
                    className="mb-1 block text-[12.5px] font-semibold text-[#111827]"
                  >
                    Payment Method <span className="text-[#EA580C]">*</span>
                  </label>
                  <div className="relative flex h-10 items-center gap-2 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3 transition-colors focus-within:border-[#F97316] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#F97316]/15">
                    <CreditCard className="h-4 w-4 shrink-0 text-[#6B7280]" />
                    <select
                      id="pay-method"
                      value={paymentMethod}
                      onChange={(e) => {
                        setPaymentMethod(e.target.value as PaymentMethod);
                        clearFieldError("paymentMethod");
                      }}
                      className="w-full bg-transparent text-[13.5px] text-[#111827] focus:outline-none"
                    >
                      {PAYMENT_METHODS.map((method) => (
                        <option key={method.value} value={method.value}>
                          {method.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="pay-payer-name"
                    className="mb-1 block text-[12.5px] font-semibold text-[#111827]"
                  >
                    Payer Name{" "}
                    <span className="font-normal text-[#6B7280]">(Optional)</span>
                  </label>
                  <div className="flex h-10 items-center gap-2 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3 transition-colors focus-within:border-[#F97316] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#F97316]/15">
                    <User className="h-4 w-4 shrink-0 text-[#6B7280]" />
                    <input
                      id="pay-payer-name"
                      type="text"
                      value={payerName}
                      onChange={(e) => setPayerName(e.target.value)}
                      placeholder="Account holder name"
                      className="w-full bg-transparent text-[13.5px] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label
                  htmlFor="pay-utr"
                  className="mb-1 block text-[12.5px] font-semibold text-[#111827]"
                >
                  Transaction Reference / UTR{" "}
                  <span className="text-[#EA580C]">*</span>
                </label>
                <input
                  id="pay-utr"
                  type="text"
                  value={transactionRef}
                  onChange={(e) => {
                    setTransactionRef(e.target.value);
                    clearFieldError("transactionRef");
                  }}
                  placeholder="Enter UTR or transaction ID (min 4 characters)"
                  className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3.5 text-[13.5px] text-[#111827] placeholder:text-[#9CA3AF] transition-colors focus:border-[#F97316] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F97316]/15"
                />
                {fieldErrors.transactionRef ? (
                  <p className="mt-1 text-[11.5px] font-medium text-red-600">
                    {fieldErrors.transactionRef}
                  </p>
                ) : null}
              </div>

              <div>
                <label className="mb-1 block text-[12.5px] font-semibold text-[#111827]">
                  Payment Proof Screenshot{" "}
                  <span className="font-normal text-[#6B7280]">
                    (PNG/JPEG/WebP, max 500 KB)
                  </span>
                </label>

                {proofFileDataUri ? (
                  <div className="flex items-center gap-3 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-2.5">
                    <img
                      src={proofFileDataUri}
                      alt="Payment proof preview"
                      className="h-16 w-16 shrink-0 rounded-lg border border-[#E5E7EB] object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1.5 truncate text-[13px] font-semibold text-[#111827]">
                        <FileImage className="h-4 w-4 shrink-0 text-[#F97316]" />
                        <span className="truncate">{proofFileName}</span>
                      </p>
                      <p className="mt-0.5 text-[11.5px] text-[#6B7280]">
                        Ready to upload with your payment submission
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleRemoveProofFile}
                      aria-label="Remove payment proof image"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#6B7280] transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <label
                      htmlFor="pay-proof-file"
                      className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#D1D5DB] bg-[#F9FAFB] px-4 py-3 text-[13px] font-medium text-[#4B5563] transition-colors hover:border-[#F97316] hover:bg-[#FFF7ED] hover:text-[#EA580C]"
                    >
                      <Upload className="h-4 w-4" />
                      <span>Click to upload payment screenshot</span>
                      <input
                        ref={fileInputRef}
                        id="pay-proof-file"
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleProofFileChange}
                        className="sr-only"
                      />
                    </label>

                    <div className="flex items-center gap-2 text-[11.5px] text-[#9CA3AF]">
                      <span className="h-px flex-1 bg-[#E5E7EB]" />
                      <span>or paste an https:// proof URL</span>
                      <span className="h-px flex-1 bg-[#E5E7EB]" />
                    </div>

                    <div className="flex h-10 items-center gap-2 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3 transition-colors focus-within:border-[#F97316] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#F97316]/15">
                      <Link2 className="h-4 w-4 shrink-0 text-[#6B7280]" />
                      <input
                        id="pay-proof-url"
                        type="url"
                        value={proofUrlInput}
                        onChange={(e) => {
                          setProofUrlInput(e.target.value);
                          clearFieldError("proofUrl");
                        }}
                        placeholder="https://example.com/payment-receipt"
                        className="w-full bg-transparent text-[13.5px] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                {proofFileError || fieldErrors.proofUrl ? (
                  <p className="mt-1 text-[11.5px] font-medium text-red-600">
                    {proofFileError || fieldErrors.proofUrl}
                  </p>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="pay-note"
                  className="mb-1 block text-[12.5px] font-semibold text-[#111827]"
                >
                  Proof Note{" "}
                  <span className="font-normal text-[#6B7280]">(Optional)</span>
                </label>
                <input
                  id="pay-note"
                  type="text"
                  value={proofNote}
                  onChange={(e) => setProofNote(e.target.value)}
                  placeholder="Any helpful note for admin verification"
                  className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3.5 text-[13.5px] text-[#111827] placeholder:text-[#9CA3AF] transition-colors focus:border-[#F97316] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F97316]/15"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#F97316] text-[14.5px] font-bold text-white shadow-[0_8px_20px_rgba(249,115,22,0.28)] transition-all hover:bg-[#EA580C] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-75"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Submitting payment proof...</span>
                  </>
                ) : (
                  <span>Submit Payment for Verification</span>
                )}
              </button>
            </form>
          ) : null}

          {step === 3 && registration && paymentResult ? (
            <div className="mt-5 space-y-4">
              <div className="flex flex-col items-center rounded-2xl border border-[#BBF7D0] bg-[#F0FDF4] p-5 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#22C55E] text-white shadow-sm">
                  <CheckCircle2 className="h-7 w-7" />
                </span>
                <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-[12px] font-semibold text-amber-800">
                  <Clock className="h-3.5 w-3.5" />
                  <span>Payment Verification Pending</span>
                </div>
                <p className="mt-2.5 text-[13.5px] leading-[1.5] text-[#166534]">
                  Thank you, <strong>{registration.businessName}</strong>. Your
                  registration payment has been received and queued for admin
                  review.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-2.5 rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB] p-4 text-[13px] sm:grid-cols-2">
                <div>
                  <p className="text-[11.5px] font-medium text-[#6B7280]">
                    Registration ID
                  </p>
                  <p className="mt-0.5 break-all font-mono font-bold text-[#111827]">
                    {paymentResult.registrationId}
                  </p>
                </div>
                <div>
                  <p className="text-[11.5px] font-medium text-[#6B7280]">
                    Submitted Amount
                  </p>
                  <p className="mt-0.5 font-bold text-[#111827]">
                    ₹{paymentResult.amountInr}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2 rounded-xl border border-[#E5E7EB] bg-[#FFFBF7] px-3.5 py-2.5 text-[12.5px] leading-[1.45] text-[#4B5563]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#F97316]" />
                <span>
                  Track your approval status directly in this portal using your
                  registered email and password. Email notifications are not yet
                  configured in this local environment.
                </span>
              </div>

              <div className="flex flex-col gap-2.5 sm:flex-row">
                <Link
                  href="/register/status"
                  className="flex h-11 flex-1 items-center justify-center rounded-xl bg-[#F97316] px-4 text-[14px] font-bold text-white shadow-[0_8px_20px_rgba(249,115,22,0.28)] transition-all hover:bg-[#EA580C]"
                >
                  Check Application Status
                </Link>
                <Link
                  href="/"
                  className="flex h-11 flex-1 items-center justify-center rounded-xl border border-[#E5E7EB] bg-white px-4 text-[14px] font-semibold text-[#374151] transition-colors hover:bg-[#F9FAFB]"
                >
                  Back to Login
                </Link>
              </div>
            </div>
          ) : null}

          <div className="mt-5 border-t border-[#F3F4F6] pt-3 text-center text-[12px] text-[#6B7280]">
            <span className="font-bold text-[#374151]">
              {config?.platformName || "PL CREATIONS"}
            </span>{" "}
            Smart QR Platform
          </div>
        </div>
      </div>
    </div>
  );
}
