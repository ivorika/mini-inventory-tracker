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
  itemFormSchema,
  statusForQuantity,
  type InventoryItem,
  type ItemFormValues,
} from "@/lib/inventory";

type ItemFormDialogProps = {
  item: InventoryItem | null;
  onClose: () => void;
  onSubmit: (values: ItemFormValues) => Promise<void>;
};

type FieldErrors = Partial<Record<"name" | "category" | "quantity", string>>;

export function ItemFormDialog({ item, onClose, onSubmit }: ItemFormDialogProps) {
  const [name, setName] = useState(item?.name ?? "");
  const [category, setCategory] = useState(item?.category ?? "");
  const [quantity, setQuantity] = useState(String(item?.quantity ?? 0));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const numericQuantity = Number(quantity);
  const previewQuantity = Number.isFinite(numericQuantity) && numericQuantity >= 0
    ? numericQuantity
    : 0;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const result = itemFormSchema.safeParse({
      name,
      category,
      quantity: Number(quantity),
    });

    if (!result.success) {
      const fieldErrors = result.error.flatten().fieldErrors;
      const nextErrors: FieldErrors = {};
      if (fieldErrors.name?.[0]) nextErrors.name = fieldErrors.name[0];
      if (fieldErrors.category?.[0]) nextErrors.category = fieldErrors.category[0];
      if (fieldErrors.quantity?.[0]) nextErrors.quantity = fieldErrors.quantity[0];
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setIsSaving(true);
    try {
      await onSubmit(result.data);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Could not save the item.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{item ? "Edit item" : "Add inventory item"}</DialogTitle>
          <DialogDescription>
            {item
              ? "Update the item details. Stock status follows the quantity."
              : "Add a new item to your stockroom. Name and category are required."}
          </DialogDescription>
        </DialogHeader>

        <form className="grid gap-4" onSubmit={handleSubmit} noValidate>
          <div className="grid gap-2">
            <Label htmlFor="item-name">Name</Label>
            <Input
              id="item-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. Wireless keyboard"
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? "item-name-error" : undefined}
            />
            {errors.name ? (
              <p id="item-name-error" className="text-xs text-danger">{errors.name}</p>
            ) : null}
          </div>

          <div className="grid gap-2">
            <Label htmlFor="item-category">Category</Label>
            <Input
              id="item-category"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              placeholder="e.g. Accessories"
              aria-invalid={Boolean(errors.category)}
              aria-describedby={errors.category ? "item-category-error" : undefined}
            />
            {errors.category ? (
              <p id="item-category-error" className="text-xs text-danger">{errors.category}</p>
            ) : null}
          </div>

          <div className="grid gap-2">
            <Label htmlFor="item-quantity">Quantity</Label>
            <Input
              id="item-quantity"
              type="number"
              min={0}
              step={1}
              inputMode="numeric"
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
              aria-invalid={Boolean(errors.quantity)}
              aria-describedby={errors.quantity ? "item-quantity-error" : undefined}
            />
            {errors.quantity ? (
              <p id="item-quantity-error" className="text-xs text-danger">{errors.quantity}</p>
            ) : null}
          </div>

          <div className="flex items-center justify-between rounded-lg border bg-muted/40 px-3 py-2.5">
            <div>
              <p className="text-xs font-medium">Stock status</p>
              <p className="mt-0.5 text-xs text-muted-foreground">0 = out · 1–5 = low · 6+ = in</p>
            </div>
            <StatusBadge status={statusForQuantity(previewQuantity)} />
          </div>

          {formError ? <p role="alert" className="text-sm text-danger">{formError}</p> : null}

          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={isSaving}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving ? "Saving…" : item ? "Save changes" : "Add item"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
