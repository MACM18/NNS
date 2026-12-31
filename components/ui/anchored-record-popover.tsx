"use client";

import type { ReactNode } from "react";
import { Popover, PopoverContent } from "@/components/ui/popover";
import * as PopoverPrimitive from "@radix-ui/react-popover";
import { cn } from "@/lib/utils";

interface AnchoredRecordPopoverProps {
  anchor: ReactNode;
  children: ReactNode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  className?: string;
}

/** A reusable, viewport-aware surface for compact record details and editing. */
export function AnchoredRecordPopover({ anchor, children, open, onOpenChange, className }: AnchoredRecordPopoverProps) {
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverPrimitive.Anchor asChild>{anchor}</PopoverPrimitive.Anchor>
      <PopoverContent
        align="center"
        side="bottom"
        sideOffset={6}
        collisionPadding={12}
        sticky="always"
        className={cn("w-[min(22rem,calc(100vw-1.5rem))] max-h-[min(32rem,calc(100dvh-1.5rem))] overflow-y-auto rounded-xl border-border/70 p-0 shadow-xl", className)}
      >
        {children}
      </PopoverContent>
    </Popover>
  );
}
