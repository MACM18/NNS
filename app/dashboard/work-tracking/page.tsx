"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useAuth } from "@/contexts/auth-context";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { Loader2, UserPlus } from "lucide-react";
import { ManageWorkersModal } from "@/components/modals/manage-workers-modal";
import { WorkTrackingHeader } from "@/components/work-tracking/work-tracking-header";
import { useDashboardHeaderMetrics } from "@/contexts/dashboard-header-context";
import type {
  WorkerOption,
  WorkAssignment as AssignmentInfo,
  LineWithAssignments as LineInfo,
  DayWorkView as DayInfo,
  WorkAssignmentsCalendar as CalendarResponse,
} from "@/types/workers";

const months = [
  { value: 1, label: "January" },
  { value: 2, label: "February" },
  { value: 3, label: "March" },
  { value: 4, label: "April" },
  { value: 5, label: "May" },
  { value: 6, label: "June" },
  { value: 7, label: "July" },
  { value: 8, label: "August" },
  { value: 9, label: "September" },
  { value: 10, label: "October" },
  { value: 11, label: "November" },
  { value: 12, label: "December" },
];

const yearOptions = (() => {
  const startYear = 2024;
  const currentYear = new Date().getFullYear();
  return Array.from(
    { length: currentYear + 4 - startYear + 1 },
    (_, i) => startYear + i
  );
})();

export default function WorkTrackingCalendarPage() {
  const router = useRouter();
  const { user, role, loading: authLoading } = useAuth();
  const today = useMemo(() => new Date(), []);
  const [selectedMonth, setSelectedMonth] = useState(today.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(today.getFullYear());
  const [data, setData] = useState<CalendarResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [activeDate, setActiveDate] = useState<string | null>(null);
  const [activeLineId, setActiveLineId] = useState<string | null>(null);
  // worker selection is handled via grid toggle, no separate state needed
  const [assignLoading, setAssignLoading] = useState(false);
  const [workersDialogOpen, setWorkersDialogOpen] = useState(false);
  const { toast } = useToast();

  const dayMap = useMemo(() => {
    const map = new Map<string, DayInfo>();
    data?.days.forEach((day) => {
      map.set(day.date, day);
    });
    return map;
  }, [data]);

  const workers = data?.workers ?? [];
  const lineCount = data?.days.reduce((total, day) => total + day.lines.length, 0) ?? 0;
  useDashboardHeaderMetrics(`work-tracking-${selectedMonth}-${selectedYear}`, [
    { label: "Lines", value: loading ? "—" : lineCount, icon: "rows" },
    { label: "Crew", value: loading ? "—" : workers.length, icon: "users" },
    { label: "Days", value: loading ? "—" : data?.days.filter((day) => day.lines.length > 0).length ?? 0, icon: "activity" },
  ]);

  const calendarDays = useMemo(() => {
    const monthStart = startOfMonth(new Date(selectedYear, selectedMonth - 1));
    const monthEnd = endOfMonth(monthStart);
    const calendarStart = startOfWeek(monthStart, { weekStartsOn: 1 });
    const calendarEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });
    return eachDayOfInterval({ start: calendarStart, end: calendarEnd });
  }, [selectedMonth, selectedYear]);

  const activeDay = activeDate ? dayMap.get(activeDate) : null;
  const linesForActiveDay = useMemo(() => activeDay?.lines ?? [], [activeDay]);

  // data loading helper (moved up so effects can safely reference it)
  async function fetchData(month: number, year: number) {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/work-assignments?month=${month}&year=${year}`,
      );
      const json = await res.json().catch(() => ({}));
      if (res.status === 401 || res.status === 403) {
        handleUnauthorized(res.status, json.error);
        return;
      }
      if (!res.ok) {
        throw new Error(json.error || "Failed to load work assignments");
      }
      setData(json);
    } catch (error: any) {
      toast({
        title: "Unable to load assignments",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }

  // Check authorization and redirect if needed
  useEffect(() => {
    if (!authLoading) {
      const normalizedRole = (role || "").toLowerCase();
      if (!normalizedRole || !["admin", "moderator"].includes(normalizedRole)) {
        router.replace("/");
      }
    }
  }, [role, authLoading, router]);

  useEffect(() => {
    fetchData(selectedMonth, selectedYear);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedMonth, selectedYear]);

  useEffect(() => {
    if (activeLineId) {
      const exists = linesForActiveDay.some((line) => line.id === activeLineId);
      if (!exists) {
        setActiveLineId(null);
      }
    } else if (dialogOpen && linesForActiveDay.length > 0) {
      setActiveLineId(linesForActiveDay[0].id);
    }
  }, [linesForActiveDay, activeLineId, dialogOpen]);

  // Early return if still loading or unauthorized
  if (authLoading) {
    return null;
  }

  const normalizedRole = (role || "").toLowerCase();
  if (!normalizedRole || !["admin", "moderator"].includes(normalizedRole)) {
    return null;
  }

  const isAdmin = normalizedRole === "admin";
  const canManageWorkers = ["admin", "moderator"].includes(normalizedRole);

  function handleUnauthorized(status: number, message?: string) {
    const description =
      message ||
      (status === 403
        ? "You need admin or moderator permissions to use work tracking."
        : "Please sign in again to continue.");

    toast({
      title: status === 403 ? "Access denied" : "Session expired",
      description,
      variant: "destructive",
    });

    if (status === 403) {
      router.replace("/");
      return;
    }

    if (!user) {
      const redirect = encodeURIComponent("/dashboard/work-tracking");
      router.replace(`/login?redirect=${redirect}`);
    }
  }

  const handleOpenDay = (date: Date, lineId?: string) => {
    const key = format(date, "yyyy-MM-dd");
    setActiveDate(key);
    setActiveLineId(lineId ?? null);
    setDialogOpen(true);
  };

  // toggle assignment for a worker on the currently active line/date
  const toggleWorkerAssignment = async (workerId: string) => {
    if (!activeDate || !activeLineId) return;

    // find existing assignment for this line & worker
    const assignment = linesForActiveDay
      .find((l) => l.id === activeLineId)
      ?.assignments.find((a) => a.worker_id === workerId);

    try {
      setAssignLoading(true);
      if (assignment) {
        // remove
        await handleRemove(assignment.id);
      } else {
        const res = await fetch("/api/work-assignments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            lineId: activeLineId,
            workerId,
            date: activeDate,
          }),
        });
        const json = await res.json().catch(() => ({}));
        if (res.status === 401 || res.status === 403) {
          handleUnauthorized(res.status, json.error);
          return;
        }
        if (!res.ok) {
          throw new Error(json.error || "Failed to assign worker");
        }
        toast({ title: "Worker assigned" });
      }
      // refresh
      await fetchData(selectedMonth, selectedYear);
    } catch (error: any) {
      toast({
        title: assignment ? "Removal failed" : "Assignment failed",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setAssignLoading(false);
    }
  };

  const handleRemove = async (assignmentId: string) => {
    try {
      const res = await fetch("/api/work-assignments", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assignmentId }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.status === 401 || res.status === 403) {
        handleUnauthorized(res.status, json.error);
        return;
      }
      if (!res.ok) {
        throw new Error(json.error || "Failed to remove assignment");
      }
      toast({ title: "Assignment removed" });
      await fetchData(selectedMonth, selectedYear);
    } catch (error: any) {
      toast({
        title: "Removal failed",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handleDialogChange = (open: boolean) => {
    setDialogOpen(open);
    if (!open) {
      setActiveLineId(null);
      setActiveDate(null);
    }
  };

  return (
    <div className='min-w-0 space-y-4 2xl:space-y-6'>
      <WorkTrackingHeader />

      <Card className='p-4 shadow-xs'>
        <div className='flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between'>
          <div>
            <h2 className='text-xl font-semibold'>Monthly overview</h2>
            <p className='text-sm text-muted-foreground'>
              Assign team members to the lines they worked on.
            </p>
          </div>
          <div className='flex w-full flex-wrap gap-2 sm:w-auto'>
            {canManageWorkers && (
              <Button
                variant='outline'
                onClick={() => setWorkersDialogOpen(true)}
              >
                <UserPlus className='h-4 w-4 mr-2' />
                Manage Workers
              </Button>
            )}
            <Select
              value={selectedMonth.toString()}
              onValueChange={(value) => setSelectedMonth(Number(value))}
            >
              <SelectTrigger className='w-[140px]'>
                <SelectValue placeholder='Month' />
              </SelectTrigger>
              <SelectContent>
                {months.map((month) => (
                  <SelectItem key={month.value} value={month.value.toString()}>
                    {month.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={selectedYear.toString()}
              onValueChange={(value) => setSelectedYear(Number(value))}
            >
              <SelectTrigger className='w-[120px]'>
                <SelectValue placeholder='Year' />
              </SelectTrigger>
              <SelectContent>
                {yearOptions.map((year) => (
                  <SelectItem key={year} value={year.toString()}>
                    {year}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              variant='outline'
              onClick={() => fetchData(selectedMonth, selectedYear)}
              disabled={loading}
            >
              {loading ? (
                <Loader2 className='h-4 w-4 animate-spin' />
              ) : (
                "Refresh"
              )}
            </Button>
          </div>
        </div>
      </Card>

      <div className='grid grid-cols-7 gap-px rounded-lg border border-border bg-border overflow-hidden text-sm'>
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
          <div key={day} className='bg-background py-2 text-center font-medium'>
            {day}
          </div>
        ))}
        {calendarDays.map((day) => {
          const key = format(day, "yyyy-MM-dd");
          const dayLines = dayMap.get(key)?.lines ?? [];
          const isCurrentMonth = isSameMonth(
            day,
            new Date(selectedYear, selectedMonth - 1),
          );
          return (
            <div
              key={key}
              className={cn(
                "min-w-0 min-h-[72px] sm:min-h-[120px] bg-background p-1 sm:p-2 border-border border-t",
                !isCurrentMonth && "bg-muted/40 text-muted-foreground",
                "cursor-pointer transition hover:bg-muted",
              )}
              onClick={() => handleOpenDay(day)}
            >
              <button
                type='button'
                className='flex min-h-16 w-full flex-col items-center justify-center gap-1 rounded text-xs sm:hidden'
                aria-label={`${format(day, "EEEE, d MMMM yyyy")}: ${dayLines.length} lines`}
                onClick={(event) => {
                  event.stopPropagation();
                  handleOpenDay(day);
                }}
              >
                <span className='font-semibold'>{format(day, "d")}</span>
                {dayLines.length > 0 && <span className='rounded-full bg-primary/10 px-1 text-[10px] text-primary'>{dayLines.length}</span>}
              </button>
              <div className='hidden sm:block'>
              <div className='flex items-center justify-between text-xs font-semibold mb-2'>
                <span>{format(day, "d")}</span>
                {dayLines.length > 0 && (
                  <Badge
                    variant='outline'
                    className='text-[10px] px-1 py-0 font-normal'
                  >
                    {dayLines.length} line{dayLines.length === 1 ? "" : "s"}
                  </Badge>
                )}
              </div>
              <div className='space-y-1'>
                {dayLines.slice(0, 3).map((line) => (
                  <button
                    key={line.id}
                    className='w-full rounded bg-muted px-2 py-1 text-left text-xs hover:bg-muted/70'
                    onClick={(event) => {
                      event.stopPropagation();
                      handleOpenDay(day, line.id);
                    }}
                  >
                    <div className='font-medium truncate'>
                      {line.telephone_no || line.customer_name || "Line"}
                    </div>
                    {line.assignments.length > 0 && (
                      <div className='text-[10px] text-muted-foreground truncate'>
                        {line.assignments
                          .map((assignment) => assignment.worker_name)
                          .join(", ")}
                      </div>
                    )}
                  </button>
                ))}
                {dayLines.length > 3 && (
                  <div className='text-[10px] text-muted-foreground'>
                    +{dayLines.length - 3} more
                  </div>
                )}
              </div>
              </div>
            </div>
          );
        })}
      </div>

      <Dialog open={dialogOpen} onOpenChange={handleDialogChange}>
        <DialogContent className='max-w-4xl'>
          <DialogHeader>
            <DialogTitle>
              {activeDate
                ? format(new Date(activeDate), "MMMM d, yyyy")
                : "Day details"}
            </DialogTitle>
            <DialogDescription>
              View lines scheduled for this day and assign the team members who
              worked on them.
            </DialogDescription>
          </DialogHeader>
          <div className='grid gap-4 md:grid-cols-[1fr_300px]'>
            <ScrollArea className='h-[420px] rounded border border-border p-3'>
              <div className='space-y-4'>
                {linesForActiveDay.length === 0 && (
                  <div className='text-sm text-muted-foreground'>
                    No lines scheduled for this date.
                  </div>
                )}
                {linesForActiveDay.map((line) => (
                  <div
                    key={line.id}
                    onClick={() => setActiveLineId(line.id)}
                    className={cn(
                      "rounded border border-border p-3 cursor-pointer transition hover:bg-muted/50",
                      activeLineId === line.id && "border-primary bg-primary/5",
                    )}
                  >
                    <div className='flex items-start justify-between gap-2'>
                      <div>
                        <h3 className='text-sm font-semibold'>
                          {line.telephone_no || line.customer_name || "Line"}
                        </h3>
                        <p className='text-xs text-muted-foreground'>
                          {line.address || "No address"}
                        </p>
                        {line.dp && (
                          <p className='text-xs text-muted-foreground'>
                            DP: {line.dp}
                          </p>
                        )}
                      </div>
                      {/* make the whole block clickable, remove separate manage button */}
                    </div>

                    <div className='mt-3 space-y-3'>
                      {/* Show assigned workers as circles */}
                      {line.assignments.length > 0 && (
                        <div className='flex flex-wrap gap-2'>
                          {line.assignments.map((assignment) => (
                            <div
                              key={assignment.id}
                              className='w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-semibold relative cursor-pointer hover:shadow-md transition-shadow group'
                              title={assignment.worker_name}
                            >
                              {assignment.worker_name?.[0] || "?"}
                              <div className='absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-2 py-1 bg-foreground text-background text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-10'>
                                {assignment.worker_name}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                      {line.assignments.length === 0 && (
                        <p className='text-xs text-muted-foreground italic'>
                          No workers assigned
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>

            <div className='h-[420px] rounded border border-dashed border-border p-4 flex flex-col gap-4'>
              <div>
                <h3 className='text-sm font-semibold'>Team Assignment</h3>
                <p className='text-xs text-muted-foreground'>
                  Click any technician card to toggle assignment
                </p>
                {activeLineId && (
                  <p className='text-xs font-medium mt-2 text-primary'>
                    {linesForActiveDay.find((l) => l.id === activeLineId)
                      ?.telephone_no ||
                      linesForActiveDay.find((l) => l.id === activeLineId)
                        ?.customer_name ||
                      "(unknown)"}
                  </p>
                )}
              </div>

              {/* Beautiful worker cards with full name, position, and centered tick */}
              <div className='grid grid-cols-1 gap-3 overflow-auto'>
                {workers.length === 0 ? (
                  <div className='text-xs text-muted-foreground italic text-center py-8'>
                    No technicians available
                  </div>
                ) : (
                  workers.map((worker) => {
                    const assigned =
                      activeLineId &&
                      linesForActiveDay
                        .find((l) => l.id === activeLineId)
                        ?.assignments.some((a) => a.worker_id === worker.id);
                    return (
                      <button
                        key={worker.id}
                        onClick={() => toggleWorkerAssignment(worker.id)}
                        disabled={assignLoading || !activeLineId}
                        className={cn(
                          "relative p-3 rounded-lg border-2 transition-all flex items-center justify-between group",
                          assigned
                            ? "bg-primary/10 border-primary shadow-md"
                            : "bg-background border-border hover:border-primary/50 hover:shadow-xs",
                          assignLoading && "opacity-50 cursor-wait",
                        )}
                      >
                        <div className='flex-1 text-left'>
                          <p className='text-sm font-semibold text-foreground'>
                            {worker.full_name || "Unnamed"}
                          </p>
                          {worker.role && (
                            <p className='text-xs text-muted-foreground capitalize'>
                              {worker.role}
                            </p>
                          )}
                        </div>

                        {/* Centered tick on the right */}
                        <div
                          className='w-6 h-6 rounded-full flex items-center justify-center ml-2 shrink-0'
                          style={{
                            backgroundColor: assigned
                              ? "currentColor"
                              : "transparent",
                            color: assigned ? "white" : "transparent",
                          }}
                        >
                          {assigned && (
                            <svg
                              xmlns='http://www.w3.org/2000/svg'
                              className='h-4 w-4'
                              fill='none'
                              viewBox='0 0 24 24'
                              stroke='currentColor'
                            >
                              <path
                                strokeLinecap='round'
                                strokeLinejoin='round'
                                strokeWidth={3}
                                d='M5 13l4 4L19 7'
                              />
                            </svg>
                          )}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Manage Workers Modal */}
      <ManageWorkersModal
        open={workersDialogOpen}
        onOpenChange={setWorkersDialogOpen}
        onWorkersUpdated={() => fetchData(selectedMonth, selectedYear)}
      />
    </div>
  );
}
