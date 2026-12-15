"use client"

import * as React from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import { Icons } from "@/components/ui/icons"
import { CheckCircle2 } from "lucide-react"
import { forgotPasswordRequest } from "@/lib/api/auth"
import { toast } from "sonner"

const schema = z.object({
  email: z.string().email({ message: "Please enter a valid email address." }),
})

type FormValues = z.infer<typeof schema>

type PageState = "idle" | "loading" | "sent"

export default function ForgotPasswordPage() {
  const [pageState, setPageState] = React.useState<PageState>("idle")
  const [sentEmail, setSentEmail] = React.useState("")
  const [countdown, setCountdown] = React.useState(0)

  React.useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown((prev) => prev - 1), 1000)
      return () => clearTimeout(timer)
    }
  }, [countdown])

  const handleResend = async () => {
    if (countdown > 0) return
    try {
      await forgotPasswordRequest(sentEmail, "web")
      setCountdown(60)
      toast.success("Password reset email sent again.")
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Something went wrong."
      const isRoleRestricted = msg.toLowerCase().includes("administrative") || msg.toLowerCase().includes("restricted") || msg.toLowerCase().includes("player")
      if (isRoleRestricted) {
        toast.error("ACCESS DENIED (ROLE RESTRICTED)", {
          description: msg,
        })
      } else {
        toast.error("REQUEST FAILED", {
          description: msg,
        })
      }
    }
  }

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: "" },
  })

  async function onSubmit(data: FormValues) {
    setPageState("loading")
    try {
      await forgotPasswordRequest(data.email, "web")
      setSentEmail(data.email)
      setPageState("sent")
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Something went wrong. Please try again."
      const isRoleRestricted = msg.toLowerCase().includes("administrative") || msg.toLowerCase().includes("restricted") || msg.toLowerCase().includes("player")
      if (isRoleRestricted) {
        toast.error("ACCESS DENIED (ROLE RESTRICTED)", {
          description: msg,
        })
      } else {
        toast.error("REQUEST FAILED", {
          description: msg,
        })
      }
      setPageState("idle")
    }
  }

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-[#F4F7F5] font-sans antialiased text-[#0F172A]">
      <div className="w-full max-w-[1440px] mx-auto flex justify-center relative">
        
        {/* RIGHT COLUMN - Form */}
        <div className="w-full flex flex-col items-center justify-center p-2 md:p-8 lg:p-16 relative">
          


          {/* Subtle background glow */}
          <div className="absolute top-1/4 right-1/4 w-[500px] h-[500px] bg-emerald-50 rounded-full blur-[100px] opacity-50 pointer-events-none" />
          
          <div className="w-full max-w-[480px] md:max-w-[420px] lg:max-w-[730px] lg:h-[515px] flex flex-col justify-center bg-white rounded-3xl p-6 md:p-10 lg:p-16 border border-[#E1EFE5] relative z-10">
            
            {pageState !== "sent" ? (
              <div className="flex flex-col items-center w-full">
                <div className="text-center w-full mb-8">
                  <h2 className="text-[24px] font-semibold mb-2 text-[#0F172A]">Forgot password?</h2>
                  <p className="text-[#64748B] text-[14px] font-normal">No worries, we'll send you reset instructions.</p>
                </div>

                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 w-full">
                  {/* Email */}
                  <div>
                    <label htmlFor="reset-email" className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-2">Email Address</label>
                    <input
                      id="reset-email"
                      type="email"
                      placeholder="Enter your email"
                      className="w-full h-12 bg-[#F5F7F6] border border-[#E8ECEA] rounded-xl px-3.5 text-[15px] font-normal leading-normal text-[#334155] placeholder:text-[#94A3B8] transition-all focus:outline-none focus:bg-white focus:border-[#12A862] focus:ring-[3px] focus:ring-[#12A862]/25"
                      disabled={pageState === "loading"}
                      {...form.register("email")}
                    />
                    {form.formState.errors.email && (
                      <p className="text-[12px] text-rose-500 font-medium mt-2">{form.formState.errors.email.message}</p>
                    )}
                  </div>

                  {/* Submit Button */}
                  <button
                    type="submit"
                    disabled={pageState === "loading" || !form.watch("email")?.trim()}
                    className="w-full h-12 bg-[#009A60] text-white rounded-xl px-6 flex items-center justify-center font-medium text-[14px] transition-all hover:bg-[#008754] active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed mt-2"
                  >
                    {pageState === "loading" ? (
                      <Icons.spinner className="w-5 h-5 animate-spin text-white" />
                    ) : (
                      "Reset Password"
                    )}
                  </button>
                </form>

                <div className="mt-8 text-center text-[14px]">
                  <a href="/login" className="text-[#009A60] hover:text-[#008754] transition-colors flex items-center justify-center gap-2 font-medium no-underline">
                    Back to login
                  </a>
                </div>
              </div>
            ) : (
              <>
                <div className="flex flex-col items-center text-center">
                  <div className="w-20 h-20 bg-emerald-50 rounded-2xl flex items-center justify-center mb-8 border border-emerald-100">
                    <CheckCircle2 className="h-10 w-10 text-[#009A60]" />
                  </div>
                  
                  <h2 className="text-[24px] font-semibold mb-4 text-[#0F172A]">Check Your Email</h2>
                  <p className="text-[#64748B] text-[15px] font-normal leading-relaxed mb-8">
                    We've sent a password reset link to <span className="text-[#0F172A] font-semibold">{sentEmail}</span>. The link will expire in 5 minutes.
                  </p>

                  <button
                    onClick={handleResend}
                    disabled={countdown > 0}
                    className="w-full h-12 bg-white border border-[#E1EFE5] px-6 rounded-xl flex items-center justify-center font-medium text-[14px] text-[#334155] transition-all hover:bg-[#F8FBF9] hover:border-emerald-200 mb-4 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {countdown > 0 ? `Resend Email in ${countdown}s` : "Resend Email"}
                  </button>


                  <div className="text-center text-[14px]">
                    <a href="/login" className="text-[#009A60] hover:text-[#008754] transition-colors font-medium no-underline">Back to Sign In</a>
                  </div>
                </div>
              </>
            )}

          </div>
        </div>
      </div>
    </div>
  )
}
