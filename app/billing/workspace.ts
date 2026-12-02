import { useMemo, useSyncExternalStore } from "react";
import { asOf, demoInvoices } from "../dashboard/model";
import { billingToday, type IssuedInvoice } from "./invoice";
import { type Adjustment, type Payment } from "./receivables";

export type SavedInvoice = IssuedInvoice & {
  requestKey?: string;
  country?: string;
};
export type Workspace = {
  invoices: SavedInvoice[];
  payments: Payment[];
  adjustments: Adjustment[];
};

const key = "oneledger-demo-workspace-v1";
const event = "oneledger:workspace";
const legacy = {
  invoices: "oneledger-issued-invoices-v1",
  payments: "oneledger-payments-v1",
  adjustments: "oneledger-adjustments-v1",
};

function seed(day: string): Workspace {
  const data: Workspace = { invoices: [], payments: [], adjustments: [] };
  for (const row of demoInvoices(day)) {
    const total = Math.round(row.amount * 100);
    const quantity = row.amount % 5 === 0 ? 5 : 1;
    const services = [
      "Brand design",
      "Website development",
      "Product consulting",
      "Studio production",
    ];
    data.invoices.push({
      number: row.id,
      customer: row.customer,
      country: row.country,
      issueDate: row.day,
      dueDate: row.due,
      total,
      items: [
        {
          description: services[Number(row.id.slice(4)) % services.length],
          quantity,
          unitPrice: total / quantity,
          amount: total,
        },
      ],
    });
    for (const entry of row.events) {
      if (entry.kind === "Payment") {
        data.payments.push({
          id: entry.id,
          invoice: row.id,
          day: entry.day,
          amount: Math.round(entry.amount * 100),
          method:
            entry.channel === "Bank" || !entry.channel
              ? "Bank transfer"
              : entry.channel,
          reference: "DEMO-" + entry.id,
        });
      } else if (entry.kind === "Credit") {
        data.adjustments.push({
          kind: "credit",
          id: entry.id,
          number: "DEMO-" + entry.id,
          invoice: row.id,
          day: entry.day,
          amount: Math.round(entry.amount * 100),
          reason: "Returned item",
        });
      }
    }
  }
  const settled = data.invoices.find(
    (row) =>
      !data.adjustments.some((entry) => entry.invoice === row.number) &&
      data.payments.some(
        (payment) =>
          payment.invoice === row.number && payment.amount === row.total,
      ),
  );
  if (settled) {
    data.adjustments.push(
      {
        kind: "credit",
        id: "demo-refund-credit",
        number: "DEMO-RETURN",
        invoice: settled.number,
        day,
        amount: 50000,
        reason: "Post-payment price adjustment",
      },
      {
        kind: "refund",
        id: "demo-refund",
        creditId: "demo-refund-credit",
        invoice: settled.number,
        day,
        amount: 50000,
        reference: "DEMO-REFUND-01",
      },
    );
  }
  data.payments.sort((a, b) => b.day.localeCompare(a.day));
  data.adjustments.sort((a, b) => b.day.localeCompare(a.day));
  return data;
}

const serverSnapshot = JSON.stringify(seed(asOf));
function existingRows<T>(name: string): T[] {
  const value: unknown = JSON.parse(localStorage.getItem(name) ?? "[]");
  return Array.isArray(value) ? value : [];
}
function initialWorkspace(): Workspace {
  const sample = seed(billingToday());
  return {
    invoices: [
      ...existingRows<SavedInvoice>(legacy.invoices),
      ...sample.invoices,
    ],
    payments: [...existingRows<Payment>(legacy.payments), ...sample.payments],
    adjustments: [
      ...existingRows<Adjustment>(legacy.adjustments),
      ...sample.adjustments,
    ],
  };
}
function subscribe(onChange: () => void) {
  function onStorage(change: StorageEvent) {
    if (change.key === null || change.key === key) onChange();
  }
  window.addEventListener("storage", onStorage);
  window.addEventListener(event, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(event, onChange);
  };
}
let initialSnapshot: string | undefined;
function snapshot() {
  try {
    return (
      localStorage.getItem(key) ??
      (initialSnapshot ??= JSON.stringify(initialWorkspace()))
    );
  } catch {
    return serverSnapshot;
  }
}

export function useWorkspace() {
  const value = useSyncExternalStore(subscribe, snapshot, () => serverSnapshot);
  return useMemo(() => JSON.parse(value) as Workspace, [value]);
}

export async function updateWorkspace<T>(
  update: (workspace: Workspace) => T,
): Promise<T> {
  function save() {
    const previous = localStorage.getItem(key);
    const workspace: Workspace = previous
      ? JSON.parse(previous)
      : initialWorkspace();
    const result = update(workspace);
    const next = JSON.stringify(workspace);
    if (next !== previous) {
      localStorage.setItem(key, next);
      window.dispatchEvent(new Event(event));
    }
    return result;
  }
  return navigator.locks ? navigator.locks.request(key, save) : save();
}

export async function initializeWorkspace() {
  try {
    if (!localStorage.getItem(key)) await updateWorkspace(() => {});
  } catch {
    // The demo can still render when storage is unavailable; write actions report errors.
  }
}
