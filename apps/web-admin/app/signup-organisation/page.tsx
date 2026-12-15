"use client"

import * as React from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import { Icons } from "@/components/ui/icons"
import {
  Eye, EyeOff, Upload, X, ArrowRight, ArrowLeft, ChevronDown
} from "lucide-react"
import { registerOrganizationRequest, validateOrganizationRequest, validateAdminRequest } from "@/lib/api/auth"
import { toast } from "sonner"
import { useRouter } from "next/navigation"
import { Country, State } from "country-state-city"
import { getNigerianStates, getNigerianLGAs } from "@/lib/nigerian-states-lgas"
import { SearchableSelect } from "@/components/ui/input"
import { validateAndSanitizeImageFile } from "@/lib/image-security"

async function compressImage(file: File, targetKB = 50): Promise<string> {
  return validateAndSanitizeImageFile(file, {
    maxBytes: 5 * 1024 * 1024,
    maxDimension: 400,
    targetKB,
  });
}

const schema = z.object({
  organizationLogo: z.string().min(1, "Organization logo is required"),
  organizationName: z.string().min(2, "Organization name is required"),
  organizationType: z.string().min(1, "Organization type is required"),
  customOrganizationType: z.string().optional(),
  cacNumber: z.string().optional(),
  cacCertificateUrl: z.string().optional(),
  cacCertificateName: z.string().optional(),
  holesCount: z.string().optional(),
  yearEstablished: z.string().optional(),
  clubOfficialName: z.string().optional(),
  clubOfficialPhone: z.string().optional(),
  organizationCountry: z.string().min(1, "Country is required"),
  organizationState: z.string().min(1, "State is required"),
  organizationCity: z.string().min(1, "City/LGA is required"),
  organizationAddress: z.string().min(5, "Full address is required"),
  adminFirstName: z.string().min(2, "First name is required"),
  adminMiddleName: z.string().optional(),
  adminLastName: z.string().min(2, "Last name is required"),
  adminGender: z.string().min(1, "Gender is required"),
  adminPhone: z.string().min(10, "Please enter a valid phone number"),
  adminEmail: z.string().email("Please enter a valid email address"),
  adminPassword: z.string().min(8, "Password must be at least 8 chars"),
  confirmPassword: z.string(),
}).refine((data) => {
  if (data.organizationType === "Other" && (!data.customOrganizationType || data.customOrganizationType.trim() === "")) {
    return false;
  }
  return true;
}, {
  message: "Custom organization type is required",
  path: ["customOrganizationType"]
}).refine((data) => data.adminPassword === data.confirmPassword, {
  message: "Passwords do not match",
  path: ["confirmPassword"],
})

type FormValues = z.infer<typeof schema>

export default function SignupOrganisationPage() {
  const [isLoading, setIsLoading] = React.useState(false)
  const [showPassword, setShowPassword] = React.useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = React.useState(false)
  const [step, setStep] = React.useState(1)
  const [isSuccess, setIsSuccess] = React.useState(false)
  const fileInputRef = React.useRef<HTMLInputElement>(null)
  const router = useRouter()

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      organizationLogo: "",
      organizationName: "",
      organizationType: "",
      customOrganizationType: "",
      cacNumber: "",
      cacCertificateUrl: "",
      cacCertificateName: "",
      holesCount: "18",
      yearEstablished: "",
      clubOfficialName: "",
      clubOfficialPhone: "",
      organizationCountry: "NG",
      organizationState: "",
      organizationCity: "",
      organizationAddress: "",
      adminFirstName: "",
      adminMiddleName: "",
      adminLastName: "",
      adminGender: "",
      adminPhone: "",
      adminEmail: "",
      adminPassword: "",
      confirmPassword: "",
    },
    mode: "onChange",
  })

  const { watch, setValue, formState: { errors } } = form;
  const logo = watch("organizationLogo");
  const orgType = watch("organizationType");
  const cacNumberVal = watch("cacNumber");
  const cacCertUrlVal = watch("cacCertificateUrl");
  const cacCertNameVal = watch("cacCertificateName");
  const cacFileInputRef = React.useRef<HTMLInputElement>(null);

  const handleCacFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const isImage = file.type.startsWith("image/");
    if (!isImage && file.size > 2 * 1024 * 1024) {
      toast.error("CAC PDF must be under 2MB. For automatic compression, upload a clear JPG or PNG photo.");
      return;
    }
    if (isImage && file.size > 10 * 1024 * 1024) {
      toast.error("Image must be under 10MB.");
      return;
    }
    const rawDataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error("Read error"));
      reader.readAsDataURL(file);
    }).catch(() => "");
    if (!rawDataUrl) {
      toast.error("Failed to read CAC certificate file.");
      return;
    }
    if (!isImage) {
      setValue("cacCertificateUrl", rawDataUrl, { shouldValidate: true });
      setValue("cacCertificateName", file.name);
      return;
    }
    const compressed = await new Promise<string>((resolve) => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1600;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const scale = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * scale);
          height = Math.round(height * scale);
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx2d = canvas.getContext("2d");
        if (!ctx2d) {
          resolve(rawDataUrl);
          return;
        }
        ctx2d.drawImage(img, 0, 0, width, height);
        const webp = canvas.toDataURL("image/webp", 0.82);
        resolve(webp.startsWith("data:image/") ? webp : canvas.toDataURL("image/jpeg", 0.84));
      };
      img.onerror = () => resolve(rawDataUrl);
      img.src = rawDataUrl;
    });
    setValue("cacCertificateUrl", compressed, { shouldValidate: true });
    setValue("cacCertificateName", file.name);
  };
  const orgCountry = watch("organizationCountry");
  const orgState = watch("organizationState");

  const countryOptions = React.useMemo(() => Country.getAllCountries().map(c => ({ value: c.isoCode, label: c.name })), []);
  const stateOptions = React.useMemo(() => {
    if (!orgCountry) return [];
    if (orgCountry === "NG") return getNigerianStates();
    return State.getStatesOfCountry(orgCountry).map(s => ({ value: s.isoCode, label: s.name }));
  }, [orgCountry]);

  const lgaOptions = React.useMemo(() => {
    if (!orgCountry || !orgState) return [];
    if (orgCountry === "NG") return getNigerianLGAs(orgState);
    return [];
  }, [orgCountry, orgState]);

  const countryCode = React.useMemo(() => {
    const c = Country.getCountryByCode(orgCountry || "NG");
    return (c?.phonecode || "234").replace(/^\+/, "");
  }, [orgCountry]);

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImage(file, 50);
      setValue("organizationLogo", compressed, { shouldValidate: true });
    } catch (err: unknown) {
      toast.error("Failed to process image");
    }
  };

  const isGolfClub = orgType === "Golf Club";
  const stepOrder = React.useMemo(
    () =>
      isGolfClub
        ? (["org-info", "cac-verification", "logo", "location", "admin", "password"] as const)
        : (["org-info", "logo", "location", "admin", "password"] as const),
    [isGolfClub]
  );
  const totalSteps = stepOrder.length;
  const currentStepKey = stepOrder[step - 1] || "org-info";

  const handleNext = async () => {
    let fieldsToValidate: any[] = []
    if (currentStepKey === "org-info") {
      fieldsToValidate = ["organizationName", "organizationType"];
      if (orgType === "Other") fieldsToValidate.push("customOrganizationType");
    }
    if (currentStepKey === "cac-verification") {
      if (!cacNumberVal?.trim() || !cacCertUrlVal) {
        toast.error("Please enter your CAC Registration Number and upload your CAC Certificate.");
        return;
      }
    }
    if (currentStepKey === "logo") {
      fieldsToValidate = ["organizationLogo"];
    }
    if (currentStepKey === "location") {
      fieldsToValidate = ["organizationCountry", "organizationState", "organizationCity", "organizationAddress"];
    }
    if (currentStepKey === "admin") {
      fieldsToValidate = [
        "adminFirstName", "adminMiddleName", "adminLastName", "adminGender", "adminPhone", "adminEmail"
      ];
    }

    const isValid = fieldsToValidate.length > 0 ? await form.trigger(fieldsToValidate) : true;
    if (isValid) {
      setIsLoading(true);
      try {
        if (currentStepKey === "org-info") {
          const res = await validateOrganizationRequest(form.getValues("organizationName"));
          if (!res.available) {
            form.setError("organizationName", { type: "manual", message: res.message });
            setIsLoading(false);
            return;
          }
        }
        if (currentStepKey === "admin") {
          const phoneWithCode = `+${countryCode}${form.getValues("adminPhone").replace(/\D/g, "")}`;
          const res = await validateAdminRequest(
            form.getValues("adminEmail"),
            phoneWithCode,
            form.getValues("adminFirstName"),
            form.getValues("adminMiddleName"),
            form.getValues("adminLastName")
          );
          if (!res.available) {
            form.setError(res.field as any || "adminEmail", { type: "manual", message: res.message });
            setIsLoading(false);
            return;
          }
        }
        setStep(s => Math.min(totalSteps, s + 1));
      } catch (err: any) {
        toast.error(err.message || "Failed to validate. Please try again.");
      } finally {
        setIsLoading(false);
      }
    }
  }

  const handleBack = () => setStep(s => Math.max(1, s - 1))

  async function onSubmit(data: FormValues) {
    if (currentStepKey !== "password") return;
    setIsLoading(true)
    try {
      await registerOrganizationRequest({
        organizationLogo: data.organizationLogo,
        organizationName: data.organizationName,
        organizationType: data.organizationType,
        customOrganizationType: data.organizationType === "Other" ? data.customOrganizationType : undefined,
        adminFirstName: data.adminFirstName,
        adminMiddleName: data.adminMiddleName || "",
        adminLastName: data.adminLastName,
        adminGender: data.adminGender,
        adminPhone: data.adminPhone ? `+${countryCode}${data.adminPhone.replace(/\D/g, "")}` : "",
        adminEmail: data.adminEmail,
        adminPassword: data.adminPassword,
        country: data.organizationCountry,
        state: data.organizationState,
        city: data.organizationCity,
        address: data.organizationAddress,
        ...(data.organizationType === "Golf Club"
          ? {
              cacNumber: data.cacNumber?.trim() || undefined,
              cacCertificateUrl: data.cacCertificateUrl || undefined,
              cacCertificateName: data.cacCertificateName || undefined,
              holesCount: data.holesCount ? Number(data.holesCount) : undefined,
              yearEstablished: data.yearEstablished ? Number(data.yearEstablished) : undefined,
              clubOfficialName: data.clubOfficialName?.trim() || undefined,
              clubOfficialPhone: data.clubOfficialPhone?.trim() || undefined,
            }
          : {}),
      })
      setIsSuccess(true)
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Something went wrong. Please try again.")
      setIsLoading(false)
    }
  }

  const isStep1Valid =
    !!watch("organizationName") &&
    !!watch("organizationType") &&
    (watch("organizationType") !== "Other" || !!watch("customOrganizationType"));
  const isCacStepValid = Boolean(cacNumberVal?.trim()) && Boolean(cacCertUrlVal);
  const isStep2Valid = !!watch("organizationLogo");
  const isStep3Valid = !!watch("organizationCountry") && !!watch("organizationState") && !!watch("organizationCity") && !!watch("organizationAddress") && !errors.organizationCity && !errors.organizationState && !errors.organizationCountry && !errors.organizationAddress;
  const isStep4Valid = !!watch("adminFirstName") && !!watch("adminMiddleName") && !!watch("adminLastName") && !!watch("adminGender") && !!watch("adminPhone") && !errors.adminPhone && !!watch("adminEmail") && !errors.adminEmail && !errors.adminGender;
  const isStep5Valid = !!watch("adminPassword") && watch("adminPassword").length >= 8 && watch("adminPassword") === watch("confirmPassword");

  const inputClasses = "w-full h-12 bg-[#F5F7F6] border border-[#E8ECEA] rounded-xl px-3.5 text-[15px] font-normal leading-normal text-[#334155] placeholder:text-[#94A3B8] transition-all focus:outline-none focus:bg-white focus:border-[#12A862] focus:ring-[3px] focus:ring-[#12A862]/25"
  const labelClasses = "block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-2"
  const btnClasses = "w-full h-12 bg-[#009A60] text-white rounded-xl py-3 px-6 flex items-center justify-center font-medium text-[14px] transition-all hover:bg-[#008754] active:scale-[0.98] disabled:opacity-50 mt-4"
  const errorClasses = "text-[12px] text-rose-500 font-medium mt-2"

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-[#F4F7F5] font-sans antialiased text-[#0F172A] p-4 lg:p-8 overflow-x-hidden">
      <div className="w-full max-w-[1100px] lg:min-h-[820px] bg-white rounded-[2rem] border border-[#E1EFE5] flex flex-col lg:flex-row overflow-hidden relative shadow-[0_0_40px_rgba(0,0,0,0.05)]">

        {/* LEFT COLUMN - Form */}
        <div className="w-full lg:w-1/2 flex flex-col justify-center p-8 lg:p-16 relative z-10">
          <div className="w-full max-w-[400px] mx-auto">

            {isSuccess ? (
              <div className="text-center">
                <div className="w-20 h-20 bg-emerald-50 rounded-2xl flex items-center justify-center mb-8 mx-auto border border-emerald-100">
                  <Icons.logo className="h-10 w-10 text-[#009A60]" />
                </div>
                <h2 className="text-[24px] font-semibold mb-4 text-[#0F172A]">Check Your Email</h2>
                <p className="text-[#64748B] text-[15px] font-normal leading-relaxed mb-8">
                  We've sent a verification link to <span className="text-[#0F172A] font-semibold">{form.getValues("adminEmail")}</span>.<br />Please verify your account.
                </p>
                <button
                  onClick={() => router.push("/login")}
                  className={btnClasses}
                >
                  Go to Login
                </button>
              </div>
            ) : (
              <>
                <div className="mb-8">
                  {step > 1 && (
                    <button
                      onClick={handleBack}
                      className="mb-4 w-10 h-10 rounded-xl bg-white border border-[#E1EFE5] hover:bg-[#F8FBF9] flex items-center justify-center transition-all"
                    >
                      <ArrowLeft className="w-5 h-5 text-[#334155]" />
                    </button>
                  )}
                  <h2 className="text-[24px] font-semibold text-[#0F172A]">Create an Organizer Account</h2>
                  <p className="text-[14px] font-normal text-[#64748B] mt-2 mb-6">
                    Enter your organization details to register and access your Organizer dashboard.
                  </p>
                  <p className="text-[#94A3B8] font-medium text-[12px]">Step {step} of {totalSteps}</p>

                  <div className="flex items-center gap-2 mt-2">
                    {Array.from({ length: totalSteps }, (_, idx) => idx + 1).map((i) => (
                      <div key={i} className={`h-1.5 flex-1 rounded-full transition-colors ${step >= i ? 'bg-[#009A60]' : 'bg-zinc-100'}`} />
                    ))}
                  </div>
                </div>

                {step === 1 && (
                  <div className="mb-8">
                    {/* OAuth Button - Replicated from Login design */}
                    <button
                      type="button"
                      onClick={() => toast.info("Google sign-up for organizations coming soon")}
                      className="w-full bg-white border border-[#E1EFE5] py-3 px-6 rounded-xl flex items-center justify-center gap-3 font-medium text-[14px] text-[#334155] transition-all hover:bg-[#F8FBF9] hover:border-emerald-200 mb-6 shadow-2xs"
                    >
                      <svg viewBox="0 0 24 24" width="20" height="20" xmlns="http://www.w3.org/2000/svg">
                        <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                        <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                        <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                        <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                      </svg>
                      Continue with Google
                    </button>

                    <div className="flex items-center text-[#94A3B8] font-medium text-[11px] tracking-[0.14em]">
                      <div className="flex-1 border-b border-[#E1EFE5]"></div>
                      <span className="px-4 uppercase">Or continue with details</span>
                      <div className="flex-1 border-b border-[#E1EFE5]"></div>
                    </div>
                  </div>
                )}

                <form onSubmit={form.handleSubmit(onSubmit)} className="w-full">
                  {/* STEP 1: Organization Info */}
                  <div className={`space-y-5 ${currentStepKey !== "org-info" ? 'hidden' : 'block'}`}>
                    <div>
                      <label className={labelClasses}>Organization Name</label>
                      <input
                        placeholder="E.g. Egunma Tournament Association"
                        className={inputClasses}
                        disabled={isLoading}
                        {...form.register("organizationName")}
                      />
                      {errors.organizationName && <p className={errorClasses}>{errors.organizationName.message}</p>}
                    </div>

                    <div>
                      <label className={labelClasses}>Organization Type</label>
                      <div className="relative">
                        <select
                          className="w-full h-12 bg-[#F5F7F6] hover:bg-[#F1F5F9] border border-[#E8ECEA] rounded-xl px-3.5 pr-10 text-[15px] font-normal leading-normal text-[#334155] transition-all focus:outline-none focus:ring-[3px] focus:ring-[#12A862]/25 appearance-none cursor-pointer"
                          disabled={isLoading}
                          {...form.register("organizationType")}
                        >
                          <option value="" disabled>Select organization type</option>
                          <option value="Golf Club">Golf Club</option>
                          <option value="Tournament Organizer">Tournament Organizer</option>
                          <option value="Golf Association">Golf Association</option>
                          <option value="Other">Other</option>
                        </select>
                        <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 text-zinc-400">
                          <ChevronDown className="h-5 w-5" />
                        </div>
                      </div>
                      {errors.organizationType && <p className={errorClasses}>{errors.organizationType.message}</p>}
                    </div>

                    {orgType === "Other" && (
                      <div className="animate-in fade-in slide-in-from-top-2 duration-200">
                        <label className={labelClasses}>Specify Organization Type</label>
                        <input
                          placeholder="Enter organization type"
                          className={inputClasses}
                          disabled={isLoading}
                          {...form.register("customOrganizationType")}
                        />
                        {errors.customOrganizationType && <p className={errorClasses}>{errors.customOrganizationType.message}</p>}
                      </div>
                    )}

                    <button type="button" onClick={handleNext} disabled={!isStep1Valid || isLoading} className={btnClasses}>
                      {isLoading ? <Icons.spinner className="w-5 h-5 animate-spin" /> : "Continue"}
                    </button>
                  </div>

                  {/* DEDICATED STEP: Club CAC & Verification Details (Golf Clubs only) */}
                  <div className={`space-y-5 ${currentStepKey !== "cac-verification" ? 'hidden' : 'block'}`}>
                    <div>
                      <h3 className="font-semibold text-[16px] mb-1 text-[#0F172A]">Club CAC &amp; Verification Details</h3>
                      <p className="text-[#64748B] text-[14px] font-normal">
                        Required for official Golf Club accounts to manage club players and host sanctioned events.
                      </p>
                    </div>

                    <div>
                      <label className={labelClasses}>CAC Registration Number (RC / BN / IT) *</label>
                      <input
                        placeholder="e.g. RC 1234567 or IT 98765"
                        className={inputClasses}
                        disabled={isLoading}
                        {...form.register("cacNumber")}
                      />
                    </div>

                    <div>
                      <label className={labelClasses}>CAC Certificate Upload (JPG, PNG or PDF ≤ 2MB) *</label>
                      <input
                        ref={cacFileInputRef}
                        type="file"
                        accept="image/*,.pdf"
                        className="hidden"
                        onChange={handleCacFileChange}
                      />
                      {cacCertUrlVal ? (
                        <div className="flex items-center justify-between gap-2 px-3.5 py-3 rounded-xl bg-[#F5FAF6] border border-[#009A60]/30">
                          <span className="text-[13px] font-medium text-[#009A60] truncate">
                            ✓ {cacCertNameVal || "CAC Certificate uploaded"}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setValue("cacCertificateUrl", "", { shouldValidate: true });
                              setValue("cacCertificateName", "");
                            }}
                            className="text-[12px] font-medium text-rose-600 hover:underline shrink-0 cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => cacFileInputRef.current?.click()}
                          className="w-full py-3.5 px-4 rounded-xl bg-[#F5FAF6] border border-dashed border-[#009A60]/40 hover:bg-[#E8F5ED]/60 text-[13.5px] font-medium text-[#009A60] transition-colors cursor-pointer"
                        >
                          Click to upload CAC Certificate
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className={labelClasses}>Course Holes</label>
                        <select
                          className={inputClasses}
                          disabled={isLoading}
                          {...form.register("holesCount")}
                        >
                          <option value="9">9 Holes</option>
                          <option value="18">18 Holes</option>
                          <option value="27">27 Holes</option>
                          <option value="36">36 Holes</option>
                        </select>
                      </div>
                      <div>
                        <label className={labelClasses}>Year Established</label>
                        <input
                          type="number"
                          min="1850"
                          max={new Date().getFullYear()}
                          placeholder="e.g. 1938"
                          className={inputClasses}
                          disabled={isLoading}
                          {...form.register("yearEstablished")}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className={labelClasses}>Captain / Secretary Name</label>
                        <input
                          placeholder="Official name"
                          className={inputClasses}
                          disabled={isLoading}
                          {...form.register("clubOfficialName")}
                        />
                      </div>
                      <div>
                        <label className={labelClasses}>Official Club Phone</label>
                        <input
                          placeholder="+234 803 ..."
                          className={inputClasses}
                          disabled={isLoading}
                          {...form.register("clubOfficialPhone")}
                        />
                      </div>
                    </div>

                    <button type="button" onClick={handleNext} disabled={!isCacStepValid || isLoading} className={btnClasses}>
                      {isLoading ? <Icons.spinner className="w-5 h-5 animate-spin" /> : "Continue"}
                    </button>
                  </div>

                  {/* STEP: Logo */}
                  <div className={`space-y-5 ${currentStepKey !== "logo" ? 'hidden' : 'block'}`}>
                    <div>
                      <h3 className="font-semibold text-[16px] mb-1 text-[#0F172A]">Upload your logo</h3>
                      <p className="text-[#64748B] text-[14px] font-normal">This helps players recognize your organization.</p>
                    </div>

                    <div className="flex justify-center my-6">
                      <div className="relative">
                        {logo ? (
                          <div className="w-48 h-48 rounded-2xl border border-[#E1EFE5] bg-white relative overflow-hidden">
                            <img src={logo} alt="Logo" className="w-full h-full object-cover" />
                            <button
                              type="button"
                              onClick={() => setValue("organizationLogo", "", { shouldValidate: true })}
                              className="absolute top-2 right-2 w-8 h-8 rounded-full bg-white border border-[#E1EFE5] flex items-center justify-center hover:bg-[#F8FBF9] transition-all"
                            >
                              <X className="w-4 h-4 text-[#334155]" />
                            </button>
                          </div>
                        ) : (
                          <div
                            onClick={() => fileInputRef.current?.click()}
                            className="w-48 h-48 rounded-2xl border border-dashed border-zinc-300 bg-[#f5faf6] hover:bg-[#e1efe5] hover:border-zinc-400 transition-all flex flex-col items-center justify-center cursor-pointer group"
                          >
                            <div className="w-12 h-12 rounded-full bg-white border border-[#E1EFE5] flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                              <Upload className="w-5 h-5 text-[#64748B]" />
                            </div>
                            <p className="font-medium text-[14px] text-[#334155]">Upload Logo</p>
                            <p className="text-[12px] font-normal text-[#94A3B8] mt-1">JPG, PNG, WebP</p>
                          </div>
                        )}
                        <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageChange} />
                      </div>
                    </div>
                    {errors.organizationLogo && <p className={`${errorClasses} text-center`}>{errors.organizationLogo.message}</p>}

                    <button type="button" onClick={handleNext} disabled={!isStep2Valid || isLoading} className={btnClasses}>
                      {isLoading ? <Icons.spinner className="w-5 h-5 animate-spin text-white" /> : "Continue"}
                    </button>
                  </div>

                  {/* STEP: Location */}
                  <div className={`space-y-5 ${currentStepKey !== "location" ? 'hidden' : 'block'}`}>
                    <div>
                      <h3 className="font-semibold text-[16px] mb-1 text-[#0F172A]">Location Details</h3>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className={labelClasses}>Country</label>
                        <SearchableSelect
                          value={orgCountry}
                          onValueChange={(v) => {
                            setValue("organizationCountry", v, { shouldValidate: true });
                            setValue("organizationState", "", { shouldValidate: true });
                            setValue("organizationCity", "", { shouldValidate: true });
                          }}
                          options={countryOptions}
                          triggerClassName="h-12"
                        />
                        {errors.organizationCountry && <p className={errorClasses}>{errors.organizationCountry.message}</p>}
                      </div>
                      <div>
                        <label className={labelClasses}>State</label>
                        <SearchableSelect
                          value={orgState}
                          onValueChange={(v) => {
                            setValue("organizationState", v, { shouldValidate: true });
                            setValue("organizationCity", "", { shouldValidate: true });
                          }}
                          options={stateOptions}
                          disabled={!orgCountry}
                          triggerClassName="h-12"
                        />
                        {errors.organizationState && <p className={errorClasses}>{errors.organizationState.message}</p>}
                      </div>
                    </div>

                    <div>
                      <label className={labelClasses}>{orgCountry === "NG" ? "Municipality/LGA" : "City"}</label>
                      {orgCountry === "NG" ? (
                        <SearchableSelect
                          value={form.watch("organizationCity")}
                          onValueChange={(v) => setValue("organizationCity", v, { shouldValidate: true })}
                          options={lgaOptions}
                          disabled={!orgState}
                          placeholder="Select Municipality/LGA"
                          triggerClassName="h-12"
                        />
                      ) : (
                        <input
                          placeholder="Enter city"
                          className={inputClasses}
                          disabled={isLoading}
                          {...form.register("organizationCity")}
                        />
                      )}
                      {errors.organizationCity && <p className={errorClasses}>{errors.organizationCity.message}</p>}
                    </div>

                    <div>
                      <label className={labelClasses}>Full Address</label>
                      <textarea
                        {...form.register("organizationAddress", { onChange: (e) => { if (e.target.value.length > 200) e.target.value = e.target.value.slice(0, 200); } })}
                        maxLength={200}
                        placeholder="Enter full address"
                        className={`${inputClasses} h-24 resize-none`}
                        disabled={isLoading}
                      />
                      <div className="text-right font-normal text-[#94A3B8] text-[12px] mt-1">{(watch("organizationAddress") || "").length}/200</div>
                      {errors.organizationAddress && <p className={errorClasses}>{errors.organizationAddress.message}</p>}
                    </div>

                    <button type="button" onClick={handleNext} disabled={!isStep3Valid || isLoading} className={btnClasses}>
                      {isLoading ? <Icons.spinner className="w-5 h-5 animate-spin" /> : "Continue"}
                    </button>
                  </div>

                  {/* STEP: Admin Profile */}
                  <div className={`space-y-5 ${currentStepKey !== "admin" ? 'hidden' : 'block'}`}>
                    <div>
                      <h3 className="font-semibold text-[16px] mb-1 text-[#0F172A]">Admin Profile</h3>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className={labelClasses}>First Name</label>
                        <input placeholder="John" className={inputClasses} disabled={isLoading} {...form.register("adminFirstName")} />
                        {errors.adminFirstName && <p className={errorClasses}>{errors.adminFirstName.message}</p>}
                      </div>
                      <div>
                        <label className={labelClasses}>Middle Name</label>
                        <input placeholder="Edward" className={inputClasses} disabled={isLoading} {...form.register("adminMiddleName")} />
                        {errors.adminMiddleName && <p className={errorClasses}>{errors.adminMiddleName.message}</p>}
                      </div>
                    </div>

                    <div>
                      <label className={labelClasses}>Last Name</label>
                      <input placeholder="Doe" className={inputClasses} disabled={isLoading} {...form.register("adminLastName")} />
                      {errors.adminLastName && <p className={errorClasses}>{errors.adminLastName.message}</p>}
                    </div>

                    <div>
                      <label className={labelClasses}>Gender</label>
                      <SearchableSelect
                        value={form.watch("adminGender")}
                        onValueChange={v => setValue("adminGender", v, { shouldValidate: true })}
                        options={[{ value: "Male", label: "Male" }, { value: "Female", label: "Female" }, { value: "Other", label: "Other" }]}
                        placeholder="Select gender"
                        triggerClassName="h-12"
                      />
                      {errors.adminGender && <p className={errorClasses}>{errors.adminGender.message}</p>}
                    </div>

                    <div>
                      <label className={labelClasses}>Phone Number</label>
                      <div className="flex items-center h-12 w-full rounded-xl border border-[#E8ECEA] bg-[#F5F7F6] px-3.5 gap-2.5 focus-within:bg-white focus-within:border-[#12A862] focus-within:ring-[3px] focus-within:ring-[#12A862]/25 transition-all">
                        <span className="text-[#64748B] text-[15px] font-medium select-none shrink-0">
                          +{countryCode}
                        </span>
                        <input
                          type="tel"
                          placeholder="Phone number"
                          className="w-full bg-transparent border-none p-0 text-[15px] font-normal text-[#334155] placeholder:text-[#94A3B8] focus:outline-none focus:ring-0"
                          disabled={isLoading}
                          {...form.register("adminPhone", { onChange: (e) => e.target.value = e.target.value.replace(/\D/g, "") })}
                        />
                      </div>
                      {errors.adminPhone && <p className={errorClasses}>{errors.adminPhone.message}</p>}
                    </div>

                    <div>
                      <label className={labelClasses}>Admin Email</label>
                      <input type="email" placeholder="admin@example.com" className={inputClasses} disabled={isLoading} {...form.register("adminEmail")} />
                      {errors.adminEmail && <p className={errorClasses}>{errors.adminEmail.message}</p>}
                    </div>

                    <button type="button" onClick={handleNext} disabled={!isStep4Valid || isLoading} className={btnClasses}>
                      {isLoading ? <Icons.spinner className="w-5 h-5 animate-spin" /> : "Continue"}
                    </button>
                  </div>

                  {/* STEP: Security */}
                  <div className={`space-y-5 ${currentStepKey !== "password" ? 'hidden' : 'block'}`}>
                    <div>
                      <h3 className="font-semibold text-[16px] mb-1 text-[#0F172A]">Security</h3>
                    </div>

                    <div>
                      <label className={labelClasses}>Password</label>
                      <div className="relative">
                        <input
                          type={showPassword ? "text" : "password"}
                          placeholder="••••••••"
                          className={`${inputClasses} pr-12`}
                          disabled={isLoading}
                          {...form.register("adminPassword")}
                        />
                        <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute inset-y-0 right-4 flex items-center">
                          {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                        </button>
                      </div>
                      {errors.adminPassword && <p className={errorClasses}>{errors.adminPassword.message}</p>}
                    </div>

                    <div>
                      <label className={labelClasses}>Confirm Password</label>
                      <div className="relative">
                        <input
                          type={showConfirmPassword ? "text" : "password"}
                          placeholder="••••••••"
                          className={`${inputClasses} pr-12`}
                          disabled={isLoading}
                          {...form.register("confirmPassword")}
                        />
                        <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} className="absolute inset-y-0 right-4 flex items-center">
                          {showConfirmPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                        </button>
                      </div>
                      {errors.confirmPassword && <p className={errorClasses}>{errors.confirmPassword.message}</p>}
                    </div>

                    <button type="submit" disabled={isLoading || form.formState.isSubmitting || !isStep5Valid} className={btnClasses}>
                      {isLoading ? <Icons.spinner className="w-5 h-5 animate-spin text-[#111111]" /> : "Create Organization"}
                    </button>
                  </div>
                </form>

                {step === 1 && (
                  <div className="mt-8 text-center text-[14px]">
                    <p className="text-[#64748B] font-normal">
                      Already have an account? <a href="/login" className="text-[#009A60] hover:text-[#008754] font-medium transition-colors no-underline">Sign in</a>
                    </p>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN - Image */}
        <div className="hidden lg:flex w-1/2 p-4">
          <div className="w-full h-full min-h-[600px] relative bg-cover bg-center rounded-[1.5rem] overflow-hidden flex items-end p-12"
            style={{ backgroundImage: "url('/images/backgrounds/yellow-9-flag-realistic.png')" }}>
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-black/20" />

            <div className="relative z-10 text-white">
              <h1 className="text-4xl lg:text-[42px] font-semibold mb-4 leading-tight">
                Host Tournaments<br />Like A Pro.
              </h1>
              <p className="text-[15px] max-w-[400px] text-white/85 font-normal leading-relaxed">
                Create your OpenClub organization to streamline tournament registrations, manage leaderboards, and elevate the player experience.
              </p>
            </div>
          </div>
        </div>

      </div>
    </div>
  )
}
