"use client";

import React, { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, XCircle, Loader2, ShieldCheck } from "lucide-react";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "/api";

function ConfirmIdentityChangeInner() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";
  const action = searchParams.get("action") === "reject" ? "reject" : "approve";

  const [state, setState] = useState<"loading" | "approved" | "rejected" | "error">("loading");
  const [message, setMessage] = useState("Verifying your confirmation link...");

  useEffect(() => {
    if (!token) {
      setState("error");
      setMessage("Missing or invalid confirmation link.");
      return;
    }
    let active = true;
    fetch(`${API_BASE}/members/confirm-identity-change`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, action }),
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!active) return;
        if (!res.ok) {
          setState("error");
          setMessage(data?.message || "This confirmation link is invalid or has expired.");
          return;
        }
        if (data?.status === "REJECTED") {
          setState("rejected");
          setMessage(data.message || "Your pending identity change request has been cancelled.");
        } else {
          setState("approved");
          setMessage(data.message || "Your Date of Birth / Gender update has been applied.");
        }
      })
      .catch(() => {
        if (!active) return;
        setState("error");
        setMessage("Unable to reach OpenClubOS servers. Please try again.");
      });
    return () => {
      active = false;
    };
  }, [token, action]);

  return (
    <div className="min-h-screen bg-[#F4F7F5] flex items-center justify-center p-6 font-sans antialiased">
      <div className="w-full max-w-md bg-white rounded-3xl border border-[#E1EFE5] shadow-xs p-8 text-center space-y-5">
        <div
          className={`w-16 h-16 rounded-2xl mx-auto flex items-center justify-center ${
            state === "loading"
              ? "bg-[#E8F5ED] text-[#009A60]"
              : state === "approved"
                ? "bg-[#E8F5ED] text-[#009A60]"
                : state === "rejected"
                  ? "bg-amber-50 text-amber-600"
                  : "bg-rose-50 text-rose-600"
          }`}
        >
          {state === "loading" && <Loader2 className="w-8 h-8 animate-spin" />}
          {state === "approved" && <CheckCircle2 className="w-8 h-8" />}
          {state === "rejected" && <ShieldCheck className="w-8 h-8" />}
          {state === "error" && <XCircle className="w-8 h-8" />}
        </div>

        <div className="space-y-2">
          <h1 className="text-[20px] font-semibold text-[#0F172A]">
            {state === "loading"
              ? "Confirming Identity Change..."
              : state === "approved"
                ? "Profile Identity Updated"
                : state === "rejected"
                  ? "Change Request Cancelled"
                  : "Confirmation Failed"}
          </h1>
          <p className="text-[14px] text-[#64748B] leading-relaxed">{message}</p>
        </div>

        <p className="text-[12px] text-[#94A3B8] pt-2">
          You can safely close this page and return to the OpenClubOS mobile app.
        </p>
      </div>
    </div>
  );
}

export default function ConfirmIdentityChangePage() {
  return (
    <React.Suspense fallback={null}>
      <ConfirmIdentityChangeInner />
    </React.Suspense>
  );
}
