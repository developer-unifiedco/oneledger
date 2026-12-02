import { validateInvoice, validDate, type InvoiceData } from "./invoice";

import { updateWorkspace, type SavedInvoice } from "./workspace";

export async function issueBrowserInvoice(
  requestKey: string,
  data: InvoiceData,
) {
  return updateWorkspace((workspace) => {
    const existing = workspace.invoices.find(
      (row) => row.requestKey === requestKey,
    );
    if (existing) return existing;
    const sequence =
      Math.max(
        0,
        ...workspace.invoices
          .filter((row) => row.number.startsWith("OL-"))
          .map((row) => Number(row.number.slice(3))),
      ) + 1;
    const country = workspace.invoices.find(
      (row) => row.customer === data.customer && row.country,
    )?.country;
    const invoice = {
      ...data,
      number: "OL-" + String(sequence).padStart(4, "0"),
      requestKey,
      country,
    };
    workspace.invoices.unshift(invoice);
    return invoice;
  });
}

export async function updateInvoiceDueDate(number: string, dueDate: string) {
  return updateWorkspace((workspace) => {
    const invoice = workspace.invoices.find((row) => row.number === number);
    if (!invoice) throw new Error("This invoice is unavailable.");
    if (!validDate(dueDate) || dueDate < invoice.issueDate)
      throw new Error("Enter a due date on or after the issue date.");
    invoice.dueDate = dueDate;
  });
}

export async function importInvoices(file: File) {
  if (file.size > 2_000_000)
    throw new Error("Choose an invoice backup smaller than 2 MB.");
  const parsed: unknown = await file
    .text()
    .then((text) => JSON.parse(text))
    .catch(() => null);
  const imported = normalizeInvoices(parsed).map(({ requestKey, ...row }) => {
    // A backup belongs to a different browser session, so its draft keys do not carry over.
    void requestKey;
    return row;
  });
  await updateWorkspace((workspace) => {
    const current = workspace.invoices;
    const newRows = imported.filter((row) => {
      const existing = current.find((item) => item.number === row.number);
      if (!existing) return true;
      if (
        row.customer !== existing.customer ||
        row.issueDate !== existing.issueDate ||
        row.dueDate !== existing.dueDate ||
        JSON.stringify(row.items) !== JSON.stringify(existing.items)
      ) {
        throw new Error(
          "Invoice " + row.number + " already exists with different details.",
        );
      }
      return false;
    });
    workspace.invoices = [...newRows.reverse(), ...current];
  });
}

function normalizeInvoices(value: unknown): SavedInvoice[] {
  const invalid = () => new Error("Choose a valid OneLedger invoice backup.");
  if (!Array.isArray(value)) throw invalid();
  const seen = new Set<string>();
  return value.map((entry: unknown) => {
    const row = entry as Partial<SavedInvoice> | null;
    if (
      !row ||
      typeof row.number !== "string" ||
      !/^OL-\d{4,12}$/.test(row.number) ||
      seen.has(row.number) ||
      typeof row.customer !== "string" ||
      typeof row.issueDate !== "string" ||
      typeof row.dueDate !== "string" ||
      !Array.isArray(row.items) ||
      row.items.length > 50
    )
      throw invalid();

    const items = row.items.map((item) => {
      if (
        !item ||
        typeof item.description !== "string" ||
        !Number.isSafeInteger(item.quantity) ||
        !Number.isSafeInteger(item.unitPrice)
      )
        throw invalid();
      return {
        description: item.description,
        quantity: String(item.quantity),
        unitPrice: (item.unitPrice / 100).toFixed(2),
      };
    });
    const { invoice } = validateInvoice({
      customer: row.customer,
      issueDate: row.issueDate,
      dueDate: row.dueDate,
      items,
    });
    if (!invoice || invoice.total !== row.total) throw invalid();
    seen.add(row.number);
    return {
      ...invoice,
      number: row.number,
      requestKey:
        typeof row.requestKey === "string" ? row.requestKey : undefined,
    };
  });
}
