"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";

import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Search,
  ChevronDown,
  Eye,
  Users,
  MapPin,
  Zap,
  Trash2,
  Edit2,
  Columns,
  Phone,
  CalendarDays,
} from "lucide-react";

const COLUMNS = [
  { id: "telephone_no", label: "Line No." },
  { id: "name", label: "Customer" },
  { id: "dp", label: "DP" },
  { id: "total_cable", label: "Distance" },
  { id: "status", label: "Status" },
  { id: "assignees", label: "Assignees" },
  { id: "date", label: "Date" },
  { id: "actions", label: "Actions" },
];
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useNotification } from "@/contexts/notification-context";
import { useDashboardHeaderMetrics } from "@/contexts/dashboard-header-context";
import { useAuth } from "@/contexts/auth-context";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { EditTelephoneLineModal } from "@/components/modals/edit-telephone-line-modal";
import { TableSkeleton } from "@/components/skeletons/table-skeleton";

interface LineDetail {
  id: string;
  name: string;
  address: string;
  telephone_no: string;
  dp: string;
  date: string;
  status?: string;
  sheet_sync_status?: string | null;
  task_id?: string;
  // Use actual database column names
  power_dp: number;
  power_inbox: number;
  cable_start: number;
  cable_middle: number;
  cable_end: number;
  total_cable: number;
  wastage: number;
  internal_wire: number;
  casing: number;
  conduit: number;
  cat5: number;
  c_tie: number;
  c_clip: number;
  tag_tie: number;
  flexible: number;
  pole: number;
  pole_67: number;
  top_bolt: number;
  f1: number;
  g1: number;
  // Material quantities - add defaults for missing columns
  c_hook?: number;
  l_hook?: number;
  retainers?: number;
  nut_bolt?: number;
  u_clip?: number;
  concrete_nail?: number;
  roll_plug?: number;
  screw_nail?: number;
  socket?: number;
  bend?: number;
  rj11?: number;
  rj12?: number;
  rj45?: number;
  fiber_rosette?: number;
  s_rosette?: number;
  fac?: number;
  // Assignees
  assignees?: Array<{
    id: string;
    full_name: string;
    role: string;
  }>;
  created_at: string;
  completed: boolean;
  drum_number?: string;
  ont_serial?: string;
  voice_test_no?: string;
  stb_serial?: string;
}

interface LineDetailsTableProps {
  selectedMonth: number;
  selectedYear: number;
  refreshTrigger: number;
  onAssigneeManage: (lineId: string) => void;
  onRefresh: () => void;
}

type TelephoneLineModalPayload = {
  id: string;
  line_number: string;
  customer_name: string;
  customer_address: string;
  installation_date: string;
  status: "active" | "inactive" | "suspended";
  monthly_fee: number;
  notes?: string;
  drum_id?: string;
  cable_used?: number;
  cable_start?: number;
  cable_middle?: number;
  cable_end?: number;
};

export function LineDetailsTable({
  selectedMonth,
  selectedYear,
  refreshTrigger,
  onAssigneeManage,
  onRefresh,
}: LineDetailsTableProps) {
  const [data, setData] = useState<LineDetail[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "completed" | "in_progress" | "pending"
  >("all");
  const [sortField, setSortField] = useState<string>("date");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());
  const [completeDialogOpen, setCompleteDialogOpen] = useState(false);
  const [completingLineId, setCompletingLineId] = useState<string | null>(null);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedLine, setSelectedLine] = useState<LineDetail | null>(null);
  const [mobileDetailId, setMobileDetailId] = useState<string | null>(null);
  const [statusLoadingId, setStatusLoadingId] = useState<string | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [completeLoading, setCompleteLoading] = useState(false);

  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(
    new Set(COLUMNS.map((c) => c.id))
  );

  const toggleColumn = (id: string) => {
    const newVisible = new Set(visibleColumns);
    if (newVisible.has(id)) {
      newVisible.delete(id);
    } else {
      newVisible.add(id);
    }
    setVisibleColumns(newVisible);
  };

  const { addNotification } = useNotification();
  const { role } = useAuth();

  const toTelephoneLinePayload = useCallback(
    (line: LineDetail | null): TelephoneLineModalPayload | null => {
      if (!line) return null;
      return {
        id: line.id,
        line_number: line.telephone_no ?? "",
        customer_name: line.name ?? "",
        customer_address: line.address ?? "",
        installation_date: line.date ?? new Date().toISOString().split("T")[0],
        status: "active",
        monthly_fee: 0,
        drum_id: line.drum_number ?? undefined,
        cable_used: line.total_cable ?? 0,
        cable_start: line.cable_start ?? 0,
        cable_middle: line.cable_middle ?? 0,
        cable_end: line.cable_end ?? 0,
      };
    },
    []
  );

  const modalLine = useMemo(
    () => toTelephoneLinePayload(selectedLine),
    [selectedLine, toTelephoneLinePayload]
  );

  useEffect(() => {
    fetchData();
  }, [
    selectedMonth,
    selectedYear,
    refreshTrigger,
  ]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const response = await fetch(
        `/api/lines/enhanced?month=${selectedMonth}&year=${selectedYear}`
      );

      if (!response.ok) {
        throw new Error("Failed to fetch line details");
      }

      const result = await response.json();
      setData(result.data || []);
    } catch (error: any) {
      console.error("Fetch error:", error);
      addNotification({
        title: "Error",
        message: `Failed to fetch line details: ${error.message}`,
        type: "error",
        category: "system",
      });
    } finally {
      setLoading(false);
    }
  };

  const filteredData = useMemo(() => {
    const filtered = data
      .filter(
        (item) =>
          item.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          item.telephone_no?.includes(searchTerm) ||
          item.address?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          item.dp?.toLowerCase().includes(searchTerm.toLowerCase())
      )
      .filter((item) =>
        statusFilter === "all" ? true : item.status === statusFilter
      );

    return [...filtered].sort((a, b) => {
      if (sortField === "actions") return 0;

      if (sortField === "assignees") {
        const aCount = a.assignees?.length ?? 0;
        const bCount = b.assignees?.length ?? 0;
        return sortDirection === "asc" ? aCount - bCount : bCount - aCount;
      }

      const aVal = a[sortField as keyof LineDetail];
      const bVal = b[sortField as keyof LineDetail];

      if (aVal === undefined || aVal === null) return 1;
      if (bVal === undefined || bVal === null) return -1;

      if (typeof aVal === "string" && typeof bVal === "string") {
        return sortDirection === "asc"
          ? aVal.localeCompare(bVal)
          : bVal.localeCompare(aVal);
      }

      if (typeof aVal === "number" && typeof bVal === "number") {
        return sortDirection === "asc" ? aVal - bVal : bVal - aVal;
      }

      return sortDirection === "asc"
        ? String(aVal).localeCompare(String(bVal))
        : String(bVal).localeCompare(String(aVal));
    });
  }, [data, searchTerm, statusFilter, sortField, sortDirection]);

  const mobileDetailLine = filteredData.find((line) => line.id === mobileDetailId) ?? null;
  const completedCount = filteredData.filter((line) => line.status === "completed").length;
  useDashboardHeaderMetrics(`lines-${selectedMonth}-${selectedYear}`, [
    { label: "Lines", value: loading ? "—" : filteredData.length, icon: "rows" },
    { label: "Done", value: loading ? "—" : completedCount, icon: "check" },
    { label: "Open", value: loading ? "—" : Math.max(0, filteredData.length - completedCount), icon: "clock" },
  ]);

  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDirection("asc");
    }
  };

  const toggleRowExpansion = (id: string) => {
    const newExpanded = new Set(expandedRows);
    if (newExpanded.has(id)) {
      newExpanded.delete(id);
    } else {
      newExpanded.add(id);
    }
    setExpandedRows(newExpanded);
  };

  const getStatusBadge = (line: LineDetail) =>
    line.status === "completed" ? (
      <Badge className='bg-green-100 text-green-800 border-green-200'>
        Completed
      </Badge>
    ) : line.status === "in_progress" ? (
      <Badge className='border-blue-200 bg-blue-100 text-blue-800'>In Progress</Badge>
    ) : (
      <Badge className='bg-orange-100 text-orange-800 border-orange-200'>
        Pending
      </Badge>
    );

  const updateLineStatus = async (line: LineDetail, newStatus: string) => {
    setStatusLoadingId(line.id);
    setData((prev) => prev.map((item) => item.id === line.id ? { ...item, status: newStatus } : item));
    try {
      const response = await fetch(`/api/lines/${line.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error || "Failed to update status");
      }
      addNotification({ title: "Success", message: `Status updated to ${newStatus.replace("_", " ")}.`, type: "success", category: "system" });
      onRefresh();
    } catch (error: any) {
      addNotification({ title: "Error", message: error.message, type: "error", category: "system" });
      setData((prev) => prev.map((item) => item.id === line.id ? { ...item, status: line.status } : item));
    } finally {
      setStatusLoadingId(null);
    }
  };

  const isPowerHigh = (value: number) => value >= 30;

  const MaterialUsageCard = ({ line }: { line: LineDetail }) => (
    <Card>
      <CardHeader className='pb-3'>
        <CardTitle className='text-sm'>Material Usage</CardTitle>
      </CardHeader>
      <CardContent className='space-y-2'>
        <div className='grid grid-cols-4 gap-2 text-xs'>
          {[
            { label: "C Hook", value: line.c_hook },
            { label: "L Hook", value: line.l_hook },
            { label: "Retainers", value: line.retainers },
            { label: "Nut & Bolt", value: line.nut_bolt },
            { label: "U Clip", value: line.u_clip },
            { label: "Concrete Nail", value: line.concrete_nail },
            { label: "Roll Plug", value: line.roll_plug },
            { label: "Screw Nail", value: line.screw_nail },
            { label: "Socket", value: line.socket },
            { label: "Bend", value: line.bend },
            { label: "RJ11", value: line.rj11 },
            { label: "RJ12", value: line.rj12 },
            { label: "RJ45", value: line.rj45 },
            { label: "Fiber Rosette", value: line.fiber_rosette },
            { label: "S Rosette", value: line.s_rosette },
            { label: "FAC", value: line.fac },
            { label: "Drop Wire Cable", value: line.total_cable },
            { label: "Top Bolt", value: line.top_bolt },
            { label: "Internal Wire", value: line.internal_wire },
            { label: "Casing", value: line.casing },
            { label: "C Tie", value: line.c_tie },
            { label: "C Clip", value: line.c_clip },
            { label: "Conduit", value: line.conduit },
            { label: "Tag Tie", value: line.tag_tie },
            { label: "Flexible", value: line.flexible },
            { label: "Cat5", value: line.cat5 },
            { label: "Pole 67", value: line.pole_67 },
            { label: "Pole", value: line.pole },
          ]
            .filter((item) => (item.value ?? 0) > 0)
            .map((item) => (
              <div key={item.label} className='flex justify-between'>
                <span className='text-muted-foreground'>{item.label}:</span>
                <span className='font-medium'>{item.value}</span>
              </div>
            ))}
        </div>
      </CardContent>
    </Card>
  );

  const ExpandedRowContent = ({ line }: { line: LineDetail }) => (
    <div className='p-6 bg-muted/30 rounded-lg space-y-6'>
      <div className='grid grid-cols-1 md:grid-cols-3 gap-6'>
        {/* Technical Details */}
        <Card>
          <CardHeader className='pb-3'>
            <CardTitle className='text-sm flex items-center gap-2'>
              <Zap className='h-4 w-4' />
              Technical Details
            </CardTitle>
          </CardHeader>
          <CardContent className='space-y-2'>
            <div className='space-y-1 border-b pb-2'>
              <span className='text-sm text-muted-foreground'>Address:</span>
              <p className='break-words font-medium'>{line.address || "Not provided"}</p>
            </div>
            <div className='flex justify-between'>
              <span className='text-sm text-muted-foreground'>DP:</span>
              <Badge variant='outline'>{line.dp}</Badge>
            </div>
            <div className='flex justify-between'>
              <span className='text-sm text-muted-foreground'>Power (DP):</span>
              <span
                className={`font-medium ${isPowerHigh(line.power_dp) ? "text-red-600" : "text-green-600"
                  }`}
              >
                {line.power_dp ? Number(line.power_dp).toFixed(2) : "N/A"}
                {isPowerHigh(line.power_dp) && " ⚠️"}
              </span>
            </div>
            <div className='flex justify-between'>
              <span className='text-sm text-muted-foreground'>
                Power (Inbox):
              </span>
              <span
                className={`font-medium ${isPowerHigh(line.power_inbox)
                  ? "text-red-600"
                  : "text-green-600"
                  }`}
              >
                {line.power_inbox ? Number(line.power_inbox).toFixed(2) : "N/A"}
                {isPowerHigh(line.power_inbox) && " ⚠️"}
              </span>
            </div>
            <div className='flex justify-between'>
              <span className='text-sm text-muted-foreground'>Status:</span>
              {getStatusBadge(line)}
            </div>
            <div className='flex justify-between'>
              <span className='text-sm text-muted-foreground'>ONT Serial:</span>
              <span className='font-medium'>{line.ont_serial || "N/A"}</span>
            </div>
            <div className='flex justify-between'>
              <span className='text-sm text-muted-foreground'>
                Voice Test No:
              </span>
              <span className='font-medium'>{line.voice_test_no || "N/A"}</span>
            </div>
            <div className='flex justify-between'>
              <span className='text-sm text-muted-foreground'>STB Serial:</span>
              <span className='font-medium'>{line.stb_serial || "N/A"}</span>
            </div>
          </CardContent>
        </Card>

        {/* Cable Measurements */}
        <Card>
          <CardHeader className='pb-3'>
            <CardTitle className='text-sm flex items-center gap-2'>
              <MapPin className='h-4 w-4' />
              Cable Measurements
            </CardTitle>
          </CardHeader>
          <CardContent className='space-y-2'>
            <div className='grid grid-cols-3 gap-2 text-xs'>
              <div>
                <span className='text-muted-foreground'>Start:</span>
                <p className='font-medium'>
                  {Number(line.cable_start || 0).toFixed(2)}m
                </p>
              </div>
              <div>
                <span className='text-muted-foreground'>Middle:</span>
                <p className='font-medium'>
                  {Number(line.cable_middle || 0).toFixed(2)}m
                </p>
              </div>
              <div>
                <span className='text-muted-foreground'>End:</span>
                <p className='font-medium'>
                  {Number(line.cable_end || 0).toFixed(2)}m
                </p>
              </div>
            </div>
            <div className='border-t pt-2 space-y-1'>
              <div className='flex justify-between'>
                <span className='text-sm text-muted-foreground'>F1:</span>
                <span className='font-medium text-blue-600'>
                  {Number(line.f1 || 0).toFixed(2)}m
                </span>
              </div>
              <div className='flex justify-between'>
                <span className='text-sm text-muted-foreground'>G1:</span>
                <span className='font-medium text-blue-600'>
                  {Number(line.g1 || 0).toFixed(2)}m
                </span>
              </div>
              <div className='flex justify-between'>
                <span className='text-sm text-muted-foreground'>Total:</span>
                <span className='font-medium text-green-600'>
                  {Number(line.total_cable || 0).toFixed(2)}m
                </span>
              </div>
              <div className='flex justify-between'>
                <span className='text-sm text-muted-foreground'>Wastage:</span>
                <span className='font-medium text-orange-600'>
                  {Number(line.wastage || 0).toFixed(2)}m
                </span>
              </div>
              <div className='flex justify-between'>
                <span className='text-sm text-muted-foreground'>Drum No:</span>
                <span className='font-medium'>{line.drum_number || "N/A"}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Assignees */}
        <Card>
          <CardHeader className='pb-3'>
            <CardTitle className='text-sm flex items-center gap-2'>
              <Users className='h-4 w-4' />
              Assigned Team
            </CardTitle>
          </CardHeader>
          <CardContent className='space-y-2'>
            {line.assignees && line.assignees.length > 0 ? (
              <div className='space-y-2'>
                {line.assignees.map((assignee) => (
                  <div key={assignee.id} className='flex items-center gap-2'>
                    <Avatar className='h-6 w-6'>
                      <AvatarFallback className='text-xs'>
                        {assignee.full_name?.charAt(0) || "U"}
                      </AvatarFallback>
                    </Avatar>
                    <div className='flex-1 min-w-0'>
                      <p className='text-sm font-medium truncate'>
                        {assignee.full_name}
                      </p>
                      <p className='text-xs text-muted-foreground'>
                        {assignee.role}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className='text-sm text-muted-foreground'>No assignees</p>
            )}
            <Button
              size='sm'
              variant='outline'
              onClick={() => { setMobileDetailId(null); onAssigneeManage(line.id); }}
              className='w-full mt-2'
            >
              <Users className='h-3 w-3 mr-1' />
              Manage Team
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Material Usage - Collapsible */}
      <Collapsible>
        <CollapsibleTrigger asChild>
          <Button variant='outline' className='w-full'>
            <ChevronDown className='h-4 w-4 mr-2' />
            View Material Usage Details
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent className='mt-4'>
          <MaterialUsageCard line={line} />
        </CollapsibleContent>
      </Collapsible>

      <div className='text-xs text-muted-foreground'>
        Installation Date: {new Date(line.date).toLocaleDateString()} | Added:{" "}
        {new Date(line.created_at).toLocaleDateString()}
      </div>
    </div>
  );

  const handleCompleteLine = async (lineId: string) => {
    setCompletingLineId(lineId);
    setCompleteDialogOpen(true);
  };

  const confirmCompleteLine = async () => {
    if (!completingLineId) return;
    setCompleteLoading(true);
    try {
      const response = await fetch(`/api/lines/${completingLineId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          completed_date: new Date().toISOString(),
          status: "completed",
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to complete line");
      }

      addNotification({
        title: "Success",
        message: "Line marked as completed.",
        type: "success",
        category: "system",
      });
      setCompleteDialogOpen(false);
      setCompletingLineId(null);
      onRefresh();
    } catch (error: any) {
      addNotification({
        title: "Error",
        message: error.message,
        type: "error",
        category: "system",
      });
    } finally {
      setCompleteLoading(false);
    }
  };

  // Delete logic
  const handleDeleteLine = async (line: LineDetail) => {
    setSelectedLine(line);
    setDeleteDialogOpen(true);
  };
  const confirmDeleteLine = async () => {
    if (!selectedLine) return;
    setDeleteLoading(true);
    try {
      const response = await fetch(`/api/lines/${selectedLine.id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to delete line");
      }

      addNotification({
        title: "Deleted",
        message: "Line deleted successfully.",
        type: "success",
        category: "system",
      });
      setDeleteDialogOpen(false);
      setSelectedLine(null);
      onRefresh();
    } catch (error: any) {
      addNotification({
        title: "Error",
        message: error.message,
        type: "error",
        category: "system",
      });
    } finally {
      setDeleteLoading(false);
    }
  };

  // Edit logic
  const handleEditLine = (line: LineDetail) => {
    setSelectedLine(line);
    setEditModalOpen(true);
  };

  if (loading) {
    return <TableSkeleton columns={10} rows={8} />;
  }

  return (
    <div className='space-y-4'>
      {/* Search and Filter Controls */}
      <div className='grid grid-cols-2 gap-2 pt-1 sm:flex sm:flex-wrap sm:items-center sm:gap-3'>
        <div className='relative col-span-2 min-w-0 sm:flex-1'>
          <Search className='absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground' />
          <Input
            placeholder='Search by name, phone, address, or DP...'
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className='h-10 min-w-0 pl-10'
          />
        </div>
        <Select
          value={statusFilter}
          onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}
        >
          <SelectTrigger className='w-full sm:w-[150px]'>
            <SelectValue placeholder='Status' />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value='all'>All Status</SelectItem>
            <SelectItem value='pending'>Pending</SelectItem>
            <SelectItem value='in_progress'>In Progress</SelectItem>
            <SelectItem value='completed'>Completed</SelectItem>
          </SelectContent>
        </Select>
        <Select value={sortField} onValueChange={setSortField}>
          <SelectTrigger className='w-full sm:w-[180px]'>
            <SelectValue placeholder='Sort by' />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value='date'>Installation Date</SelectItem>
            <SelectItem value='name'>Customer Name</SelectItem>
            <SelectItem value='telephone_no'>Phone Number</SelectItem>
            <SelectItem value='dp'>DP</SelectItem>
            <SelectItem value='total_cable'>Cable Distance</SelectItem>
          </SelectContent>
        </Select>
        <Button
          variant='outline'
          className='w-full sm:w-auto'
          onClick={() =>
            setSortDirection(sortDirection === "asc" ? "desc" : "asc")
          }
        >
          {sortDirection === "asc" ? "↑" : "↓"}
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant='outline' className='hidden w-full lg:inline-flex lg:w-auto'>
              <Columns className='mr-2 h-4 w-4' />
              Columns
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align='end'>
            {COLUMNS.map((column) => (
              <DropdownMenuCheckboxItem
                key={column.id}
                className='capitalize'
                checked={visibleColumns.has(column.id)}
                onCheckedChange={() => toggleColumn(column.id)}
              >
                {column.label}
              </DropdownMenuCheckboxItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Results Count */}
      <div className='text-sm text-muted-foreground'>
        Showing {filteredData.length} of {data.length} lines
      </div>

      {/* Table */}
      <div className='space-y-2 lg:hidden'>
        {filteredData.map((line) => (
          <button key={line.id} type='button' onClick={() => setMobileDetailId(line.id)} className='w-full min-w-0 rounded-xl border bg-card p-3.5 text-left shadow-sm transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'>
            <div className='flex min-w-0 items-start justify-between gap-3'>
              <div className='min-w-0'>
                <span className='flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground'><Phone className='h-3 w-3' />Line</span>
                <p className='truncate text-base font-semibold tabular-nums'>{line.telephone_no}</p>
                <p className='mt-0.5 truncate text-sm text-muted-foreground'>{line.name || "Customer name not set"}</p>
                {line.sheet_sync_status && <p className='mt-1 text-[11px] text-muted-foreground'>Sheet: {line.sheet_sync_status === "review" ? "Needs review" : line.sheet_sync_status}</p>}
              </div>
              {getStatusBadge(line)}
            </div>
            <div className='mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-xs sm:grid-cols-4'>
              <div className='min-w-0'><span className='block text-muted-foreground'>DP</span><span className='block truncate font-medium'>{line.dp || "—"}</span></div>
              <div><span className='block text-muted-foreground'>Distance</span><span className='font-medium tabular-nums'>{Number(line.total_cable || 0).toFixed(2)} m</span></div>
              <div><span className='flex items-center gap-1 text-muted-foreground'><CalendarDays className='h-3 w-3' />Date</span><span className='font-medium'>{new Date(line.date).toLocaleDateString()}</span></div>
              <div className='min-w-0'><span className='block text-muted-foreground'>Workers</span><span className='block truncate font-medium'>{line.assignees?.length ? line.assignees.map((person) => person.full_name).join(", ") : "Unassigned"}</span></div>
            </div>
          </button>
        ))}
      </div>

      <div className='hidden overflow-x-auto rounded-lg border lg:block'>
        <Table>
          <TableHeader>
            <TableRow>
              {visibleColumns.has("telephone_no") && (
                <TableHead
                  className='cursor-pointer hover:bg-muted/50'
                  onClick={() => handleSort("telephone_no")}
                >
                  Line No.
                  {sortField === "telephone_no" && (
                    <ChevronDown
                      className={`inline ml-1 h-4 w-4 ${sortDirection === "asc" ? "rotate-180" : ""
                        }`}
                    />
                  )}
                </TableHead>
              )}
              {visibleColumns.has("name") && (
                <TableHead
                  className='cursor-pointer hover:bg-muted/50'
                  onClick={() => handleSort("name")}
                >
                  Customer
                  {sortField === "name" && (
                    <ChevronDown
                      className={`inline ml-1 h-4 w-4 ${sortDirection === "asc" ? "rotate-180" : ""
                        }`}
                    />
                  )}
                </TableHead>
              )}
              {visibleColumns.has("dp") && (
                <TableHead
                  className='cursor-pointer hover:bg-muted/50'
                  onClick={() => handleSort("dp")}
                >
                  DP
                  {sortField === "dp" && (
                    <ChevronDown
                      className={`inline ml-1 h-4 w-4 ${sortDirection === "asc" ? "rotate-180" : ""
                        }`}
                    />
                  )}
                </TableHead>
              )}
              {visibleColumns.has("total_cable") && (
                <TableHead
                  className='cursor-pointer hover:bg-muted/50'
                  onClick={() => handleSort("total_cable")}
                >
                  Distance
                  {sortField === "total_cable" && (
                    <ChevronDown
                      className={`inline ml-1 h-4 w-4 ${sortDirection === "asc" ? "rotate-180" : ""
                        }`}
                    />
                  )}
                </TableHead>
              )}
              {visibleColumns.has("status") && <TableHead>Status</TableHead>}
              {visibleColumns.has("assignees") && <TableHead>Assignees</TableHead>}
              {visibleColumns.has("date") && (
                <TableHead
                  className='cursor-pointer hover:bg-muted/50'
                  onClick={() => handleSort("date")}
                >
                  Date
                  {sortField === "date" && (
                    <ChevronDown
                      className={`inline ml-1 h-4 w-4 ${sortDirection === "asc" ? "rotate-180" : ""
                        }`}
                    />
                  )}
                </TableHead>
              )}
              {visibleColumns.has("actions") && <TableHead>Actions</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredData.map((line) => (
              <React.Fragment key={line.id}>
                <TableRow>
                  {visibleColumns.has("telephone_no") && (
                    <TableCell className='font-medium'>
                      {line.telephone_no}
                      {line.sheet_sync_status && <span className='block text-[10px] font-normal text-muted-foreground'>Sheet: {line.sheet_sync_status === "review" ? "Needs review" : line.sheet_sync_status}</span>}
                    </TableCell>
                  )}
                  {visibleColumns.has("name") && (
                    <TableCell>{line.name}</TableCell>
                  )}
                  {visibleColumns.has("dp") && (
                    <TableCell>
                      <Badge variant='outline' className='font-mono text-xs'>
                        {line.dp}
                      </Badge>
                    </TableCell>
                  )}
                  {visibleColumns.has("total_cable") && (
                    <TableCell>
                      <span className='font-medium'>
                        {Number(line.total_cable || 0).toFixed(2)}m
                      </span>
                    </TableCell>
                  )}
                  {visibleColumns.has("status") && (
                    <TableCell>
                      <div className='relative'>
                        <Select
                          value={
                            line.status === "in_progress"
                              ? "in_progress"
                              : line.status || "pending"
                          }
                          aria-label='Change status'
                          disabled={statusLoadingId === line.id}
                          onValueChange={(newStatus) => void updateLineStatus(line, newStatus)}
                        >
                          <SelectTrigger className='w-[130px]'>
                            <SelectValue />
                            {statusLoadingId === line.id && (
                              <span className='absolute right-2 top-1/2 -translate-y-1/2'>
                                <span className='animate-spin h-4 w-4 border-2 border-primary border-t-transparent rounded-full inline-block' />
                              </span>
                            )}
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value='pending'>Pending</SelectItem>
                            <SelectItem value='in_progress'>
                              In Progress
                            </SelectItem>
                            <SelectItem value='completed'>Completed</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </TableCell>
                  )}
                  {visibleColumns.has("assignees") && (
                    <TableCell>
                      <div className='flex -space-x-1'>
                        {line.assignees?.slice(0, 3).map((assignee) => (
                          <Avatar
                            key={assignee.id}
                            className='h-6 w-6 border-2 border-background'
                          >
                            <AvatarFallback className='text-xs'>
                              {assignee.full_name?.charAt(0) || "U"}
                            </AvatarFallback>
                          </Avatar>
                        ))}
                        {line.assignees && line.assignees.length > 3 && (
                          <div className='h-6 w-6 rounded-full bg-muted border-2 border-background flex items-center justify-center'>
                            <span className='text-xs'>
                              +{line.assignees.length - 3}
                            </span>
                          </div>
                        )}
                        {(!line.assignees || line.assignees.length === 0) && (
                          <span className='text-xs text-muted-foreground'>
                            None
                          </span>
                        )}
                      </div>
                    </TableCell>
                  )}
                  {visibleColumns.has("date") && (
                    <TableCell>
                      {new Date(line.date).toLocaleDateString()}
                    </TableCell>
                  )}
                  {visibleColumns.has("actions") && (
                    <TableCell>
                      <div className='flex gap-2'>
                        <Button
                          variant='ghost'
                          size='sm'
                          onClick={() => toggleRowExpansion(line.id)}
                        >
                          <Eye className='h-4 w-4' />
                        </Button>
                        {/* Edit button for admin/moderator only */}
                        {role && ["admin", "moderator"].includes(role) && (
                          <Button
                            variant='outline'
                            size='sm'
                            onClick={() => handleEditLine(line)}
                          >
                            <Edit2 className='h-4 w-4 mr-1' /> Edit
                          </Button>
                        )}
                        {/* Delete button for admin/moderator only */}
                        {role && ["admin", "moderator"].includes(role) && (
                          <Button
                            variant='destructive'
                            size='sm'
                            onClick={() => handleDeleteLine(line)}
                          >
                            <Trash2 className='h-4 w-4 mr-1' /> Delete
                          </Button>
                        )}
                        {/* Complete button for moderator/admin only, and only if not already completed */}
                        {role &&
                          ["admin", "moderator"].includes(role) &&
                          line.status !== "completed" && (
                            <Button
                              variant='outline'
                              size='sm'
                              onClick={() => handleCompleteLine(line.id)}
                            >
                              Complete
                            </Button>
                          )}
                      </div>
                    </TableCell>
                  )}
                </TableRow>
                {expandedRows.has(line.id) && (
                  <TableRow>
                    <TableCell colSpan={visibleColumns.size} className='p-0'>
                      <ExpandedRowContent line={line} />
                    </TableCell>
                  </TableRow>
                )}
              </React.Fragment>
            ))}
          </TableBody>
        </Table>
      </div>

      {filteredData.length === 0 && (
        <div className='text-center py-8'>
          <p className='text-muted-foreground'>
            No line details found matching your criteria.
          </p>
        </div>
      )}
      <Dialog open={Boolean(mobileDetailLine)} onOpenChange={(open) => { if (!open) setMobileDetailId(null); }}>
        <DialogContent className='max-h-[92dvh] w-[min(96vw,820px)] max-w-none overflow-y-auto rounded-2xl p-4 sm:p-6'>
          {mobileDetailLine && <>
            <DialogHeader>
              <DialogTitle className='flex min-w-0 flex-wrap items-center gap-2 pr-8'>
                <span className='truncate tabular-nums'>{mobileDetailLine.telephone_no}</span>
                {getStatusBadge(mobileDetailLine)}
              </DialogTitle>
            </DialogHeader>
            <div className='flex flex-wrap items-center gap-2 border-b pb-4'>
              <Select
                value={mobileDetailLine.status === "in_progress" ? "in_progress" : mobileDetailLine.status || "pending"}
                onValueChange={(value) => void updateLineStatus(mobileDetailLine, value)}
                disabled={statusLoadingId === mobileDetailLine.id}
              >
                <SelectTrigger className='w-full sm:w-[180px]' aria-label='Change line status'><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value='pending'>Pending</SelectItem><SelectItem value='in_progress'>In Progress</SelectItem><SelectItem value='completed'>Completed</SelectItem></SelectContent>
              </Select>
              {role && ["admin", "moderator"].includes(role) && <>
                <Button variant='outline' onClick={() => { const line = mobileDetailLine; setMobileDetailId(null); handleEditLine(line); }}><Edit2 className='mr-2 h-4 w-4' />Edit</Button>
                <Button variant='outline' onClick={() => { const line = mobileDetailLine; setMobileDetailId(null); void handleDeleteLine(line); }}><Trash2 className='mr-2 h-4 w-4' />Delete</Button>
                {mobileDetailLine.status !== "completed" && <Button onClick={() => { const id = mobileDetailLine.id; setMobileDetailId(null); void handleCompleteLine(id); }}>Complete</Button>}
              </>}
            </div>
            <ExpandedRowContent line={mobileDetailLine} />
          </>}
        </DialogContent>
      </Dialog>
      {/* Complete Confirmation Dialog */}
      <Dialog open={completeDialogOpen} onOpenChange={setCompleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Mark Line as Completed?</DialogTitle>
          </DialogHeader>
          <p>
            Are you sure you want to mark this line as completed? This action
            cannot be undone.
          </p>
          <DialogFooter>
            <Button
              variant='outline'
              onClick={() => setCompleteDialogOpen(false)}
              disabled={completeLoading}
            >
              Cancel
            </Button>
            <Button
              type='button'
              onClick={confirmCompleteLine}
              disabled={completeLoading}
              className='gap-2'
            >
              {completeLoading ? (
                <>
                  <div className='h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent' />
                  Completing...
                </>
              ) : (
                "Confirm"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Modal */}
      <EditTelephoneLineModal
        isOpen={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        onSuccess={() => {
          onRefresh();
          setEditModalOpen(false);
        }}
        line={modalLine}
      />
      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Line?</DialogTitle>
          </DialogHeader>
          <p>
            Are you sure you want to delete this line? This action cannot be
            undone.
          </p>
          <DialogFooter>
            <Button
              variant='outline'
              onClick={() => setDeleteDialogOpen(false)}
              disabled={deleteLoading}
            >
              Cancel
            </Button>
            <Button
              type='button'
              variant='destructive'
              onClick={confirmDeleteLine}
              disabled={deleteLoading}
              className='gap-2'
            >
              {deleteLoading ? (
                <>
                  <div className='h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent' />
                  Deleting...
                </>
              ) : (
                "Delete"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
