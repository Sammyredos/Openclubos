"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Layers,
  Smartphone,
  LayoutDashboard,
  Server,
  Database,
  Radio,
  Cpu,
  Mail,
  MessageSquare,
  CreditCard,
  Cloud,
  ChevronRight,
  ShieldCheck,
  Zap,
  Activity,
  ArrowRight,
} from "lucide-react";

interface ComponentInfo {
  title: string;
  badge: string;
  tier: string;
  ports: string;
  tech: string;
  desc: string;
  path: string;
  extra: string;
}

const INSPECTION_DATA: Record<string, ComponentInfo> = {
  flutter: {
    title: "Flutter Mobile App",
    badge: "Client Tier",
    tier: "iOS & Android",
    ports: "Mobile OS Native",
    tech: "Flutter, Dart, Riverpod, Hive, Dio, Socket.IO Client",
    desc: "Cross-platform mobile application providing golfer registration, live hole scorecard tracking, handicap differentials, GPS fairway distances, QR player verification, and WhatsApp-style direct messaging.",
    path: "apps/mobile-app",
    extra: "Communicates via REST and WSS through Nginx Proxy",
  },
  webadmin: {
    title: "Next.js Web Admin Portal",
    badge: "Client Tier",
    tier: "Web Application",
    ports: ":3000 (HTTP)",
    tech: "Next.js 15 App Router, React 19, Tailwind CSS, Shadcn UI, Sonner",
    desc: "Unified web administrative workspace featuring Super Admin oversight (club subscriptions, global audit logs) and Organizer Admin management (tournaments, flights, prize pools, live leaderboards).",
    path: "apps/web-admin",
    extra: "Server and Client components with responsive layout",
  },
  simulator: {
    title: "Mobile Preview Simulator",
    badge: "Developer Tool",
    tier: "Multi-Phone Simulator",
    ports: ":3000/mobile-preview",
    tech: "Interactive multi-slot simulator with virtual OS keyboards",
    desc: "Real-time triple-device simulator designed to test concurrent player scoring, friend requests, live leaderboards, and instant messaging with complete business logic parity.",
    path: "apps/web-admin/app/mobile-preview/page.tsx",
    extra: "Wired directly to backend PostgreSQL and Socket.IO cluster",
  },
  nginx: {
    title: "Nginx Ingress & Reverse Proxy",
    badge: "Network Tier",
    tier: "Edge Gateway",
    ports: ":80 / :443 (SSL)",
    tech: "Nginx Alpine container with connection upgrade support",
    desc: "Routes incoming requests by path prefix, terminates SSL/TLS, and multiplexes WebSocket connections to the NestJS socket server.",
    path: "infrastructure/nginx/nginx.conf",
    extra: "Routes /api to backend, /socket.io to WSS, / to Web Admin",
  },
  tournaments: {
    title: "Tournaments & Rules Engine",
    badge: "Backend Module",
    tier: "NestJS Domain",
    ports: "Internal (:3001)",
    tech: "NestJS Services, Prisma Queries, Tournament State Machine",
    desc: "Manages registration deadlines, flight divisions, handicap cutoff criteria, course hole configurations, and pairings generation.",
    path: "apps/backend/src/modules/tournaments",
    extra: "Protected by RolesGuard and ClubGuard",
  },
  scoring: {
    title: "Scoring & Handicap Recalculation Engine",
    badge: "Backend Module",
    tier: "NestJS Domain",
    ports: "Internal (:3001)",
    tech: "Gross/Net calculations, Course Rating, Slope index",
    desc: "Performs hole-by-hole score aggregation, handicap differentials, leaderboard sorting with tie-breaker countback rules.",
    path: "apps/backend/src/modules/scores",
    extra: "Dispatches events to Scoring Gateway",
  },
  friends: {
    title: "Friends & Social Interactions Module",
    badge: "Backend Module",
    tier: "NestJS Domain",
    ports: "Internal (:3001)",
    tech: "Prisma DirectMessage, FriendRequest, Online Presence",
    desc: "Handles friend invitations, instant direct messaging with read receipt tracking, on-course live playing status, and user blocking.",
    path: "apps/backend/src/modules/friends",
    extra: "Emits via FriendsGateway with room deduplication",
  },
  finance: {
    title: "Subscriptions, Entries & Withdrawals",
    badge: "Backend Module",
    tier: "NestJS Domain",
    ports: "Internal (:3001)",
    tech: "Paystack SDK, Prisma Ledger, Atomic DB Transactions",
    desc: "Manages tournament entry fee collection, club monthly subscription plans, prize pool distributions, and automated bank payouts.",
    path: "apps/backend/src/modules/withdrawals",
    extra: "Uses distributed lock to prevent double-spending",
  },
  wsscoring: {
    title: "Scoring WebSocket Gateway",
    badge: "Real-Time Gateway",
    tier: "Socket.IO Engine",
    ports: ":3001 (/socket.io)",
    tech: "Socket.IO + @socket.io/redis-adapter",
    desc: "Broadcasts live hole scores and real-time leaderboard rank adjustments instantly to all players and spectator screens on course.",
    path: "apps/backend/src/modules/scores/scores.gateway.ts",
    extra: "Subscribes to tournament-specific broadcast rooms",
  },
  wsfriends: {
    title: "Friends & Chat WebSocket Gateway",
    badge: "Real-Time Gateway",
    tier: "Socket.IO Engine",
    ports: ":3001 (/socket.io)",
    tech: "Multi-Room Deduplicated Socket Dispatch",
    desc: "Delivers direct messages, friend request alerts, and live online/offline updates using Socket.IO room unions for single-event delivery.",
    path: "apps/backend/src/modules/friends/friends.gateway.ts",
    extra: "Standardized on 'chat:message_received'",
  },
  bull: {
    title: "BullMQ Asynchronous Background Workers",
    badge: "Job Processing",
    tier: "Queue Consumer",
    ports: "Internal Workers",
    tech: "BullMQ, Redis Queue (:6380)",
    desc: "Offloads heavy background tasks like batch email notifications, tournament end-of-round recalculations, and banking webhooks.",
    path: "apps/backend/src/modules/queues",
    extra: "Persistent queue with automatic retry mechanisms",
  },
  postgres: {
    title: "PostgreSQL 15 Primary & Read Replica",
    badge: "Data Tier",
    tier: "Relational DB",
    ports: ":5433 (Master) / :5434 (Replica)",
    tech: "PostgreSQL 15, PgBouncer (:6432), Prisma ORM",
    desc: "Primary ACID database storing all user profiles, tournament rosters, rounds, strokes, and chat history, paired with a streaming read-replica.",
    path: "database/prisma/schema.prisma",
    extra: "Connected via PgBouncer transaction pooling",
  },
  redis: {
    title: "Redis 7 In-Memory Caching & Queues",
    badge: "Caching Tier",
    tier: "In-Memory Store",
    ports: ":6379 (Cache) / :6380 (Queue)",
    tech: "Redis 7 Alpine, LRU Eviction & AOF Persistence",
    desc: "Provides ultra-fast session cache, distributed locks for financial/score transactions, and backs the Socket.IO cluster adapter.",
    path: "infrastructure/docker/docker-compose.yml",
    extra: "Dual-instance separation between cache and queues",
  },
  mail: {
    title: "Resend / Mailpit Email Services",
    badge: "External Integration",
    tier: "Third-Party API",
    ports: ":1025 / :8025 (Local) / HTTPS (Prod)",
    tech: "Resend API, Mailpit Local SMTP container",
    desc: "Delivers 6-digit OTP verification codes, tournament registration confirmations, and prize receipt summaries.",
    path: "apps/backend/src/modules/resend",
    extra: "Zero external dependencies required in local testing",
  },
  sms: {
    title: "Sendchamp SMS Verification",
    badge: "External Integration",
    tier: "Third-Party API",
    ports: "HTTPS REST API",
    tech: "Sendchamp SMS Provider",
    desc: "Sends real-time SMS one-time passwords for mobile golfer authentication and course emergency notifications.",
    path: "apps/backend/src/modules/sendchamp",
    extra: "Fallback and rate-limited dispatch",
  },
  pay: {
    title: "Payment Processing & Bank Transfers",
    badge: "External Integration",
    tier: "Fintech Gateways",
    ports: "HTTPS REST / Webhooks",
    tech: "Paystack Gateway & Direct Bank APIs",
    desc: "Handles golfer debit card charges for tournament entries and coordinates automated disbursements for organizer withdrawals.",
    path: "apps/backend/src/modules/withdrawals",
    extra: "Secured with webhook signature verification",
  },
  s3: {
    title: "Cloud Object Storage",
    badge: "External Integration",
    tier: "Cloud Storage",
    ports: "HTTPS S3 API",
    tech: "AWS S3 / Compatible Cloud Storage",
    desc: "Houses uploaded player avatars, club crests, course hole satellite photos, and tournament sponsor banners.",
    path: "apps/backend/src/modules/uploads",
    extra: "CDN edge caching for rapid image load",
  },
};

type FlowType = "all" | "scoring" | "messaging" | "auth" | "finance";

const FLOW_MAPPINGS: Record<FlowType, string[]> = {
  all: [],
  scoring: ["flutter", "simulator", "nginx", "scoring", "wsscoring", "postgres", "redis"],
  messaging: ["flutter", "simulator", "nginx", "friends", "wsfriends", "postgres", "redis"],
  auth: ["flutter", "webadmin", "nginx", "mail", "sms", "postgres", "redis"],
  finance: ["webadmin", "flutter", "nginx", "finance", "bull", "pay", "postgres", "redis"],
};

export default function ArchitecturePage() {
  const [selectedKey, setSelectedKey] = useState<string>("flutter");
  const [activeFlow, setActiveFlow] = useState<FlowType>("all");

  const currentInfo = INSPECTION_DATA[selectedKey] || INSPECTION_DATA.flutter;

  const isHighlighted = (key: string) => {
    if (activeFlow === "all") return true;
    return FLOW_MAPPINGS[activeFlow]?.includes(key);
  };

  return (
    <div className="min-h-screen bg-[#F4F6F3] text-slate-900">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200/90 shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="w-9 h-9 rounded-xl bg-[#EAF7EE] border border-[#C6F0DB] flex items-center justify-center text-[#009A60] shadow-2xs hover:bg-[#d8f2e2] transition-colors"
            >
              <Layers className="w-5 h-5" />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold tracking-wider text-[#009A60] uppercase px-2 py-0.5 rounded-full bg-[#EAF7EE] border border-[#C6F0DB]">
                  Architecture v2.4
                </span>
                <span className="text-xs text-slate-400 font-medium hidden sm:inline">
                  Enterprise Monorepo
                </span>
              </div>
              <h1 className="text-base sm:text-lg font-bold text-[#0F172A] tracking-tight">
                OpenClubOS System Architecture
              </h1>
            </div>
          </div>

          {/* Flow Selector Pills */}
          <div className="flex items-center gap-1.5 bg-[#f5faf6] border border-[#e1efe5] p-1 rounded-xl overflow-x-auto">
            {(
              [
                { id: "all", label: "All Systems" },
                { id: "scoring", label: "Live Scoring" },
                { id: "messaging", label: "Chat & DMs" },
                { id: "auth", label: "Auth & OTP" },
                { id: "finance", label: "Finance & Payouts" },
              ] as const
            ).map((flow) => {
              const isActive = activeFlow === flow.id;
              return (
                <button
                  key={flow.id}
                  onClick={() => setActiveFlow(flow.id)}
                  className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                    isActive
                      ? "bg-white text-[#0F172A] shadow-xs border border-[#e1efe5]"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {flow.label}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Main Diagram Canvas */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          
          {/* COLUMN 1: CLIENT APPLICATIONS & INGRESS (4 Cols) */}
          <div className="lg:col-span-4 space-y-6">
            
            {/* TIER 1: CLIENT APPLICATIONS */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[11px] font-bold tracking-[0.14em] text-[#64748B] uppercase">
                  1. Client Applications
                </h2>
                <span className="text-[10.5px] font-bold text-[#009A60] bg-[#EAF7EE] px-2 py-0.5 rounded-full border border-[#C6F0DB]">
                  Tier 1
                </span>
              </div>

              {/* Flutter Mobile App Card */}
              <div
                onClick={() => setSelectedKey("flutter")}
                className={`bg-white rounded-2xl border p-4 shadow-2xs cursor-pointer transition-all ${
                  selectedKey === "flutter"
                    ? "border-[#009A60] ring-2 ring-[#009A60]/20"
                    : "border-slate-200/90 hover:border-slate-300"
                } ${isHighlighted("flutter") ? "opacity-100" : "opacity-30 grayscale"}`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#EAF7EE] text-[#009A60] flex items-center justify-center shrink-0">
                    <Smartphone className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#0F172A]">Flutter Mobile App</div>
                    <div className="text-[12px] text-slate-500">iOS & Android (Golfer Hub)</div>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <span className="text-[10px] font-semibold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md">Dart</span>
                  <span className="text-[10px] font-semibold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md">Riverpod</span>
                  <span className="text-[10px] font-semibold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md">Socket.IO</span>
                  <span className="text-[10px] font-semibold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md">Hive</span>
                </div>
              </div>

              {/* Next.js Web Admin Card */}
              <div
                onClick={() => setSelectedKey("webadmin")}
                className={`bg-white rounded-2xl border p-4 shadow-2xs cursor-pointer transition-all ${
                  selectedKey === "webadmin"
                    ? "border-[#009A60] ring-2 ring-[#009A60]/20"
                    : "border-slate-200/90 hover:border-slate-300"
                } ${isHighlighted("webadmin") ? "opacity-100" : "opacity-30 grayscale"}`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                    <LayoutDashboard className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#0F172A]">Next.js Web Admin</div>
                    <div className="text-[12px] text-slate-500">Super & Organizer Portals</div>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <span className="text-[10px] font-semibold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md">Next.js 15</span>
                  <span className="text-[10px] font-semibold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md">Tailwind</span>
                  <span className="text-[10px] font-semibold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md">Shadcn UI</span>
                </div>
              </div>

              {/* Mobile Preview Simulator Card */}
              <div
                onClick={() => setSelectedKey("simulator")}
                className={`bg-white rounded-2xl border p-4 shadow-2xs cursor-pointer transition-all ${
                  selectedKey === "simulator"
                    ? "border-[#009A60] ring-2 ring-[#009A60]/20"
                    : "border-slate-200/90 hover:border-slate-300"
                } ${isHighlighted("simulator") ? "opacity-100" : "opacity-30 grayscale"}`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
                    <Activity className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#0F172A]">Device Simulator</div>
                    <div className="text-[12px] text-slate-500">Triple-Phone Sync Preview</div>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <span className="text-[10px] font-semibold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md">Virtual Keyboards</span>
                  <span className="text-[10px] font-semibold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md">Live Sockets</span>
                </div>
              </div>
            </div>

            {/* TIER 2: INGRESS & REVERSE PROXY */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[11px] font-bold tracking-[0.14em] text-[#64748B] uppercase">
                  2. Ingress & Routing
                </h2>
                <span className="text-[10.5px] font-bold text-[#009A60] bg-[#EAF7EE] px-2 py-0.5 rounded-full border border-[#C6F0DB]">
                  Tier 2
                </span>
              </div>

              <div
                onClick={() => setSelectedKey("nginx")}
                className={`bg-white rounded-2xl border p-4 shadow-2xs cursor-pointer transition-all ${
                  selectedKey === "nginx"
                    ? "border-[#009A60] ring-2 ring-[#009A60]/20"
                    : "border-slate-200/90 hover:border-slate-300"
                } ${isHighlighted("nginx") ? "opacity-100" : "opacity-30 grayscale"}`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                      <Zap className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-[#0F172A]">Nginx Proxy</div>
                      <div className="text-[12px] text-slate-500">Port 80 / 443 SSL</div>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                    INGRESS
                  </span>
                </div>
                <div className="mt-3 space-y-1.5 text-xs text-slate-600 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                  <div className="flex justify-between font-mono text-[11px]">
                    <span>/api/*</span>
                    <span className="text-[#009A60]">→ :3001 (Backend)</span>
                  </div>
                  <div className="flex justify-between font-mono text-[11px]">
                    <span>/socket.io/*</span>
                    <span className="text-[#009A60]">→ :3001 (WSS)</span>
                  </div>
                  <div className="flex justify-between font-mono text-[11px]">
                    <span>/*</span>
                    <span className="text-blue-600">→ :3000 (Web Admin)</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* COLUMN 2: APPLICATION & REAL-TIME ENGINE (4 Cols) */}
          <div className="lg:col-span-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[11px] font-bold tracking-[0.14em] text-[#64748B] uppercase">
                3. Application Engine (NestJS :3001)
              </h2>
              <span className="text-[10.5px] font-bold text-[#009A60] bg-[#EAF7EE] px-2 py-0.5 rounded-full border border-[#C6F0DB]">
                Tier 3
              </span>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs space-y-4">
              
              {/* Security Header */}
              <div>
                <div className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider mb-2 flex items-center justify-between">
                  <span>Guards & Security</span>
                  <span className="text-emerald-600 font-bold text-[10.5px]">JWT + RBAC</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5 text-center">
                  <div className="p-2 rounded-xl bg-[#f5faf6] border border-[#e1efe5]">
                    <div className="text-[11px] font-bold text-[#0F172A]">JwtStrategy</div>
                    <div className="text-[9.5px] text-slate-500">Bearer Auth</div>
                  </div>
                  <div className="p-2 rounded-xl bg-[#f5faf6] border border-[#e1efe5]">
                    <div className="text-[11px] font-bold text-[#0F172A]">RolesGuard</div>
                    <div className="text-[9.5px] text-slate-500">Super/Club</div>
                  </div>
                  <div className="p-2 rounded-xl bg-[#f5faf6] border border-[#e1efe5]">
                    <div className="text-[11px] font-bold text-[#0F172A]">ClubGuard</div>
                    <div className="text-[9.5px] text-slate-500">Multi-Tenant</div>
                  </div>
                </div>
              </div>

              {/* REST Modules */}
              <div>
                <div className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider mb-2">
                  HTTP / REST Modules
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div
                    onClick={() => setSelectedKey("tournaments")}
                    className={`p-2.5 rounded-xl border cursor-pointer transition-all ${
                      selectedKey === "tournaments" ? "bg-emerald-50/60 border-[#009A60]" : "bg-slate-50 border-slate-100"
                    } ${isHighlighted("tournaments") ? "opacity-100" : "opacity-30 grayscale"}`}
                  >
                    <div className="text-xs font-bold text-[#0F172A]">Tournaments</div>
                    <div className="text-[11px] text-slate-500">Rules & Pairings</div>
                  </div>
                  <div
                    onClick={() => setSelectedKey("scoring")}
                    className={`p-2.5 rounded-xl border cursor-pointer transition-all ${
                      selectedKey === "scoring" ? "bg-emerald-50/60 border-[#009A60]" : "bg-slate-50 border-slate-100"
                    } ${isHighlighted("scoring") ? "opacity-100" : "opacity-30 grayscale"}`}
                  >
                    <div className="text-xs font-bold text-[#0F172A]">Scoring Engine</div>
                    <div className="text-[11px] text-slate-500">Gross/Net/Stableford</div>
                  </div>
                  <div
                    onClick={() => setSelectedKey("friends")}
                    className={`p-2.5 rounded-xl border cursor-pointer transition-all ${
                      selectedKey === "friends" ? "bg-emerald-50/60 border-[#009A60]" : "bg-slate-50 border-slate-100"
                    } ${isHighlighted("friends") ? "opacity-100" : "opacity-30 grayscale"}`}
                  >
                    <div className="text-xs font-bold text-[#0F172A]">Friends & Social</div>
                    <div className="text-[11px] text-slate-500">DMs & Presence</div>
                  </div>
                  <div
                    onClick={() => setSelectedKey("finance")}
                    className={`p-2.5 rounded-xl border cursor-pointer transition-all ${
                      selectedKey === "finance" ? "bg-emerald-50/60 border-[#009A60]" : "bg-slate-50 border-slate-100"
                    } ${isHighlighted("finance") ? "opacity-100" : "opacity-30 grayscale"}`}
                  >
                    <div className="text-xs font-bold text-[#0F172A]">Finance & Payouts</div>
                    <div className="text-[11px] text-slate-500">Entry & Withdrawals</div>
                  </div>
                </div>
              </div>

              {/* WebSocket Gateways */}
              <div>
                <div className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider mb-2 flex items-center justify-between">
                  <span>Socket.IO Gateways</span>
                  <span className="text-purple-600 font-bold text-[10.5px]">Redis Clustered</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div
                    onClick={() => setSelectedKey("wsscoring")}
                    className={`p-2.5 rounded-xl border cursor-pointer transition-all ${
                      selectedKey === "wsscoring" ? "bg-purple-100/70 border-purple-500" : "bg-purple-50/70 border-purple-100"
                    } ${isHighlighted("wsscoring") ? "opacity-100" : "opacity-30 grayscale"}`}
                  >
                    <div className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-purple-500"></span>
                      Scoring Gateway
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">Live Leaderboard</div>
                  </div>
                  <div
                    onClick={() => setSelectedKey("wsfriends")}
                    className={`p-2.5 rounded-xl border cursor-pointer transition-all ${
                      selectedKey === "wsfriends" ? "bg-purple-100/70 border-purple-500" : "bg-purple-50/70 border-purple-100"
                    } ${isHighlighted("wsfriends") ? "opacity-100" : "opacity-30 grayscale"}`}
                  >
                    <div className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-purple-500"></span>
                      Friends Gateway
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">Deduplicated DMs</div>
                  </div>
                </div>
              </div>

              {/* BullMQ Workers */}
              <div
                onClick={() => setSelectedKey("bull")}
                className={`p-3 rounded-xl border cursor-pointer transition-all ${
                  selectedKey === "bull" ? "bg-amber-100/70 border-amber-500" : "bg-amber-50/70 border-amber-100"
                } ${isHighlighted("bull") ? "opacity-100" : "opacity-30 grayscale"}`}
              >
                <div className="flex items-center justify-between">
                  <div className="text-xs font-bold text-[#0F172A]">BullMQ Task Workers</div>
                  <span className="text-[10px] font-bold text-amber-800 bg-amber-200/60 px-2 py-0.5 rounded-md">
                    Async Jobs
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 mt-1">
                  Emails, score re-aggregations, payment webhooks
                </div>
              </div>
            </div>
          </div>

          {/* COLUMN 3: DATA TIER & EXTERNAL SERVICES (4 Cols) */}
          <div className="lg:col-span-4 space-y-6">
            
            {/* TIER 4: DATA PERSISTENCE & CACHING */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[11px] font-bold tracking-[0.14em] text-[#64748B] uppercase">
                  4. Data Tier & Caching
                </h2>
                <span className="text-[10.5px] font-bold text-[#009A60] bg-[#EAF7EE] px-2 py-0.5 rounded-full border border-[#C6F0DB]">
                  Tier 4
                </span>
              </div>

              {/* PostgreSQL Cluster */}
              <div
                onClick={() => setSelectedKey("postgres")}
                className={`bg-white rounded-2xl border p-4 shadow-2xs cursor-pointer transition-all ${
                  selectedKey === "postgres"
                    ? "border-[#009A60] ring-2 ring-[#009A60]/20"
                    : "border-slate-200/90 hover:border-slate-300"
                } ${isHighlighted("postgres") ? "opacity-100" : "opacity-30 grayscale"}`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-cyan-50 text-cyan-600 flex items-center justify-center shrink-0">
                    <Database className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-[#0F172A]">PostgreSQL 15 Cluster</div>
                    <div className="text-[12px] text-slate-500">Prisma ORM (@prisma/adapter-pg)</div>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
                    <div className="font-bold text-[#0F172A]">Primary (Write)</div>
                    <div className="text-[10.5px] text-slate-500">:5433 via PgBouncer :6432</div>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
                    <div className="font-bold text-[#0F172A]">Replica (Read)</div>
                    <div className="text-[10.5px] text-slate-500">:5434 Auto Replication</div>
                  </div>
                </div>
              </div>

              {/* Redis In-Memory */}
              <div
                onClick={() => setSelectedKey("redis")}
                className={`bg-white rounded-2xl border p-4 shadow-2xs cursor-pointer transition-all ${
                  selectedKey === "redis"
                    ? "border-[#009A60] ring-2 ring-[#009A60]/20"
                    : "border-slate-200/90 hover:border-slate-300"
                } ${isHighlighted("redis") ? "opacity-100" : "opacity-30 grayscale"}`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-red-50 text-red-600 flex items-center justify-center shrink-0">
                    <Cpu className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-[#0F172A]">Redis 7 In-Memory</div>
                    <div className="text-[12px] text-slate-500">Cache & Queue Infrastructure</div>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
                    <div className="font-bold text-[#0F172A]">Redis Cache</div>
                    <div className="text-[10.5px] text-slate-500">:6379 (LRU / Sockets)</div>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
                    <div className="font-bold text-[#0F172A]">Redis Queue</div>
                    <div className="text-[10.5px] text-slate-500">:6380 (AOF Durability)</div>
                  </div>
                </div>
              </div>
            </div>

            {/* TIER 5: EXTERNAL SERVICES */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[11px] font-bold tracking-[0.14em] text-[#64748B] uppercase">
                  5. External Integrations
                </h2>
                <span className="text-[10.5px] font-bold text-[#009A60] bg-[#EAF7EE] px-2 py-0.5 rounded-full border border-[#C6F0DB]">
                  Tier 5
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div
                  onClick={() => setSelectedKey("mail")}
                  className={`p-3 rounded-xl bg-white border shadow-2xs cursor-pointer transition-all ${
                    selectedKey === "mail" ? "border-[#009A60]" : "border-slate-200/90 hover:border-slate-300"
                  } ${isHighlighted("mail") ? "opacity-100" : "opacity-30 grayscale"}`}
                >
                  <div className="text-xs font-bold text-[#0F172A]">Resend / Mailpit</div>
                  <div className="text-[11px] text-slate-500">Email OTP & Receipts</div>
                </div>
                <div
                  onClick={() => setSelectedKey("sms")}
                  className={`p-3 rounded-xl bg-white border shadow-2xs cursor-pointer transition-all ${
                    selectedKey === "sms" ? "border-[#009A60]" : "border-slate-200/90 hover:border-slate-300"
                  } ${isHighlighted("sms") ? "opacity-100" : "opacity-30 grayscale"}`}
                >
                  <div className="text-xs font-bold text-[#0F172A]">Sendchamp SMS</div>
                  <div className="text-[11px] text-slate-500">Phone Verification</div>
                </div>
                <div
                  onClick={() => setSelectedKey("pay")}
                  className={`p-3 rounded-xl bg-white border shadow-2xs cursor-pointer transition-all ${
                    selectedKey === "pay" ? "border-[#009A60]" : "border-slate-200/90 hover:border-slate-300"
                  } ${isHighlighted("pay") ? "opacity-100" : "opacity-30 grayscale"}`}
                >
                  <div className="text-xs font-bold text-[#0F172A]">Paystack / Banks</div>
                  <div className="text-[11px] text-slate-500">Entry & Settlements</div>
                </div>
                <div
                  onClick={() => setSelectedKey("s3")}
                  className={`p-3 rounded-xl bg-white border shadow-2xs cursor-pointer transition-all ${
                    selectedKey === "s3" ? "border-[#009A60]" : "border-slate-200/90 hover:border-slate-300"
                  } ${isHighlighted("s3") ? "opacity-100" : "opacity-30 grayscale"}`}
                >
                  <div className="text-xs font-bold text-[#0F172A]">Cloud Storage / S3</div>
                  <div className="text-[11px] text-slate-500">Avatars & Course Maps</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* BOTTOM INSPECTOR PANEL */}
        <section className="bg-white rounded-2xl border border-[#C6F0DB] p-5 sm:p-6 shadow-2xs">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10.5px] font-bold text-[#009A60] bg-[#EAF7EE] px-2 py-0.5 rounded-full uppercase border border-[#C6F0DB]">
                  {currentInfo.badge}
                </span>
                <span className="text-xs text-slate-400 font-medium">
                  {currentInfo.tier}
                </span>
              </div>
              <h3 className="text-lg font-bold text-[#0F172A] mt-1">
                {currentInfo.title}
              </h3>
            </div>
            <button
              onClick={() => setActiveFlow("all")}
              className="text-xs font-semibold text-[#009A60] hover:underline cursor-pointer"
            >
              Reset to Full Topology
            </button>
          </div>

          <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="p-3.5 rounded-xl bg-[#f5faf6] border border-[#e1efe5]">
              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                Protocol & Ports
              </span>
              <div className="font-mono text-slate-900 text-sm font-semibold mt-1">
                {currentInfo.ports}
              </div>
              <div className="text-slate-500 text-[11.5px] mt-1">
                {currentInfo.tech}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#f5faf6] border border-[#e1efe5]">
              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                Architecture Role
              </span>
              <div className="text-slate-700 text-xs mt-1 leading-relaxed">
                {currentInfo.desc}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#f5faf6] border border-[#e1efe5]">
              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                Codebase Location
              </span>
              <div className="font-mono text-[#009A60] text-[11.5px] font-semibold mt-1 truncate">
                {currentInfo.path}
              </div>
              <div className="text-slate-500 text-[11px] mt-1">
                {currentInfo.extra}
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

