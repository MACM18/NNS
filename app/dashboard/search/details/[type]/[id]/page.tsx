import React from "react";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { computeCableMeasurements } from "@/lib/db";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Phone,
  CheckCircle,
  Package,
  Calendar,
  MapPin,
  User,
  Info,
  Clock,
  Tag,
  ClipboardList,
  DollarSignIcon,
  Warehouse,
  Ruler,
  FileText,
} from "lucide-react";
import { format } from "date-fns";

interface SearchDetailsPageProps {
  params: {
    type: "line" | "task" | "invoice" | "inventory";
    id: string;
  };
}

export default async function SearchDetailsPage({ params }: { params: Promise<{ type: string; id: string }> }) {
  const session = await auth();
  if (!session?.user) notFound();
  const { type, id } = await params;

  let data: any = null;
  let title = "";
  let subtitle = "";
  let details: {
    label: string;
    value: React.ReactNode;
    icon?: React.ReactNode;
  }[] = [];
  let badgeColor = "";

  try {
    switch (type) {
      case "line": {
        const line = await prisma.lineDetails.findUnique({
          where: { id },
          include: {
            workAssignments: { include: { worker: { select: { id: true, fullName: true } } }, orderBy: { createdAt: "asc" } },
            lineAssignees: { include: { user: { select: { id: true, fullName: true } } } },
          },
        });
        if (!line) notFound();
        data = line;
        const telephone = line.telephoneNo
          ? String(line.telephoneNo)
          : "Unknown";
        const customerName = line.name ? String(line.name) : "Unknown customer";
        const address = line.address ? String(line.address) : "N/A";
        const dp = line.dp ? String(line.dp) : "N/A";
        const cable = computeCableMeasurements(Number(line.cableStart), Number(line.cableMiddle), Number(line.cableEnd));
        const installedDate = line.date ? new Date(String(line.date)) : null;
        const createdAt = line.createdAt
          ? new Date(String(line.createdAt))
          : null;

        title = `Line: ${telephone}`;
        subtitle = customerName;
        badgeColor = "bg-blue-100 text-blue-800";
        details = [
          {
            label: "Customer Name",
            value: customerName,
            icon: <User className='h-4 w-4' />,
          },
          {
            label: "Telephone No",
            value: telephone,
            icon: <Phone className='h-4 w-4' />,
          },
          {
            label: "Address",
            value: address,
            icon: <MapPin className='h-4 w-4' />,
          },
          {
            label: "DP",
            value: dp,
            icon: <Tag className='h-4 w-4' />,
          },
          {
            label: "F1 cable (m)", value: `${cable.f1.toFixed(2)} m`, icon: <Ruler className='h-4 w-4' />,
          },
          { label: "G1 cable (m)", value: `${cable.g1.toFixed(2)} m`, icon: <Ruler className='h-4 w-4' /> },
          { label: "Total cable (m)", value: `${cable.totalCable.toFixed(2)} m`,
            icon: <Ruler className='h-4 w-4' />,
          },
          { label: "Cable readings", value: `Start ${Number(line.cableStart).toFixed(2)} · Middle ${Number(line.cableMiddle).toFixed(2)} · End ${Number(line.cableEnd).toFixed(2)}`, icon: <Ruler className='h-4 w-4' /> },
          { label: "Power readings", value: `DP ${line.powerDp == null ? "N/A" : Number(line.powerDp).toFixed(2)} · Inbox ${line.powerInbox == null ? "N/A" : Number(line.powerInbox).toFixed(2)}`, icon: <Info className='h-4 w-4' /> },
          {
            label: "Status",
            value: (
              <Badge
                variant='secondary'
                className={
                  line.status === "completed"
                    ? "bg-green-100 text-green-800"
                    : "bg-red-100 text-red-800"
                }
              >
                {line.status === "completed"
                  ? "Completed"
                  : line.status || "Pending"}
              </Badge>
            ),
            icon: <Info className='h-4 w-4' />,
          },
          {
            label: "Date Installed",
            value: installedDate ? format(installedDate, "PPP") : "N/A",
            icon: <Calendar className='h-4 w-4' />,
          },
          {
            label: "Created At",
            value: createdAt ? format(createdAt, "PPP p") : "N/A",
            icon: <Clock className='h-4 w-4' />,
          },
          { label: "Devices", value: [line.ont ? `ONT ${line.ont}` : null, line.stb ? `STB ${line.stb}` : null, line.voiceTestNo ? `Voice ${line.voiceTestNo}` : null].filter(Boolean).join(" · ") || "N/A", icon: <Package className='h-4 w-4' /> },
          { label: "Assigned team", value: [...(line.workAssignments || []).map((assignment: any) => assignment.worker?.fullName), ...(line.lineAssignees || []).map((assignment: any) => assignment.user?.fullName)].filter(Boolean).filter((name: string, index: number, names: string[]) => names.indexOf(name) === index).join(", ") || "No team assigned", icon: <User className='h-4 w-4' /> },
        ];
        break;
      }
      case "task": {
        const task = await prisma.task.findUnique({ where: { id } });
        if (!task) notFound();
        data = task;
        const customerName = task.customerName
          ? String(task.customerName)
          : "Unknown customer";
        const telephone = task.telephoneNo ? String(task.telephoneNo) : "N/A";
        const contactNo = task.contactNo ? String(task.contactNo) : "N/A";
        const address = task.address ? String(task.address) : "N/A";
        const dp = task.dp ? String(task.dp) : "N/A";
        const status = task.status ? String(task.status) : "pending";
        const connectionType = task.connectionTypeNew
          ? String(task.connectionTypeNew)
          : "N/A";
        const connectionServices =
          Array.isArray(task.connectionServices) &&
          task.connectionServices.length > 0
            ? task.connectionServices.join(", ")
            : "None";
        const taskDateValue = task.taskDate
          ? new Date(String(task.taskDate))
          : null;
        const createdAt = task.createdAt
          ? new Date(String(task.createdAt))
          : null;
        const notes = task.notes ? String(task.notes) : "No notes";

        title = `Task: ${customerName}`;
        subtitle =
          [task.telephoneNo ? telephone : null, task.address ? address : null]
            .filter(Boolean)
            .join(" • ") || "No contact information";
        badgeColor = "bg-green-100 text-green-800";
        details = [
          {
            label: "Customer Name",
            value: customerName,
            icon: <User className='h-4 w-4' />,
          },
          {
            label: "Telephone No",
            value: telephone,
            icon: <Phone className='h-4 w-4' />,
          },
          {
            label: "Contact No",
            value: contactNo,
            icon: <Phone className='h-4 w-4' />,
          },
          {
            label: "Address",
            value: address,
            icon: <MapPin className='h-4 w-4' />,
          },
          { label: "DP", value: dp, icon: <Tag className='h-4 w-4' /> },
          {
            label: "Connection Type",
            value: connectionType,
            icon: <CheckCircle className='h-4 w-4' />,
          },
          {
            label: "Connection Services",
            value: connectionServices,
            icon: <ClipboardList className='h-4 w-4' />,
          },
          {
            label: "Status",
            value: <Badge variant='secondary'>{status}</Badge>,
            icon: <Info className='h-4 w-4' />,
          },
          {
            label: "Task Date",
            value: taskDateValue ? format(taskDateValue, "PPP") : "N/A",
            icon: <Calendar className='h-4 w-4' />,
          },
          {
            label: "Created At",
            value: createdAt ? format(createdAt, "PPP p") : "N/A",
            icon: <Clock className='h-4 w-4' />,
          },
          {
            label: "Notes",
            value: notes,
            icon: <ClipboardList className='h-4 w-4' />,
          },
        ];
        break;
      }
      case "invoice": {
        const invoice = await prisma.generatedInvoice.findUnique({
          where: { id },
        });
        if (!invoice) notFound();
        data = invoice;
        const invoiceNumber = invoice.invoiceNumber
          ? String(invoice.invoiceNumber)
          : id;
        const customerName = "Invoice";
        const telephone = "N/A";
        const totalAmount = invoice.totalAmount
          ? Number(invoice.totalAmount)
          : null;
        const invoiceType = invoice.invoiceType
          ? String(invoice.invoiceType)
          : "N/A";
        const createdAt = invoice.createdAt
          ? new Date(String(invoice.createdAt))
          : null;

        title = `Invoice: ${invoiceNumber}`;
        subtitle = customerName;
        badgeColor = "bg-yellow-100 text-yellow-800";
        details = [
          {
            label: "Customer Name",
            value: customerName,
            icon: <User className='h-4 w-4' />,
          },
          {
            label: "Telephone No",
            value: telephone,
            icon: <Phone className='h-4 w-4' />,
          },
          {
            label: "Total Amount",
            value:
              totalAmount != null && Number.isFinite(totalAmount)
                ? `LKR ${totalAmount.toLocaleString()}`
                : "N/A",
            icon: <DollarSignIcon className='h-4 w-4' />,
          },
          {
            label: "Type",
            value: <Badge variant='secondary'>{invoiceType}</Badge>,
            icon: <Tag className='h-4 w-4' />,
          },
          {
            label: "Generated Date",
            value: createdAt ? format(createdAt, "PPP") : "N/A",
            icon: <Calendar className='h-4 w-4' />,
          },
        ];
        break;
      }
      case "inventory": {
        const item = await prisma.inventoryItem.findUnique({ where: { id } });
        if (!item) notFound();
        data = item;
        const itemName = item.name ? String(item.name) : `Inventory ${id}`;
        const category = "Uncategorized";
        const description = "No description";
        const currentStock =
          item.currentStock != null ? Number(item.currentStock) : null;
        const reorderLevel =
          item.reorderLevel != null ? Number(item.reorderLevel) : null;
        const unit = item.unit ? String(item.unit) : "";
        const updatedAt = item.updatedAt
          ? new Date(String(item.updatedAt))
          : null;

        title = `Inventory: ${itemName}`;
        subtitle = category;
        badgeColor = "bg-purple-100 text-purple-800";
        details = [
          {
            label: "Description",
            value: description,
            icon: <Info className='h-4 w-4' />,
          },
          {
            label: "Category",
            value: category,
            icon: <Tag className='h-4 w-4' />,
          },
          {
            label: "Current Stock",
            value:
              currentStock != null && Number.isFinite(currentStock)
                ? `${currentStock}${unit ? ` ${unit}` : ""}`
                : "N/A",
            icon: <Warehouse className='h-4 w-4' />,
          },
          {
            label: "Reorder Level",
            value:
              reorderLevel != null && Number.isFinite(reorderLevel)
                ? `${reorderLevel}${unit ? ` ${unit}` : ""}`
                : "N/A",
            icon: <Warehouse className='h-4 w-4' />,
          },
          {
            label: "Last Updated",
            value: updatedAt ? format(updatedAt, "PPP p") : "N/A",
            icon: <Clock className='h-4 w-4' />,
          },
        ];
        break;
      }
      default:
        notFound();
    }
  } catch (error) {
    console.error("Error fetching search details:", error);
    notFound();
  }

  if (!data) {
    notFound();
  }

  return (
    <div className='w-full min-w-0 p-0 space-y-4 2xl:space-y-6 2xl:p-6'>
      <Card>
        <CardHeader>
          <CardTitle className='flex items-center gap-3'>
            {type === "line" && <Phone className='h-6 w-6' />}
            {type === "task" && <CheckCircle className='h-6 w-6' />}
            {type === "invoice" && <FileText className='h-6 w-6' />}
            {type === "inventory" && <Package className='h-6 w-6' />}
            {title}
            <Badge variant='secondary' className={`text-sm ${badgeColor}`}>
              {type}
            </Badge>
          </CardTitle>
          <p className='text-muted-foreground'>{subtitle}</p>
        </CardHeader>
        <CardContent className='grid gap-4'>
          {details.map((detail, index) => (
            <React.Fragment key={detail.label}>
              <div className='flex items-center gap-3'>
                {detail.icon}
                <div className='grid gap-1'>
                  <p className='text-sm font-medium leading-none'>
                    {detail.label}
                  </p>
                  <p className='text-sm text-muted-foreground'>
                    {detail.value}
                  </p>
                </div>
              </div>
              {index < details.length - 1 && <Separator />}
            </React.Fragment>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
