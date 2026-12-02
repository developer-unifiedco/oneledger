import {
  validateInvoice,
  type InvoiceData,
  type IssuedInvoice,
} from "./invoice";

type SavedInvoice = IssuedInvoice & { requestKey?: string };

const storageKey = "oneledger-issued-invoices-v1";
const changeEvent = "oneledger:invoices";

export function subscribeInvoices(notify: () => void) {
  function onStorage(event: StorageEvent) {
    if (event.key === null || event.key === storageKey) notify();
  }
  window.addEventListener("storage", onStorage);
  window.addEventListener(changeEvent, notify);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(changeEvent, notify);
  };
}

export function invoiceSnapshot() {
  try {
    return localStorage.getItem(storageKey) ?? "[]";
  } catch {
    return "[]";
  }
}
export const emptyInvoiceSnapshot = () => "[]";

export function decodeInvoices(snapshot: string): SavedInvoice[] {
  try {
    return normalizeInvoices(JSON.parse(snapshot));
  } catch {
    return [];
  }
}

async function updateInvoices(
  update: (rows: SavedInvoice[]) => SavedInvoice[],
) {
  function save() {
    const rows = normalizeInvoices(
      JSON.parse(localStorage.getItem(storageKey) ?? "[]"),
    );
    const next = update(rows);
    if (next !== rows) {
      localStorage.setItem(storageKey, JSON.stringify(next));
      window.dispatchEvent(new Event(changeEvent));
    }
    return next;
  }
  return navigator.locks ? navigator.locks.request(storageKey, save) : save();
}

export async function issueBrowserInvoice(
  requestKey: string,
  data: InvoiceData,
) {
  const rows = await updateInvoices((current) => {
    if (current.some((row) => row.requestKey === requestKey)) return current;
    const sequence =
      Math.max(0, ...current.map((row) => Number(row.number.slice(3)))) + 1;
    return [
      {
        ...data,
        number: "OL-" + String(sequence).padStart(4, "0"),
        requestKey,
      },
      ...current,
    ];
  });
  return rows.find((row) => row.requestKey === requestKey)!;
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
  await updateInvoices((current) => {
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
    return newRows.length
      ? [...current, ...newRows].sort(
          (a, b) => Number(b.number.slice(3)) - Number(a.number.slice(3)),
        )
      : current;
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
