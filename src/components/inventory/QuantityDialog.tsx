import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StatusBadge } from "@/components/inventory/StatusBadge";
import {
  quantitySchema,
  releaseQuantitySchema,
  statusForQuantity,
  type InventoryItem,
} from "@/lib/inventory";

export type StockDialogMode = "release" | "set";

type QuantityDialogProps = {
  item: InventoryItem;
  mode: StockDialogMode;
  onClose: () => void;
  onSubmit: (quantity: number) => Promise<void>;
};

export function QuantityDialog({ item, mode, onClose, onSubmit }: QuantityDialogProps) {
  const [quantity, setQuantity] = useState(mode === "release" ? "1" : String(item.quantity));
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const numericQuantity = Number(quantity);
  const nextQuantity = mode === "release" ? item.quantity - numericQuantity : numericQuantity;
  const hasValidPreview = Number.isInteger(nextQuantity) && nextQuantity >= 0;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const schema = mode === "release" ? releaseQuantitySchema : quantitySchema;
    const result = schema.safeParse(Number(quantity));

    if (!result.success) {
      setError(result.error.issues[0]?.message ?? "Enter a valid quantity.");
      return;
    }
    if (mode === "release" && result.data > item.quantity) {
      setError(`Only ${item.quantity} units are available to release.`);
      return;
    }

    setIsSaving(true);
    try {
      await onSubmit(result.data);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Could not update stock.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{mode === "release" ? "Release stock" : "Update stock count"}</DialogTitle>
          <DialogDescription>
            {mode === "release"
              ? `Remove units from ${item.name}. The release cannot exceed the available stock.`
              : `Set the full stock count for ${item.name} after a stock check.`}
          </DialogDescription>
        </DialogHeader>

        <form className="grid gap-4" onSubmit={handleSubmit} noValidate>
          <div className="rounded-lg border bg-muted/40 px-3 py-2.5 text-sm">
            <span className="text-muted-foreground">Available now</span>
            <span className="float-right font-mono font-semibold">{item.quantity} units</span>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="stock-quantity">
              {mode === "release" ? "Quantity to release" : "New stock count"}
            </Label>
            <Input
              id="stock-quantity"
              type="number"
              min={mode === "release" ? 1 : 0}
              step={1}
              inputMode="numeric"
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "stock-quantity-error" : undefined}
            />
          </div>

          {hasValidPreview ? (
            <div className="flex items-center justify-between rounded-lg border px-3 py-2.5">
              <div>
                <p className="text-xs font-medium">After this update</p>
                <p className="mt-0.5 font-mono text-sm text-muted-foreground">{nextQuantity} units</p>
              </div>
              <StatusBadge status={statusForQuantity(nextQuantity)} />
            </div>
          ) : null}

          {error ? (
            <p id="stock-quantity-error" role="alert" className="text-sm text-danger">{error}</p>
          ) : null}

          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={isSaving}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving ? "Saving…" : mode === "release" ? "Release stock" : "Update count"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
