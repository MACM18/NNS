"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/auth-context";
import { usePageVisibility } from "@/hooks/use-page-visibility";
import { Button } from "@/components/ui/button";
import {
  Plus,
  RefreshCw,
  Cable,
  CheckCircle,
  Clock,
  TrendingUp,
  Activity,
} from "lucide-react";
import { AddTelephoneLineModal } from "@/components/modals/add-telephone-line-modal";
import { MonthYearPicker } from "@/components/ui/month-year-picker";
import { useDataCache } from "@/contexts/data-cache-context";
import { DashboardSkeleton } from "@/components/skeletons/dashboard-skeleton";

// Import new premium dashboard components
import { KpiCard } from "@/components/dashboard/kpi-card";
import { RevenueChart } from "@/components/dashboard/revenue-chart";
import { StatusDonut } from "@/components/dashboard/status-donut";
import { TopWorkersChart } from "@/components/dashboard/top-workers-chart";
import { ActivityFeed } from "@/components/dashboard/activity-feed";
import { QuickActions } from "@/components/dashboard/quick-actions";
import { ActiveDrums } from "@/components/dashboard/active-drums";
import { SystemAlerts } from "@/components/dashboard/system-alerts";

interface DashboardStats {
  totalLines: number;
  completed?: number;
  inProgress?: number;
  pending?: number;
  monthlyRevenue: number;
  lineChange: number;
  completedChange?: number;
  inProgressChange?: number;
  pendingChange?: number;
  revenueChange: number;
  revenueTrend?: { month: string; revenue: number; cable_used?: number }[];
  topWorkers?: { name: string; lines: number }[];
  drumStats?: {
    activeDrumsCount: number;
    totalRemainingCable: number;
    lowStockDrumsCount: number;
  };
  invoiceStats?: {
    unpaidInvoicesCount: number;
  };
  activeDrums?: {
    id: string;
    drum_number: string;
    cable_type: string;
    initial_quantity: number;
    current_quantity: number;
  }[];
}

interface RecentActivity {
  id: string;
  action: string;
  location: string;
  time: string;
  status: string;
  created_at: string;
}

export default function Dashboard() {
  const { user, loading } = useAuth();
  const [openTelephoneLineModal, setOpenTelephoneLineModal] = useState(false);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const { cache, updateCache } = useDataCache();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const router = useRouter();

  const stats: DashboardStats = cache.dashboard?.stats || {
    totalLines: 0,
    completed: 0,
    inProgress: 0,
    pending: 0,
    monthlyRevenue: 0,
    lineChange: 0,
    completedChange: 0,
    inProgressChange: 0,
    pendingChange: 0,
    revenueChange: 0,
    revenueTrend: [],
    topWorkers: [],
  };

  const totalLines = stats.totalLines ?? 0;
  const completedLines = stats.completed ?? 0;
  const inProgressLines = stats.inProgress ?? 0;
  const pendingLines = stats.pending ?? 0;
  const monthlyRevenueValue = stats.monthlyRevenue ?? 0;
  const revenueTrend = stats.revenueTrend || [];
  const topWorkers = stats.topWorkers || [];
  
  const activeDrumsList = stats.activeDrums || [];
  const drumStats = stats.drumStats || { activeDrumsCount: 0, totalRemainingCable: 0, lowStockDrumsCount: 0 };
  const invoiceStats = stats.invoiceStats || { unpaidInvoicesCount: 0 };

  const statusBreakdown = {
    completed: completedLines,
    inProgress: inProgressLines,
    pending: pendingLines,
  };

  const recentActivities: RecentActivity[] = cache.dashboard?.activities || [];

  // Redirect unauthenticated users
  useEffect(() => {
    if (!loading && !user) {
      router.push("/auth");
    }
  }, [user, loading, router]);

  // Fetch when month changes or cache invalid
  useEffect(() => {
    if (!user) return;
    const lastUpdated = cache.dashboard?.lastUpdated as Date | undefined;
    const cachedMonth = lastUpdated
      ? `${lastUpdated.getFullYear()}-${(lastUpdated.getMonth() + 1)
          .toString()
          .padStart(2, "0")}`
      : null;
    const selectedMonthKey = `${selectedDate.getFullYear()}-${(
      selectedDate.getMonth() + 1
    )
      .toString()
      .padStart(2, "0")}`;
    if (cachedMonth !== selectedMonthKey) {
      fetchDashboardData();
    }
  }, [user, selectedDate]);

  // Refresh when page becomes visible again
  usePageVisibility(() => {
    if (user) fetchDashboardData();
  }, [user]);

  // Early return during redirect
  if (!user && !loading) return null;

  const fetchDashboardData = async () => {
    setIsRefreshing(true);
    try {
      const currentMonth = selectedDate.getMonth() + 1;
      const currentYear = selectedDate.getFullYear();

      const response = await fetch(
        `/api/dashboard/stats?month=${currentMonth}&year=${currentYear}`,
      );

      if (!response.ok) {
        throw new Error("Failed to fetch dashboard data");
      }

      const result = await response.json();
      const { stats, activities } = result.data;

      // Format activities with time ago
      const formattedActivities: RecentActivity[] = activities.map(
        (activity: any) => ({
          ...activity,
          time: formatTimeAgo(activity.created_at),
        }),
      );

      updateCache("dashboard", {
        stats,
        activities: formattedActivities,
        lastUpdated: new Date(),
      });
    } catch (error) {
      console.error("Error fetching dashboard data:", error);
    } finally {
      setIsRefreshing(false);
    }
  };

  const formatTimeAgo = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInHours = Math.floor(
      (now.getTime() - date.getTime()) / (1000 * 60 * 60),
    );
    if (diffInHours < 1) return "Less than an hour ago";
    if (diffInHours < 24) return `${diffInHours} hours ago`;
    const diffInDays = Math.floor(diffInHours / 24);
    return `${diffInDays} days ago`;
  };

  const formatCompactCurrency = (amount: number) =>
    `Rs ${new Intl.NumberFormat("en-LK", {
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(amount)}`;

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-LK", {
      style: "currency",
      currency: "LKR",
      minimumFractionDigits: 0,
    }).format(amount);
  };

  const completionRate =
    totalLines > 0 ? Math.round((completedLines / totalLines) * 100) : 0;

  return (
    <div className="min-w-0 space-y-3.5 2xl:space-y-4">
      {loading ? (
        <DashboardSkeleton />
      ) : (
        <>
          <header className="flex min-w-0 flex-col gap-2.5 border-b border-border/60 pb-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <p className="mb-0.5 text-[10px] font-bold uppercase tracking-[0.18em] text-primary">NNS Enterprise · Overview</p>
              <h1 className="text-xl font-extrabold leading-tight tracking-tight sm:text-2xl">
                Operations dashboard
              </h1>
              <p className="mt-1 text-xs text-muted-foreground">
                Monthly performance, field activity, and stock at a glance
              </p>
            </div>
            <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center">
              <MonthYearPicker
                date={selectedDate}
                onDateChange={setSelectedDate}
                className="h-8 w-full text-xs sm:w-[155px]"
              />
              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={fetchDashboardData}
                  disabled={isRefreshing}
                  className="h-8 flex-1 px-2.5 text-xs sm:flex-none"
                >
                  <RefreshCw
                    className={`mr-1.5 h-3.5 w-3.5 ${
                      isRefreshing ? "animate-spin" : ""
                    }`}
                  />
                  Refresh
                </Button>
                <Button
                  onClick={() => setOpenTelephoneLineModal(true)}
                  className="glass-button h-8 flex-1 px-2.5 text-xs sm:flex-none"
                >
                  <Plus className="mr-1.5 h-3.5 w-3.5" />
                  Add Line
                </Button>
              </div>
            </div>
          </header>

          <section aria-label="Monthly key figures" className="grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
            <KpiCard
              title="Total Lines"
              value={totalLines.toLocaleString()}
              icon={Activity}
              color="blue"
              subtitle="Recorded this month"
              isLoading={isRefreshing}
              delay={0}
            />
            <KpiCard
              title="Completed"
              value={completedLines.toLocaleString()}
              icon={CheckCircle}
              color="green"
              ringValue={completionRate}
              subtitle="Fiber lines done"
              isLoading={isRefreshing}
              delay={40}
            />
            <KpiCard
              title="Install Queue"
              value={(pendingLines + inProgressLines).toLocaleString()}
              icon={Clock}
              color="amber"
              subtitle={`${pendingLines} pending · ${inProgressLines} active`}
              isLoading={isRefreshing}
              delay={80}
            />
            <KpiCard
              title="Cable Inventory"
              value={`${Math.round(drumStats.totalRemainingCable).toLocaleString()}m`}
              icon={Cable}
              color="blue"
              subtitle={`${drumStats.activeDrumsCount} active drums`}
              isLoading={isRefreshing}
              delay={120}
            />
            <KpiCard
              title="Monthly Revenue"
              value={formatCompactCurrency(monthlyRevenueValue)}
              fullValue={formatCurrency(monthlyRevenueValue)}
              change={stats.revenueChange}
              icon={TrendingUp}
              color="purple"
              subtitle="90% invoice A estimate"
              isLoading={isRefreshing}
              delay={160}
            />
          </section>

          <section aria-label="Performance and status" className="grid min-w-0 grid-cols-1 gap-3 xl:grid-cols-12">
            <div className="min-w-0 xl:col-span-8">
              <RevenueChart data={revenueTrend} isLoading={isRefreshing} />
            </div>
            <div className="min-w-0 xl:col-span-4">
              <StatusDonut data={statusBreakdown} isLoading={isRefreshing} />
            </div>
          </section>

          <section aria-label="Field operations" className="grid min-w-0 grid-cols-1 gap-3 xl:grid-cols-12">
            <div className="min-w-0 xl:col-span-5">
              <ActiveDrums data={activeDrumsList} isLoading={isRefreshing} />
            </div>
            <div className="min-w-0 xl:col-span-7">
              <ActivityFeed activities={recentActivities} isLoading={isRefreshing} />
            </div>
          </section>

          <section aria-label="Team and attention items" className="grid min-w-0 grid-cols-1 gap-3 xl:grid-cols-12">
            <div className="min-w-0 xl:col-span-5">
              <TopWorkersChart data={topWorkers} isLoading={isRefreshing} />
            </div>
            <div className="min-w-0 xl:col-span-4">
              <SystemAlerts
                drumStats={drumStats}
                invoiceStats={invoiceStats}
                isLoading={isRefreshing}
              />
            </div>

            <div className="min-w-0 xl:col-span-3">
              <QuickActions />
            </div>
          </section>
        </>
      )}
      <AddTelephoneLineModal
        open={openTelephoneLineModal}
        onOpenChange={setOpenTelephoneLineModal}
        onSuccess={() => {
          setOpenTelephoneLineModal(false);
          fetchDashboardData();
        }}
      />
    </div>
  );
}
