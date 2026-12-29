import { describe, expect, it } from "vitest";

import {
  ALL_STATUSES,
  filterInventoryItems,
  itemFormSchema,
  releaseQuantitySchema,
  statusForQuantity,
  type InventoryItem,
} from "@/lib/inventory";

function makeItem(overrides: Partial<InventoryItem> = {}): InventoryItem {
  return {
    id: "item-1",
    name: "USB-C Cable",
    category: "Accessories",
    quantity: 10,
    status: "In Stock",
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("stock status rules", () => {
  it("marks zero quantity as Out of Stock", () => {
    expect(statusForQuantity(0)).toBe("Out of Stock");
  });

  it("marks one to five units as Low Stock", () => {
    expect(statusForQuantity(1)).toBe("Low Stock");
    expect(statusForQuantity(5)).toBe("Low Stock");
  });

  it("marks six or more units as In Stock", () => {
    expect(statusForQuantity(6)).toBe("In Stock");
    expect(statusForQuantity(100)).toBe("In Stock");
  });
});

describe("inventory validation", () => {
  it("requires a name and category", () => {
    const result = itemFormSchema.safeParse({ name: "", category: "", quantity: 0 });
    expect(result.success).toBe(false);
  });

  it("rejects negative and fractional quantities", () => {
    expect(itemFormSchema.safeParse({ name: "Cable", category: "Accessories", quantity: -1 }).success).toBe(false);
    expect(itemFormSchema.safeParse({ name: "Cable", category: "Accessories", quantity: 1.5 }).success).toBe(false);
  });

  it("requires at least one unit for a release", () => {
    expect(releaseQuantitySchema.safeParse(0).success).toBe(false);
    expect(releaseQuantitySchema.safeParse(1).success).toBe(true);
  });
});

describe("inventory filtering", () => {
  const items = [
    makeItem({ id: "one", name: "USB-C Cable", status: "In Stock" }),
    makeItem({ id: "two", name: "Laptop Stand", status: "Low Stock" }),
    makeItem({ id: "three", name: "A4 Copy Paper", status: "Out of Stock" }),
  ];

  it("searches names without case sensitivity", () => {
    expect(filterInventoryItems(items, "cable", ALL_STATUSES).map((item) => item.id)).toEqual(["one"]);
  });

  it("combines name search and status filtering", () => {
    expect(filterInventoryItems(items, "a", "Low Stock").map((item) => item.id)).toEqual(["two"]);
  });
});
