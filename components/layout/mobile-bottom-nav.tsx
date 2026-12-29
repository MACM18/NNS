"use client";

import { Home, FileText, User, BookOpenCheck } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const baseNavItems = [
  {
    href: "/dashboard",
    label: "Home",
    icon: Home,
  },
  {
    href: "/dashboard/invoices",
    label: "Invoices",
    icon: FileText,
  },
  {
    href: "/dashboard/lines",
    label: "Lines",
    icon: FileText,
  },
  {
    href: "/dashboard/daily-book",
    label: "Daily Book",
    icon: BookOpenCheck,
  },
  {
    href: "/dashboard/profile",
    label: "Profile",
    icon: User,
  },
];

export function MobileBottomNav() {
  const pathname = usePathname();
  const navItems = baseNavItems;

  return (
    <nav data-dashboard-mobile-nav="" className='fixed bottom-0 left-0 right-0 z-40 border-t bg-background/95 backdrop-blur-sm safe-area-inset-bottom lg:hidden'>
      <div className='grid h-14 grid-cols-5 items-center px-1'>
        {navItems.map((item) => {
          // normalize paths by removing trailing slash (but keep root "/")
          const normalize = (p?: string) => {
            if (!p) return p;
            return p === "/" ? "/" : p.replace(/\/+$/, "");
          };

          const isActive = normalize(pathname) === normalize(item.href) ||
            (item.href !== "/dashboard" && pathname.startsWith(`${item.href}/`));
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex min-h-12 min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg px-0.5 py-1 text-[9px] transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring",
                isActive
                  ? "text-primary font-medium"
                  : "text-muted-foreground hover:text-foreground"
              )}
              aria-label={item.label}
              aria-current={isActive ? "page" : undefined}
            >
              <Icon className={cn("h-4 w-4", isActive && "fill-current")} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
