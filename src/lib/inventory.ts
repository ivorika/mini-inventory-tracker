import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export const LOW_STOCK_THRESHOLD = 5;
export const INVENTORY_STATUSES = ["In Stock", "Low Stock", "Out of Stock"] as const;
export const ALL_STATUSES = "All statuses" as const;

export type InventoryStatus = (typeof INVENTORY_STATUSES)[number];
export type StatusFilter = InventoryStatus | typeof ALL_STATUSES;
export type InventoryItem = Omit<Tables<"inventory_items">, "status"> & {
  status: InventoryStatus;
};

export const quantitySchema = z
  .number({ error: "Enter a valid quantity." })
  .int("Quantity must be a whole number.")
  .min(0, "Quantity cannot be negative.")
  .max(1_000_000_000, "Quantity is too large.");

export const releaseQuantitySchema = z
  .number({ error: "Enter a valid release quantity." })
  .int("Release quantity must be a whole number.")
  .min(1, "Release quantity must be at least 1.")
  .max(1_000_000_000, "Release quantity is too large.");

export const itemFormSchema = z.object({
  name: z.string().trim().min(1, "Item name is required.").max(120, "Name is too long."),
  category: z
    .string()
    .trim()
    .min(1, "Category is required.")
    .max(80, "Category is too long."),
  quantity: quantitySchema,
});

export type ItemFormValues = z.infer<typeof itemFormSchema>;
export const inventoryKeys = { all: ["inventory-items"] as const };

export function isInventoryStatus(value: unknown): value is InventoryStatus {
  return (
    typeof value === "string" && INVENTORY_STATUSES.some((status) => status === value)
  );
}

export function statusForQuantity(quantity: number): InventoryStatus {
  if (quantity === 0) return "Out of Stock";
  if (quantity <= LOW_STOCK_THRESHOLD) return "Low Stock";
  return "In Stock";
}

export function filterInventoryItems(
  items: InventoryItem[],
  query: string,
  status: StatusFilter,
): InventoryItem[] {
  const normalizedQuery = query.trim().toLocaleLowerCase();

  return items.filter((item) => {
    const matchesStatus = status === ALL_STATUSES || item.status === status;
    const matchesQuery =
      normalizedQuery.length === 0 || item.name.toLocaleLowerCase().includes(normalizedQuery);
    return matchesStatus && matchesQuery;
  });
}

export function formatUpdatedAt(value: string): string {
  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(new Date(value));
}

function normalizeItem(row: Tables<"inventory_items">): InventoryItem {
  if (!isInventoryStatus(row.status)) {
    throw new Error("The database returned an item with an invalid status.");
  }
  return { ...row, status: row.status };
}

export async function fetchInventoryItems(): Promise<InventoryItem[]> {
  const { data, error } = await supabase
    .from("inventory_items")
    .select("*")
    .order("name", { ascending: true })
    .order("id", { ascending: true });

  if (error) {
    console.error("Inventory load failed", error);
    throw new Error("Could not load inventory items. Please try again.");
  }

  return data.map(normalizeItem);
}

export async function createInventoryItem(values: ItemFormValues): Promise<InventoryItem> {
  const parsed = itemFormSchema.parse(values);
  const { data, error } = await supabase
    .from("inventory_items")
    .insert({
      name: parsed.name,
      category: parsed.category,
      quantity: parsed.quantity,
      status: statusForQuantity(parsed.quantity),
    })
    .select()
    .single();

  if (error) {
    console.error("Inventory create failed", error);
    throw new Error("Could not add the item. Please check the details and try again.");
  }

  return normalizeItem(data);
}

export async function updateInventoryItem(
  id: string,
  values: ItemFormValues,
): Promise<InventoryItem> {
  const parsed = itemFormSchema.parse(values);
  const { data, error } = await supabase
    .from("inventory_items")
    .update({
      name: parsed.name,
      category: parsed.category,
      quantity: parsed.quantity,
      status: statusForQuantity(parsed.quantity),
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select()
    .single();

  if (error) {
    console.error("Inventory update failed", error);
    throw new Error("Could not save the item. Please try again.");
  }

  return normalizeItem(data);
}

export async function updateInventoryQuantity(
  id: string,
  quantity: number,
): Promise<InventoryItem> {
  const parsed = quantitySchema.parse(quantity);
  const { data, error } = await supabase
    .from("inventory_items")
    .update({
      quantity: parsed,
      status: statusForQuantity(parsed),
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select()
    .single();

  if (error) {
    console.error("Inventory quantity update failed", error);
    throw new Error("Could not update the stock count. Please try again.");
  }

  return normalizeItem(data);
}

export async function releaseInventoryItem(
  id: string,
  quantity: number,
): Promise<InventoryItem> {
  const parsed = releaseQuantitySchema.parse(quantity);
  const { data, error } = await supabase.rpc("release_inventory_item", {
    p_item_id: id,
    p_quantity: parsed,
  });

  if (error) {
    console.error("Inventory release failed", error);
    if (error.message.includes("Cannot release") || error.message.includes("not found")) {
      throw new Error(error.message);
    }
    throw new Error("Could not release stock. Please try again.");
  }

  return normalizeItem(data);
}

export async function deleteInventoryItem(id: string): Promise<InventoryItem> {
  const { data, error } = await supabase
    .from("inventory_items")
    .delete()
    .eq("id", id)
    .select()
    .single();

  if (error) {
    console.error("Inventory delete failed", error);
    throw new Error("Could not delete the item. Please try again.");
  }

  return normalizeItem(data);
}

export const inventoryQueryOptions = queryOptions({
  queryKey: inventoryKeys.all,
  queryFn: fetchInventoryItems,
  staleTime: 5_000,
});
