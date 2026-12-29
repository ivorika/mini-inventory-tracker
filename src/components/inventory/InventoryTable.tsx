import {
  Hash,
  Minus,
  MoreHorizontal,
  PackageMinus,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StatusBadge } from "@/components/inventory/StatusBadge";
import { formatUpdatedAt, type InventoryItem } from "@/lib/inventory";

type InventoryTableProps = {
  items: InventoryItem[];
  pendingItemId: string | null;
  onQuickChange: (item: InventoryItem, delta: number) => void;
  onRelease: (item: InventoryItem) => void;
  onAdjust: (item: InventoryItem) => void;
  onEdit: (item: InventoryItem) => void;
  onDelete: (item: InventoryItem) => void;
};

export function InventoryTable({
  items,
  pendingItemId,
  onQuickChange,
  onRelease,
  onAdjust,
  onEdit,
  onDelete,
}: InventoryTableProps) {
  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      <Table className="min-w-[780px]">
        <TableHeader className="bg-muted/40">
          <TableRow className="hover:bg-transparent">
            <TableHead className="h-11 px-5 text-[11px] font-semibold uppercase tracking-[0.14em]">Item</TableHead>
            <TableHead className="h-11 px-3 text-[11px] font-semibold uppercase tracking-[0.14em]">Category</TableHead>
            <TableHead className="h-11 px-3 text-[11px] font-semibold uppercase tracking-[0.14em]">Status</TableHead>
            <TableHead className="h-11 px-3 text-right text-[11px] font-semibold uppercase tracking-[0.14em]">Quantity</TableHead>
            <TableHead className="h-11 px-3 text-[11px] font-semibold uppercase tracking-[0.14em]">Last updated</TableHead>
            <TableHead className="h-11 w-14 px-3"><span className="sr-only">Actions</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((item) => {
            const isPending = pendingItemId === item.id;
            return (
              <TableRow key={item.id} className="group">
                <TableCell className="px-5 py-4">
                  <p className="font-medium text-foreground">{item.name}</p>
                  <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">#{item.id.slice(0, 8)}</p>
                </TableCell>
                <TableCell className="px-3 py-4 text-muted-foreground">{item.category}</TableCell>
                <TableCell className="px-3 py-4"><StatusBadge status={item.status} /></TableCell>
                <TableCell className="px-3 py-4">
                  <div className="flex items-center justify-end gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      className="size-7 text-muted-foreground"
                      aria-label={`Decrease ${item.name} quantity`}
                      disabled={item.quantity === 0 || isPending}
                      onClick={() => onQuickChange(item, -1)}
                    >
                      <Minus aria-hidden="true" />
                    </Button>
                    <span className="min-w-10 text-center font-mono text-sm font-semibold tabular-nums">
                      {isPending ? "…" : item.quantity}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      className="size-7 text-muted-foreground"
                      aria-label={`Increase ${item.name} quantity`}
                      disabled={isPending}
                      onClick={() => onQuickChange(item, 1)}
                    >
                      <Plus aria-hidden="true" />
                    </Button>
                  </div>
                </TableCell>
                <TableCell className="px-3 py-4 text-xs text-muted-foreground">
                  {formatUpdatedAt(item.updated_at)}
                </TableCell>
                <TableCell className="px-3 py-4">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Actions for ${item.name}`}
                      >
                        <MoreHorizontal aria-hidden="true" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-48">
                      <DropdownMenuItem onSelect={() => onRelease(item)}>
                        <PackageMinus aria-hidden="true" />
                        Release stock
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => onAdjust(item)}>
                        <Hash aria-hidden="true" />
                        Set stock count
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => onEdit(item)}>
                        <Pencil aria-hidden="true" />
                        Edit details
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        className="text-danger focus:text-danger"
                        onSelect={() => onDelete(item)}
                      >
                        <Trash2 aria-hidden="true" />
                        Delete item
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
