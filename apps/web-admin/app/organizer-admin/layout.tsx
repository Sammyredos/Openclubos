import { Sidebar } from "@/components/layout/sidebar";
import { TopNav } from "@/components/layout/top-nav";
import { LiveTickerStrip } from "@/components/layout/live-ticker-strip";

export default function OrganizerAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen bg-[#F4F7F5] overflow-hidden font-sans antialiased">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
        <LiveTickerStrip />
        <div className="flex-1 overflow-y-auto scrollbar-hide flex flex-col">
          <TopNav />
          <main className="px-6 lg:px-10 py-8 space-y-8 flex-1">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
