"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { usePathname, useRouter } from "next/navigation";
import { formatDistanceToNow } from "date-fns";
import {
  Bell,
  Plus,
  Search,
  Settings,
  Check,
  Trash2,
  Phone,
  Package,
  FileText,
  ClipboardList,
  WalletCards,
  Settings2,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useNotification } from "@/contexts/notification-context";
import { cn } from "@/lib/utils";
import { AddTelephoneLineModal } from "../modals/add-telephone-line-modal";
import { CommandMenu } from "@/components/navigation/command-menu";

const dashboardPageTitles: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/dashboard/lines": "Lines",
  "/dashboard/daily-book": "Daily Book",
  "/dashboard/invoices": "Invoices",
  "/dashboard/invoices/analytics": "Invoice Analytics",
  "/dashboard/invoices/create": "Create Invoice",
  "/dashboard/reports": "Monthly Reports",
  "/dashboard/work-tracking": "Work Tracking",
  "/dashboard/inventory": "Inventory",
  "/dashboard/payroll": "Payroll",
  "/dashboard/search": "Search",
  "/dashboard/insights": "Insights",
  "/dashboard/notifications": "Notifications",
  "/dashboard/force-password-change": "Change Password",
  "/dashboard/users": "Users",
  "/dashboard/content": "Content",
  "/dashboard/integrations": "Integrations",
  "/dashboard/integrations/google-sheets": "Google Sheets",
  "/dashboard/careers": "Careers",
  "/dashboard/profile": "Profile",
  "/dashboard/settings": "Settings",
};

function getDashboardPageTitle(pathname: string) {
  const exactTitle = dashboardPageTitles[pathname];
  if (exactTitle) return exactTitle;

  const parentRoute = Object.keys(dashboardPageTitles)
    .filter((route) => route !== "/dashboard" && pathname.startsWith(`${route}/`))
    .sort((a, b) => b.length - a.length)[0];

  return parentRoute ? dashboardPageTitles[parentRoute] : "Dashboard";
}

export function Header() {
  const {
    notifications,
    unreadCount,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    isLoading,
  } = useNotification();
  const router = useRouter();
  const pathname = usePathname();
  const pageTitle = getDashboardPageTitle(pathname);

  const [openAddTelephoneLineModal, setOpenAddTelephoneLineModal] =
    useState(false);
  const [isMobileActionsOpen, setIsMobileActionsOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (searchOpen) searchInputRef.current?.focus();
  }, [searchOpen]);

  useEffect(() => {
    if (pathname === "/dashboard/search") {
      setSearchOpen(true);
      setSearchQuery(new URLSearchParams(window.location.search).get("q") || "");
    }
  }, [pathname]);

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const query = searchQuery.trim();
    if (query.length < 2) return;
    router.push(`/dashboard/search?q=${encodeURIComponent(query)}`);
    setSearchOpen(true);
  };

  const handleNotificationClick = async (notification: any) => {
    if (!notification.is_read) {
      await markAsRead(notification.id);
    }

    if (notification.action_url) {
      router.push(notification.action_url);
    }
  };

  const getNotificationIcon = (category: string) => {
    const iconClass = "h-4 w-4";
    switch (category) {
      case "line_added":
        return <Phone className={iconClass} />;
      case "task_completed":
        return <ClipboardList className={iconClass} />;
      case "invoice_generated":
        return <WalletCards className={iconClass} />;
      case "report_ready":
        return <FileText className={iconClass} />;
      case "inventory_low":
        return <Package className={iconClass} />;
      case "system":
        return <Settings2 className={iconClass} />;
      default:
        return <Bell className={iconClass} />;
    }
  };

  const getNotificationColor = (type: string, isRead: boolean) => {
    if (isRead) return "text-muted-foreground";

    switch (type) {
      case "success":
        return "text-green-600";
      case "warning":
        return "text-yellow-600";
      case "error":
        return "text-red-600";
      default:
        return "text-blue-600";
    }
  };

  return (
    <header data-dashboard-topbar="" className='flex h-12 shrink-0 items-center gap-1.5 border-b px-2 sm:px-3'>
      <SidebarTrigger className='-ml-1' />
      <Separator orientation='vertical' className='hidden h-5 md:block' />

      <div className='flex min-w-0 flex-1 items-center gap-2'>
        {pathname !== "/dashboard" && !searchOpen && <>
          <Separator orientation='vertical' className='hidden h-4 shrink-0 md:block' />
          <span className='min-w-0 max-w-[34vw] shrink truncate text-xs font-semibold tracking-tight text-foreground md:max-w-40'>
            {pageTitle}
          </span>
        </>}
        {searchOpen && <form onSubmit={submitSearch} className='flex min-w-0 max-w-xl flex-1 items-center gap-1.5'>
          <div className='relative min-w-0 flex-1'>
            <Search className='pointer-events-none absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground' />
            <Input ref={searchInputRef} value={searchQuery} onChange={event => setSearchQuery(event.target.value)} placeholder='Search lines, invoices, and inventory' aria-label='Search records' className='h-8 pl-8 pr-2 text-xs' onKeyDown={event => { if (event.key === "Escape") { setSearchOpen(false); setSearchQuery(""); } }} />
          </div>
          <Button type='submit' size='sm' className='h-8 px-2.5 text-xs' disabled={searchQuery.trim().length < 2}>Search</Button>
          <Button type='button' variant='ghost' size='icon' className='h-8 w-8 shrink-0' aria-label='Close search' onClick={() => { setSearchOpen(false); setSearchQuery(""); }}><X className='h-4 w-4' /></Button>
        </form>}
      </div>

      <div className='ml-auto flex items-center gap-2'>
        {!searchOpen && <Button variant='ghost' size='icon' className='h-8 w-8' aria-label='Open search' onClick={() => setSearchOpen(true)}>
          <Search className='h-5 w-5' />
        </Button>}

        <div className='hidden items-center gap-2 md:flex'>
          <Button onClick={() => setOpenAddTelephoneLineModal(true)} size='sm' className='gap-0.5'>
            <Plus className='h-4 w-4' />
            Add Line
          </Button>
        </div>

        <Sheet open={isMobileActionsOpen} onOpenChange={setIsMobileActionsOpen}>
          <SheetTrigger asChild>
            <Button variant='ghost' size='icon' className='md:hidden'>
              <Plus className='h-5 w-5' />
              <span className='sr-only'>Open quick actions</span>
            </Button>
          </SheetTrigger>
          <SheetContent side='bottom' className='space-y-4 pb-10'>
            <SheetHeader>
              <SheetTitle>Quick actions</SheetTitle>
              <SheetDescription>
                Add or manage line details on the go.
              </SheetDescription>
            </SheetHeader>
            <div className='grid gap-3'>
              <Button
                variant='secondary'
                className='justify-start gap-0.5'
                onClick={() => {
                  setIsMobileActionsOpen(false);
                  setOpenAddTelephoneLineModal(true);
                }}
              >
                <Plus className='h-4 w-4' />
                Add Line
              </Button>
              <Button
                variant='ghost'
                className='justify-start gap-2'
                onClick={() => {
                  setIsMobileActionsOpen(false);
                  router.push("/dashboard/lines");
                }}
              >
                <Phone className='h-4 w-4' />
                View lines
              </Button>
            </div>
          </SheetContent>
        </Sheet>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant='ghost' size='icon' className='relative'>
              <Bell className='h-5 w-5' />
              {unreadCount > 0 && (
                <Badge
                  variant='destructive'
                  className='absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full p-0 text-xs'
                >
                  {unreadCount > 9 ? "9+" : unreadCount}
                </Badge>
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align='end' className='w-96 max-w-sm'>
            <DropdownMenuLabel className='flex items-center justify-between'>
              <span>Notifications {unreadCount > 0 && <span className='ml-1 text-xs font-normal text-muted-foreground'>· {unreadCount} unread</span>}</span>
              <div className='flex gap-1'>
                {unreadCount > 0 && (
                  <Button
                    variant='ghost'
                    size='sm'
                    onClick={markAllAsRead}
                    className='h-6 px-2'
                  >
                    <Check className='mr-1 h-3 w-3' />
                    Mark all read
                  </Button>
                )}
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />

            {isLoading ? (
              <div className='p-4 text-center text-sm text-muted-foreground'>
                Loading notifications...
              </div>
            ) : notifications.length === 0 ? (
              <div className='p-4 text-center text-sm text-muted-foreground'>
                No notifications yet
              </div>
            ) : (
              <ScrollArea className='h-96'>
                {notifications.slice(0, 10).map((notification) => (
                  <div
                    key={notification.id}
                    className={cn(
                      "group flex items-start gap-1 border-b border-border/50 p-1 last:border-0",
                      !notification.is_read && "bg-muted/30"
                    )}
                  >
                    <div
                      role='button'
                      tabIndex={0}
                      className='flex min-w-0 flex-1 cursor-pointer items-start gap-3 rounded-lg p-2 hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
                      onClick={() => handleNotificationClick(notification)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          void handleNotificationClick(notification);
                        }
                      }}
                    >
                      <div className='mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary'>
                        {getNotificationIcon(notification.category)}
                      </div>
                      <div className='min-w-0 flex-1'>
                        <div className='flex items-center gap-2'>
                          <p className={cn("truncate text-sm font-medium leading-tight", getNotificationColor(notification.type, notification.is_read))}>{notification.title}</p>
                          {!notification.is_read && <div className='h-2 w-2 shrink-0 rounded-full bg-primary' />}
                        </div>
                        <p className='mt-1 line-clamp-2 text-xs text-muted-foreground'>{notification.message}</p>
                        <p className='mt-1 text-xs text-muted-foreground'>{formatDistanceToNow(new Date(notification.created_at), { addSuffix: true })}</p>
                      </div>
                    </div>
                    <Button variant='ghost' size='icon' title='Delete notification' aria-label='Delete notification' className='h-8 w-8 shrink-0 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100' onClick={() => void deleteNotification(notification.id)}>
                      <Trash2 className='h-3.5 w-3.5' />
                    </Button>
                  </div>
                ))}

              </ScrollArea>
            )}
            <DropdownMenuSeparator />
            <div className='p-2'>
              <Button variant='ghost' size='sm' className='w-full justify-center' onClick={() => router.push("/dashboard/notifications")}>
                Open notification inbox
              </Button>
            </div>
          </DropdownMenuContent>
        </DropdownMenu>

        <Button
          variant='ghost'
          size='icon'
          onClick={() => router.push("/dashboard/settings")}
        >
          <Settings className='h-5 w-5' />
          <span className='sr-only'>Open settings</span>
        </Button>

        <ThemeToggle />

        {openAddTelephoneLineModal && (
          <AddTelephoneLineModal
            open={openAddTelephoneLineModal}
            onOpenChange={setOpenAddTelephoneLineModal}
            onSuccess={() => setOpenAddTelephoneLineModal(false)}
          />
        )}

        <CommandMenu
          onAddLine={() => setOpenAddTelephoneLineModal(true)}
        />
      </div>
    </header>
  );
}
