import { useMemo, useState } from "react";
import {
  useMutation,
  useQueryClient,
  useSuspenseQuery,
} from "@tanstack/react-query";
import {
  createFileRoute,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import {
  ArrowDownToLine,
  Boxes,
  ChevronDown,
  CircleAlert,
  CircleX,
  FileSpreadsheet,
  FileText,
  Layers3,
  Package,
  Plus,
  Search,
  SlidersHorizontal,
  X,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";

import { DeleteItemDialog } from "@/components/inventory/DeleteItemDialog";
import { InventoryTable } from "@/components/inventory/InventoryTable";
import { ItemFormDialog } from "@/components/inventory/ItemFormDialog";
import {
  QuantityDialog,
  type StockDialogMode,
} from "@/components/inventory/QuantityDialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ALL_STATUSES,
  INVENTORY_STATUSES,
  createInventoryItem,
  deleteInventoryItem,
  filterInventoryItems,
  inventoryKeys,
  inventoryQueryOptions,
  isInventoryStatus,
  releaseInventoryItem,
  updateInventoryItem,
  updateInventoryQuantity,
  type InventoryItem,
  type ItemFormValues,
  type StatusFilter,
} from "@/lib/inventory";
import { exportInventoryExcel, exportInventoryPdf } from "@/lib/reports";

const inventorySearchSchema = z.object({
  q: z.string().optional(),
  status: z.string().optional(),
});

export const Route = createFileRoute("/")({
  validateSearch: inventorySearchSchema,
  loader: ({ context }) => context.queryClient.ensureQueryData(inventoryQueryOptions),
  head: () => ({
    meta: [
      { title: "Mini Inventory Tracker" },
      {
        name: "description",
        content: "Track stock levels, release inventory, and export inventory reports.",
      },
      { property: "og:title", content: "Mini Inventory Tracker" },
      {
        property: "og:description",
        content: "A simple stockroom dashboard for managing inventory items and quantities.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: InventoryPage,
  errorComponent: InventoryError,
  notFoundComponent: InventoryNotFound,
});

function InventoryPage() {
  const queryClient = useQueryClient();
  const { data: items } = useSuspenseQuery(inventoryQueryOptions);
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const query = search.q ?? "";
  const status: StatusFilter = isInventoryStatus(search.status)
    ? search.status
    : ALL_STATUSES;

  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [stockItem, setStockItem] = useState<InventoryItem | null>(null);
  const [stockMode, setStockMode] = useState<StockDialogMode | null>(null);
  const [deleteItem, setDeleteItem] = useState<InventoryItem | null>(null);
  const [exporting, setExporting] = useState<"excel" | "pdf" | null>(null);

  const filteredItems = useMemo(
    () => filterInventoryItems(items, query, status),
    [items, query, status],
  );
  const summary = useMemo(
    () => ({
      totalItems: items.length,
      totalUnits: items.reduce((total, item) => total + item.quantity, 0),
      lowStock: items.filter((item) => item.status === "Low Stock").length,
      outOfStock: items.filter((item) => item.status === "Out of Stock").length,
    }),
    [items],
  );

  const saveMutation = useMutation({
    mutationFn: ({ item, values }: { item: InventoryItem | null; values: ItemFormValues }) =>
      item ? updateInventoryItem(item.id, values) : createInventoryItem(values),
    onSuccess: async (_data, variables) => {
      await queryClient.invalidateQueries({ queryKey: inventoryKeys.all });
      toast.success(variables.item ? "Item updated" : "Item added");
    },
  });

  const stockMutation = useMutation({
    mutationFn: ({
      item,
      mode,
      quantity,
    }: {
      item: InventoryItem;
      mode: StockDialogMode;
      quantity: number;
    }) =>
      mode === "release"
        ? releaseInventoryItem(item.id, quantity)
        : updateInventoryQuantity(item.id, quantity),
    onSuccess: async (updatedItem, variables) => {
      await queryClient.invalidateQueries({ queryKey: inventoryKeys.all });
      toast.success(
        variables.mode === "release"
          ? `${variables.quantity} units released from ${updatedItem.name}`
          : `${updatedItem.name} stock count updated`,
      );
    },
  });

  const quickMutation = useMutation({
    mutationFn: ({ item, delta }: { item: InventoryItem; delta: number }) =>
      delta < 0
        ? releaseInventoryItem(item.id, Math.abs(delta))
        : updateInventoryQuantity(item.id, item.quantity + delta),
    onSuccess: async (updatedItem) => {
      await queryClient.invalidateQueries({ queryKey: inventoryKeys.all });
      toast.success(`${updatedItem.name} quantity updated`);
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Could not update quantity.");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteInventoryItem,
    onSuccess: async (deletedItem) => {
      await queryClient.invalidateQueries({ queryKey: inventoryKeys.all });
      toast.success(`${deletedItem.name} deleted`);
    },
  });

  function updateFilters(nextQuery: string, nextStatus: StatusFilter) {
    const nextSearch: { q?: string; status?: string } = {};
    if (nextQuery.trim()) nextSearch.q = nextQuery;
    if (nextStatus !== ALL_STATUSES) nextSearch.status = nextStatus;
    void navigate({ to: ".", search: nextSearch, replace: true });
  }

  function openAddForm() {
    setEditingItem(null);
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    setEditingItem(null);
  }

  async function handleSave(values: ItemFormValues) {
    await saveMutation.mutateAsync({ item: editingItem, values });
    closeForm();
  }

  async function handleStockSubmit(quantity: number) {
    if (!stockItem || !stockMode) return;
    await stockMutation.mutateAsync({ item: stockItem, mode: stockMode, quantity });
    setStockItem(null);
    setStockMode(null);
  }

  async function handleDelete() {
    if (!deleteItem) return;
    await deleteMutation.mutateAsync(deleteItem.id);
    setDeleteItem(null);
  }

  async function handleExport(format: "excel" | "pdf") {
    setExporting(format);
    try {
      if (format === "excel") {
        await exportInventoryExcel(filteredItems);
      } else {
        await exportInventoryPdf(filteredItems);
      }
      toast.success(`${format === "excel" ? "Excel" : "PDF"} report downloaded`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create the report.");
    } finally {
      setExporting(null);
    }
  }

  const hasFilters = query.trim().length > 0 || status !== ALL_STATUSES;
  const pendingItemId = quickMutation.isPending
    ? quickMutation.variables?.item.id ?? null
    : null;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Boxes className="size-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-semibold tracking-tight">Mini Inventory</p>
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Stockroom</p>
            </div>
          </div>
          <Button onClick={openAddForm}>
            <Plus aria-hidden="true" />
            Add item
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.2em] text-primary">Inventory overview</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-[-0.035em] sm:text-4xl">Know what’s on the shelf.</h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
              Keep stock counts accurate, release items as they leave, and export the current view for your records.
            </p>
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="w-full sm:w-auto" disabled={exporting !== null}>
                <ArrowDownToLine aria-hidden="true" />
                {exporting ? "Preparing report…" : "Export report"}
                <ChevronDown aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>Download current view</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                disabled={filteredItems.length === 0}
                onSelect={() => { void handleExport("excel"); }}
              >
                <FileSpreadsheet aria-hidden="true" />
                Excel workbook
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={filteredItems.length === 0}
                onSelect={() => { void handleExport("pdf"); }}
              >
                <FileText aria-hidden="true" />
                PDF document
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <section aria-label="Inventory summary" className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Total items" value={summary.totalItems} detail="Tracked in inventory" icon={Package} iconClassName="bg-primary/10 text-primary" />
          <StatCard label="Units on hand" value={summary.totalUnits} detail="Across all items" icon={Layers3} iconClassName="bg-secondary text-secondary-foreground" />
          <StatCard label="Low stock" value={summary.lowStock} detail="5 units or fewer" icon={CircleAlert} iconClassName="bg-warning/15 text-warning" />
          <StatCard label="Out of stock" value={summary.outOfStock} detail="Needs replenishing" icon={CircleX} iconClassName="bg-danger/10 text-danger" />
        </section>

        <section aria-label="Filter inventory" className="mt-8 rounded-xl border bg-card p-4 sm:p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end">
            <div className="grid flex-1 gap-2">
              <Label htmlFor="inventory-search">Search by name</Label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                <Input
                  id="inventory-search"
                  value={query}
                  onChange={(event) => updateFilters(event.target.value, status)}
                  placeholder="Search items…"
                  className="pl-9"
                />
              </div>
            </div>
            <div className="grid gap-2 lg:w-56">
              <Label htmlFor="status-filter">Status</Label>
              <Select
                value={status}
                onValueChange={(value) => {
                  const nextStatus: StatusFilter =
                    value === ALL_STATUSES || isInventoryStatus(value) ? value : ALL_STATUSES;
                  updateFilters(query, nextStatus);
                }}
              >
                <SelectTrigger id="status-filter" aria-label="Filter by status">
                  <SelectValue placeholder="All statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_STATUSES}>All statuses</SelectItem>
                  {INVENTORY_STATUSES.map((itemStatus) => (
                    <SelectItem key={itemStatus} value={itemStatus}>{itemStatus}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {hasFilters ? (
              <Button variant="ghost" className="lg:mb-0.5" onClick={() => updateFilters("", ALL_STATUSES)}>
                <X aria-hidden="true" />
                Clear filters
              </Button>
            ) : null}
          </div>
          <div className="mt-4 flex items-center gap-2 border-t pt-3 text-xs text-muted-foreground">
            <SlidersHorizontal className="size-3.5" aria-hidden="true" />
            Showing {filteredItems.length} of {items.length} items
          </div>
        </section>

        <section aria-label="Inventory items" className="mt-5">
          {filteredItems.length > 0 ? (
            <InventoryTable
              items={filteredItems}
              pendingItemId={pendingItemId}
              onQuickChange={(item, delta) => quickMutation.mutate({ item, delta })}
              onRelease={(item) => { setStockItem(item); setStockMode("release"); }}
              onAdjust={(item) => { setStockItem(item); setStockMode("set"); }}
              onEdit={(item) => { setEditingItem(item); setFormOpen(true); }}
              onDelete={setDeleteItem}
            />
          ) : (
            <div className="rounded-xl border border-dashed bg-card px-6 py-16 text-center">
              <div className="mx-auto flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
                {hasFilters ? <Search className="size-5" aria-hidden="true" /> : <Package className="size-5" aria-hidden="true" />}
              </div>
              <h2 className="mt-4 text-lg font-semibold">{hasFilters ? "No matching items" : "Your inventory is empty"}</h2>
              <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
                {hasFilters
                  ? "Try a different name or status filter."
                  : "Add your first item to start tracking stock levels."}
              </p>
              <Button className="mt-5" variant={hasFilters ? "outline" : "default"} onClick={hasFilters ? () => updateFilters("", ALL_STATUSES) : openAddForm}>
                {hasFilters ? "Clear filters" : "Add your first item"}
              </Button>
            </div>
          )}
        </section>

        <p className="mt-5 text-xs text-muted-foreground">
          Stock status updates automatically: 0 units is Out of Stock, 1–5 is Low Stock, and 6 or more is In Stock.
        </p>
      </main>

      {formOpen ? (
        <ItemFormDialog item={editingItem} onClose={closeForm} onSubmit={handleSave} />
      ) : null}
      {stockItem && stockMode ? (
        <QuantityDialog
          item={stockItem}
          mode={stockMode}
          onClose={() => { setStockItem(null); setStockMode(null); }}
          onSubmit={handleStockSubmit}
        />
      ) : null}
      {deleteItem ? (
        <DeleteItemDialog item={deleteItem} onClose={() => setDeleteItem(null)} onConfirm={handleDelete} />
      ) : null}
    </div>
  );
}

function StatCard({
  label,
  value,
  detail,
  icon: Icon,
  iconClassName,
}: {
  label: string;
  value: number;
  detail: string;
  icon: LucideIcon;
  iconClassName: string;
}) {
  return (
    <div className="rounded-xl border bg-card p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium text-muted-foreground sm:text-sm">{label}</p>
        <div className={`flex size-8 items-center justify-center rounded-lg ${iconClassName}`}>
          <Icon className="size-4" aria-hidden="true" />
        </div>
      </div>
      <p className="mt-3 font-mono text-2xl font-semibold tracking-tight sm:text-3xl">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
    </div>
  );
}

function InventoryError({ error }: ErrorComponentProps) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6">
      <div className="max-w-md text-center">
        <h1 className="text-2xl font-semibold">Inventory couldn’t load</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          {error instanceof Error ? error.message : "Please try loading the inventory again."}
        </p>
        <Button className="mt-6" onClick={() => window.location.reload()}>Try again</Button>
      </div>
    </main>
  );
}

function InventoryNotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6">
      <div className="text-center">
        <h1 className="text-2xl font-semibold">Inventory page not found</h1>
        <p className="mt-2 text-sm text-muted-foreground">Return to the inventory overview.</p>
      </div>
    </main>
  );
}
