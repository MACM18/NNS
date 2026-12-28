"use client";

import { useState } from "react";
import { RefreshCw } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { LineDetailsTable } from "@/components/tables/enhanced-line-details-table";
import { AssigneeManagementModal } from "@/components/modals/assignee-management-modal";
import { useAuth } from "@/contexts/auth-context";
import { AuthWrapper } from "@/components/auth/auth-wrapper";
import { Button } from "@/components/ui/button";

export default function LineDetailsPage() {
  const { user, loading } = useAuth();
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [assigneeModalOpen, setAssigneeModalOpen] = useState(false);
  const [selectedLineId, setSelectedLineId] = useState<string | null>(null);
  const [refreshTrigger, setRefreshTrigger] = useState(0);


  if (loading) {
    return (
      <div className='flex items-center justify-center min-h-screen'>
        <div className='animate-spin rounded-full h-8 w-8 border-b-2 border-primary'></div>
      </div>
    );
  }

  if (!user) {
    return <AuthWrapper />;
  }

  const handleAssigneeSuccess = () => {
    setRefreshTrigger((previous) => previous + 1);
    setAssigneeModalOpen(false);
    setSelectedLineId(null);
  };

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

  const startYear = 2024;
  const currentYear = new Date().getFullYear();
  const years = Array.from(
    { length: currentYear + 4 - startYear + 1 },
    (_, i) => startYear + i
  );

  return (
    <div className='min-w-0 space-y-4 2xl:space-y-6'>
      {/* Page Header */}
      <div data-page-toolbar className='flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4'>
        <div>
          <h1 className='text-2xl sm:text-3xl font-bold'>Line Details</h1>
          <p className='text-muted-foreground'>
            Manage telecom line installations and track progress
          </p>
        </div>
        <div className='grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto'>
          <Button
            variant='outline'
            size='sm'
            onClick={() => setRefreshTrigger((previous) => previous + 1)}
            className='col-span-2 w-full sm:col-span-1 sm:w-auto'
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            Refresh
          </Button>
          <Select
            value={selectedMonth.toString()}
            onValueChange={(value) => setSelectedMonth(Number.parseInt(value))}
          >
            <SelectTrigger className='w-full sm:w-[140px]'>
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
            onValueChange={(value) => setSelectedYear(Number.parseInt(value))}
          >
            <SelectTrigger className='w-full sm:w-[100px]'>
              <SelectValue placeholder='Year' />
            </SelectTrigger>
            <SelectContent>
              {years.map((year) => (
                <SelectItem key={year} value={year.toString()}>
                  {year}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Line Details Table */}
      <Card>
        <CardHeader>
          <CardTitle>Line Details</CardTitle>
          <CardDescription>
            Detailed view of all telecom lines for{" "}
            {months.find((m) => m.value === selectedMonth)?.label}{" "}
            {selectedYear}
          </CardDescription>
        </CardHeader>
        <CardContent className='p-3 sm:p-5'>
          <div className='min-w-0'>
            <LineDetailsTable
              selectedMonth={selectedMonth}
              selectedYear={selectedYear}
              refreshTrigger={refreshTrigger}
              onAssigneeManage={(lineId) => {
                setSelectedLineId(lineId);
                setAssigneeModalOpen(true);
              }}
              onRefresh={() => setRefreshTrigger((prev) => prev + 1)}
            />
          </div>
        </CardContent>
      </Card>

      {/* Assignee Management Modal */}
      <AssigneeManagementModal
        open={assigneeModalOpen}
        onOpenChange={setAssigneeModalOpen}
        lineId={selectedLineId}
        onSuccess={handleAssigneeSuccess}
      />
    </div>
  );
}
