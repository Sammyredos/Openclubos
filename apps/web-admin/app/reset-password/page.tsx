"use client"

import * as React from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import { Icons } from "@/components/ui/icons"
import { Eye, EyeOff, CheckCircle2, AlertCircle, Smartphone, ArrowRight } from "lucide-react"
import { resetPasswordRequest, validateResetTokenRequest } from "@/lib/api/auth"
import { toast } from "sonner"
import { useSearchParams } from "next/navigation"
import Link from "next/link"
import { motion } from "framer-motion"

const schema = z.object({
  newPassword: z.string().min(8, { message: "Password must be at least 8 characters long." }),
  confirmPassword: z.string(),
}).refine((data) => data.newPassword === data.confirmPassword, {
  message: "Passwords do not match.",
  path: ["confirmPassword"],
})

type FormValues = z.infer<typeof schema>

type PageState = "idle" | "loading" | "success" | "error"

export default function ResetPasswordPage() {
  return (
    <React.Suspense fallback={null}>
      <ResetPasswordPageInner />
    </React.Suspense>
  )
}

function ResetPasswordPageInner() {
  const [pageState, setPageState] = React.useState<PageState>("idle")
  const [showPassword, setShowPassword] = React.useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = React.useState(false)
  const [errorMessage, setErrorMessage] = React.useState<string>("")
  const [isPlayerAccount, setIsPlayerAccount] = React.useState(false)
  const [isValidating, setIsValidating] = React.useState(true)

  const searchParams = useSearchParams()
  const token = searchParams.get("token")

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { newPassword: "", confirmPassword: "" },
  })

  React.useEffect(() => {
    if (!token) {
      setPageState("error")
      setErrorMessage("Invalid or missing reset token. Please request a new password reset link.")
      setIsValidating(false)
      return
    }

    let isMounted = true
    validateResetTokenRequest(token)
      .then((res) => {
        if (!isMounted) return
        setIsValidating(false)
        if (!res.valid) {
          setPageState("error")
          setErrorMessage(res.message || "The password reset link is invalid or has expired.")
          return
        }

        if (res.isPlayer) {
          setIsPlayerAccount(true)
          // Allow player accounts to reset cleanly right here in the browser (no internal simulator redirect)
          setPageState("idle")
          return
        }

        // Organizer accounts proceed with web portal reset
        setPageState("idle")
      })
      .catch(() => {
        if (!isMounted) return
        setIsValidating(false)
        setPageState("idle")
      })

    return () => {
      isMounted = false
    }
  }, [token])

  async function onSubmit(data: FormValues) {
    if (!token) return
    setPageState("loading")
    try {
      await resetPasswordRequest(token, data.newPassword, isPlayerAccount ? "mobile" : "web")
      setPageState("success")
      toast.success("Password has been reset successfully.")
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Something went wrong. Please try again."
      const isRoleRestricted = msg.toLowerCase().includes("player") || msg.toLowerCase().includes("restricted")
      if (isRoleRestricted) {
        toast.error("ACCESS DENIED (ROLE RESTRICTED)", {
          description: msg,
        })
      } else {
        toast.error("PASSWORD RESET FAILED", {
          description: msg,
        })
      }
      setPageState("idle")
    }
  }

  if (isValidating) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-zinc-50 font-sans text-zinc-900">
        <div className="w-full max-w-[1440px] mx-auto flex justify-center relative">
          <div className="w-full flex flex-col items-center justify-center p-2 md:p-8 lg:p-16 relative">
            <div className="w-full max-w-[480px] md:max-w-[420px] lg:max-w-[730px] flex flex-col justify-center bg-white rounded-3xl p-6 md:p-10 lg:p-16 border border-zinc-100 shadow-xs relative z-10">
              {/* Header skeleton */}
              <div className="text-center w-full mb-8 flex flex-col items-center">
                <div className="h-8 w-48 bg-zinc-200/80 rounded-lg animate-pulse mb-3" />
                <div className="h-4 w-60 bg-zinc-100 rounded-md animate-pulse" />
              </div>

              {/* Form Fields skeleton */}
              <div className="space-y-6 w-full">
                <div>
                  <div className="h-4 w-28 bg-zinc-200/80 rounded animate-pulse mb-2.5" />
                  <div className="h-12 w-full bg-[#f5faf6] border border-[#e1efe5] rounded-xl animate-pulse" />
                </div>
                <div>
                  <div className="h-4 w-32 bg-zinc-200/80 rounded animate-pulse mb-2.5" />
                  <div className="h-12 w-full bg-[#f5faf6] border border-[#e1efe5] rounded-xl animate-pulse" />
                </div>
                <div className="h-12 w-full bg-emerald-600/30 rounded-xl animate-pulse mt-2" />
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-[#F4F7F5] font-sans antialiased text-[#0F172A]">
      <div className="w-full max-w-[1440px] mx-auto flex justify-center relative">

        {/* RIGHT COLUMN - Form */}
        <div className="w-full flex flex-col items-center justify-center p-2 md:p-8 lg:p-16 relative">
          


          {/* Subtle background glow */}
          <div className="absolute top-1/4 right-1/4 w-[500px] h-[500px] bg-emerald-50 rounded-full blur-[100px] opacity-50 pointer-events-none" />

          <div className="w-full max-w-[480px] md:max-w-[420px] lg:max-w-[730px] flex flex-col justify-center bg-white rounded-3xl p-6 md:p-10 lg:p-16 border border-[#E1EFE5] relative z-10">
            {pageState === "success" ? (
              <div className="flex flex-col items-center text-center">
                <div className="w-16 h-16 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center mb-6">
                  <CheckCircle2 className="h-8 w-8 text-[#009A60]" />
                </div>

                <h2 className="text-[24px] font-semibold text-[#0F172A] mb-3">Password Reset!</h2>
                <p className="text-[#64748B] text-[15px] font-normal mb-8 leading-relaxed">
                  {isPlayerAccount
                    ? "Your password has been changed successfully. You can now return to the Openclub Golf mobile app and sign in with your new password."
                    : "Your password has been changed successfully. You can now log in with your new password."}
                </p>

                {isPlayerAccount ? (
                  <a href="openclub://login" className="w-full no-underline">
                    <button className="w-full h-12 bg-[#009A60] text-white rounded-xl px-6 flex items-center justify-center font-medium text-[14px] transition-all hover:bg-[#008754] active:scale-[0.98] cursor-pointer">
                      Open Openclub Golf App
                    </button>
                  </a>
                ) : (
                  <Link href="/login" className="w-full no-underline">
                    <button className="w-full h-12 bg-[#009A60] text-white rounded-xl px-6 flex items-center justify-center font-medium text-[14px] transition-all hover:bg-[#008754] active:scale-[0.98] cursor-pointer">
                      Continue to Sign In
                    </button>
                  </Link>
                )}
              </div>
            ) : pageState === "error" ? (
              <div className="flex flex-col items-center text-center">
                <div className="w-16 h-16 rounded-2xl bg-red-50 border border-red-100 flex items-center justify-center mb-6">
                  <AlertCircle className="h-8 w-8 text-red-500" />
                </div>

                <h2 className="text-[24px] font-semibold text-[#0F172A] mb-3">Invalid Link</h2>
                <p className="text-[#64748B] text-[15px] font-normal mb-8 leading-relaxed">
                  {errorMessage || "The password reset link is invalid or has expired."}
                </p>

                <Link href="/forgot-password" className="w-full mb-4 block no-underline">
                  <button className="w-full h-12 bg-white border border-[#E1EFE5] text-[#334155] rounded-xl px-6 flex items-center justify-center font-medium text-[14px] transition-all hover:bg-[#F8FBF9] active:scale-[0.98]">
                    Request a New Link
                  </button>
                </Link>

                <Link href="/login" className="text-[14px] text-[#009A60] hover:text-[#008754] font-medium transition-colors no-underline">
                  Back to Sign In
                </Link>
              </div>
            ) : (
              <div className="flex flex-col items-center w-full">
                <div className="text-center w-full mb-8">
                  <h2 className="text-[24px] font-semibold mb-2 text-[#0F172A]">New password</h2>
                  <p className="text-[#64748B] text-[14px] font-normal">Enter your new password below.</p>
                </div>

                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 w-full">
                  {/* New Password field */}
                  <div>
                    <label htmlFor="newPassword" className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-2">New Password</label>
                    <div className="relative">
                      <input
                        id="newPassword"
                        type={showPassword ? "text" : "password"}
                        placeholder="••••••••"
                        className="w-full h-12 bg-[#F5F7F6] border border-[#E8ECEA] rounded-xl px-3.5 pr-12 text-[#334155] placeholder:text-[#94A3B8] text-[15px] font-normal leading-normal transition-all focus:outline-none focus:bg-white focus:border-[#12A862] focus:ring-[3px] focus:ring-[#12A862]/25"
                        disabled={pageState === "loading"}
                        {...form.register("newPassword")}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute inset-y-0 right-4 flex items-center text-[#94A3B8] hover:text-[#64748B] transition-colors"
                      >
                        {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                      </button>
                    </div>
                    {form.formState.errors.newPassword && (
                      <p className="text-[12px] font-medium text-rose-500 mt-2">{form.formState.errors.newPassword.message}</p>
                    )}
                  </div>

                  {/* Confirm Password field */}
                  <div>
                    <label htmlFor="confirmPassword" className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-2">Confirm Password</label>
                    <div className="relative">
                      <input
                        id="confirmPassword"
                        type={showConfirmPassword ? "text" : "password"}
                        placeholder="••••••••"
                        className="w-full h-12 bg-[#F5F7F6] border border-[#E8ECEA] rounded-xl px-3.5 pr-12 text-[#334155] placeholder:text-[#94A3B8] text-[15px] font-normal leading-normal transition-all focus:outline-none focus:bg-white focus:border-[#12A862] focus:ring-[3px] focus:ring-[#12A862]/25"
                        disabled={pageState === "loading"}
                        {...form.register("confirmPassword")}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        className="absolute inset-y-0 right-4 flex items-center text-[#94A3B8] hover:text-[#64748B] transition-colors"
                      >
                        {showConfirmPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                      </button>
                    </div>
                    {form.formState.errors.confirmPassword && (
                      <p className="text-[12px] font-medium text-rose-500 mt-2">{form.formState.errors.confirmPassword.message}</p>
                    )}
                  </div>

                  {/* Submit Button */}
                  <button
                    type="submit"
                    disabled={
                      pageState === "loading" ||
                      !form.watch("newPassword") ||
                      !form.watch("confirmPassword") ||
                      form.watch("newPassword").length < 8 ||
                      form.watch("newPassword") !== form.watch("confirmPassword")
                    }
                    className="w-full h-12 bg-[#009A60] text-white rounded-xl px-6 flex items-center justify-center font-medium text-[14px] transition-all hover:bg-[#008754] active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed mt-2"
                  >
                    {pageState === "loading" ? (
                      <Icons.spinner className="w-5 h-5 animate-spin text-white" />
                    ) : (
                      "Reset Password"
                    )}
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
