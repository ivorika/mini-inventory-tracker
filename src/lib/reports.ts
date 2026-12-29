import type { InventoryItem } from "@/lib/inventory";
import { formatUpdatedAt } from "@/lib/inventory";

function reportDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function assertExportable(items: InventoryItem[]): void {
  if (items.length === 0) {
    throw new Error("There are no items in the current view to export.");
  }
}

export async function exportInventoryExcel(items: InventoryItem[]): Promise<void> {
  assertExportable(items);
  const { Workbook } = await import("exceljs");
  const workbook = new Workbook();
  workbook.creator = "Mini Inventory Tracker";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("Inventory");
  sheet.columns = [
    { header: "Item", key: "name", width: 32 },
    { header: "Category", key: "category", width: 24 },
    { header: "Quantity", key: "quantity", width: 14 },
    { header: "Status", key: "status", width: 20 },
    { header: "Last updated (UTC)", key: "updated", width: 26 },
  ];

  for (const item of items) {
    sheet.addRow({
      name: item.name,
      category: item.category,
      quantity: item.quantity,
      status: item.status,
      updated: formatUpdatedAt(item.updated_at),
    });
  }

  const header = sheet.getRow(1);
  header.font = { bold: true, color: { argb: "FFFFFFFF" } };
  header.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF2F5D50" },
  };
  header.height = 24;
  sheet.views = [{ state: "frozen", ySplit: 1 }];
  sheet.autoFilter = { from: "A1", to: "E1" };

  const buffer = await workbook.xlsx.writeBuffer();
  downloadBlob(
    new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
    `inventory-report-${reportDate()}.xlsx`,
  );
}

export async function exportInventoryPdf(items: InventoryItem[]): Promise<void> {
  assertExportable(items);
  const { jsPDF } = await import("jspdf");
  const autoTable = (await import("jspdf-autotable")).default;
  const document = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  const totalUnits = items.reduce((total, item) => total + item.quantity, 0);

  document.setFont("helvetica", "bold");
  document.setFontSize(18);
  document.text("Inventory report", 40, 40);
  document.setFont("helvetica", "normal");
  document.setFontSize(10);
  document.text(
    `${items.length} items · ${totalUnits} units · Generated ${new Date().toLocaleString()}`,
    40,
    58,
  );

  autoTable(document, {
    startY: 76,
    head: [["Item", "Category", "Quantity", "Status", "Last updated (UTC)"]],
    body: items.map((item) => [
      item.name,
      item.category,
      item.quantity,
      item.status,
      formatUpdatedAt(item.updated_at),
    ]),
    styles: { fontSize: 9, cellPadding: 7 },
    headStyles: { fillColor: [47, 93, 80], textColor: 255, fontStyle: "bold" },
    columnStyles: { 2: { halign: "right" } },
  });

  document.save(`inventory-report-${reportDate()}.pdf`);
}
