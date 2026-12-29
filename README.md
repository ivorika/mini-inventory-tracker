# Mini Inventory Tracker

A small inventory management web app built with TanStack Start, React, TypeScript, Tailwind CSS, and a Lovable Cloud database.

## Features

- Create, edit, and delete inventory items.
- Required name and category validation.
- Non-negative integer quantity validation.
- Automatic stock status: **Out of Stock** at 0, **Low Stock** at 1–5, and **In Stock** at 6+.
- Search by item name and filter by status.
- Inline plus/minus quantity controls.
- Release stock with a database operation that rejects invalid or excessive releases.
- Set an exact stock count after a stock check.
- Export the current filtered view as an Excel workbook or PDF.

## Run locally

Requirements: [Bun](https://bun.sh/) and access to the connected Lovable Cloud database.

```sh
bun install
bun run dev
```

Open the local URL printed by the dev server. The `.env` file contains the public Lovable Cloud connection settings used by the browser; no login is required.

Run the tests with:

```sh
bun run test
```

## Project structure

- `src/routes/index.tsx` — dashboard, filters, mutations, and page composition.
- `src/lib/inventory.ts` — item types, validation, filtering, status rules, and database operations.
- `src/lib/reports.ts` — browser-side Excel and PDF generation.
- `src/components/inventory/` — item form, stock dialogs, delete confirmation, status badge, and table.
- `drizzle/migrations/` — database schema and seed data.

## Trade-offs and shortcuts

- **No authentication:** this is a no-login demo as requested. The database policies allow public demo access, so anyone with the app URL can change the inventory. Add authentication and user-scoped policies before using it for private data.
- **Small inventory assumption:** items are loaded once and filtered in the browser. For a large catalogue, move search/filtering to database queries and add pagination.
- **Fixed low-stock threshold:** the threshold is 5 units and is not configurable per item.
- **No release history:** releases update the current quantity but are not stored as a separate audit log.
- **Browser-generated reports:** Excel and PDF files are generated from the current view, without a server reporting service.
- **Sample data:** the migration seeds eight example items so the first screen demonstrates the features. Edit or delete them as needed.

## Walkthrough outline

1. `inventory.ts` defines the form schemas and the quantity-to-status rule.
2. `createInventoryItem` and `updateInventoryItem` validate and save complete item details.
3. `releaseInventoryItem` calls the database function that checks available stock and updates quantity/status together.
4. `index.tsx` coordinates React Query mutations and refreshes the item list after writes.
5. The dialog components handle local form state and display validation or operation errors.
6. `reports.ts` converts the currently filtered items into downloadable Excel and PDF files.
