import { CheckCircle2, CircleAlert, CircleX, type LucideIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import type { InventoryStatus } from "@/lib/inventory";
import { cn } from "@/lib/utils";

const statusStyles: Record<
  InventoryStatus,
  { className: string; icon: LucideIcon }
> = {
  "In Stock": {
    className: "border-success/20 bg-success/10 text-success",
    icon: CheckCircle2,
  },
  "Low Stock": {
    className: "border-warning/25 bg-warning/15 text-warning",
    icon: CircleAlert,
  },
  "Out of Stock": {
    className: "border-danger/20 bg-danger/10 text-danger",
    icon: CircleX,
  },
};

export function StatusBadge({ status }: { status: InventoryStatus }) {
  const style = statusStyles[status];
  const Icon = style.icon;

  return (
    <Badge
      variant="outline"
      className={cn("gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium", style.className)}
    >
      <Icon className="size-3.5" aria-hidden="true" />
      {status}
    </Badge>
  );
}
