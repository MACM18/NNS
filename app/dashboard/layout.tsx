"use client";

import type { ReactNode } from "react";
import { SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { Header } from "@/components/layout/header";
import { MobileBottomNav } from "@/components/layout/mobile-bottom-nav";
import { PWAInitializer } from "@/components/pwa/pwa-initializer";
import { DashboardHeaderProvider } from "@/contexts/dashboard-header-context";

export default function DashboardSegmentLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <SidebarProvider>
      <AppSidebar />
      <div className='flex min-w-0 flex-1 flex-col min-h-screen'>
        <DashboardHeaderProvider>
          <Header />
          <main className='dashboard-viewport min-w-0 flex-1 w-full overflow-x-hidden p-2.5 pb-20 sm:p-3 lg:p-3 xl:p-4 2xl:p-4 lg:pb-4'>
            <div className='w-full min-w-0'>{children}</div>
          </main>
        </DashboardHeaderProvider>
      </div>
      <MobileBottomNav />
      <PWAInitializer />
    </SidebarProvider>
  );
}
