import { invoiceMoney, validDate, type IssuedInvoice } from "./invoice";
import { decodeInvoices, invoiceSnapshot } from "./store";

export const paymentMethods = ["Bank transfer", "UPI", "Card", "Cash"] as const;
type PaymentMethod = (typeof paymentMethods)[number];

type PaymentInput = {
  invoice: string;
  amount: number;
  day: string;
  method: PaymentMethod;
  reference: string;
};
export type Payment = PaymentInput & { id: string };

const storageKey = "oneledger-payments-v1";
const adjustmentsKey = "oneledger-adjustments-v1";
const ledgerLock = "oneledger-receivables";

export function subscribePayments(notify: () => void) {
  function sync(event: StorageEvent) {
    if (
      event.key === null ||
      event.key === storageKey ||
      event.key === adjustmentsKey
    )
      notify();
  }
  window.addEventListener("storage", sync);
  window.addEventListener(storageKey, notify);
  window.addEventListener(adjustmentsKey, notify);
  return () => {
    window.removeEventListener("storage", sync);
    window.removeEventListener(storageKey, notify);
    window.removeEventListener(adjustmentsKey, notify);
  };
}

export function paymentSnapshot() {
  try {
    return localStorage.getItem(storageKey) ?? "[]";
  } catch {
    return "[]";
  }
}

function readPayments(snapshot: string): Payment[] {
  const rows: unknown = JSON.parse(snapshot);
  if (
    !Array.isArray(rows) ||
    rows.some(
      (row) =>
        !row ||
        typeof row.id !== "string" ||
        typeof row.invoice !== "string" ||
        !Number.isSafeInteger(row.amount) ||
        row.amount <= 0 ||
        typeof row.day !== "string" ||
        !validDate(row.day) ||
        !paymentMethods.includes(row.method) ||
        typeof row.reference !== "string",
    )
  )
    throw new Error("Payment records could not be read.");
  return rows;
}

export function decodePayments(snapshot: string) {
  try {
    return readPayments(snapshot);
  } catch {
    return [];
  }
}

export function paidAgainst(rows: Payment[], invoice: string) {
  return rows.reduce(
    (total, row) => (row.invoice === invoice ? total + row.amount : total),
    0,
  );
}

export class PaymentError extends Error {
  constructor(
    public field: keyof PaymentInput | "reason",
    message: string,
  ) {
    super(message);
  }
}

export async function recordPayment(id: string, input: PaymentInput) {
  function save() {
    const rows = readPayments(localStorage.getItem(storageKey) ?? "[]");
    const existing = rows.find((row) => row.id === id);
    if (existing) return existing;
    const invoice = decodeInvoices(invoiceSnapshot()).find(
      (row) => row.number === input.invoice,
    );
    if (!invoice)
      throw new PaymentError("invoice", "Choose an issued invoice.");
    if (!validDate(input.day) || input.day < invoice.issueDate)
      throw new PaymentError(
        "day",
        "Enter a date on or after the invoice issue date.",
      );
    const { balance } = invoiceBalance(
      invoice,
      rows,
      readAdjustments(localStorage.getItem(adjustmentsKey) ?? "[]"),
    );
    if (
      !Number.isSafeInteger(input.amount) ||
      input.amount <= 0 ||
      input.amount > balance
    )
      throw new PaymentError(
        "amount",
        balance > 0
          ? "Enter an amount up to " + invoiceMoney(balance) + "."
          : "This invoice is fully paid. Choose another invoice.",
      );
    if (!paymentMethods.includes(input.method))
      throw new PaymentError("method", "Choose a payment method.");
    const reference = input.reference.trim();
    if (reference.length > 100)
      throw new PaymentError("reference", "Use up to 100 characters.");
    if (
      reference &&
      rows.some(
        (row) =>
          row.invoice === invoice.number &&
          row.method === input.method &&
          row.reference.toLowerCase() === reference.toLowerCase(),
      )
    )
      throw new PaymentError(
        "reference",
        "A payment with this reference already exists for this invoice and method.",
      );
    const payment = { ...input, id, reference };
    localStorage.setItem(storageKey, JSON.stringify([payment, ...rows]));
    window.dispatchEvent(new Event(storageKey));
    return payment;
  }
  return navigator.locks ? navigator.locks.request(ledgerLock, save) : save();
}

export type CreditNote = {
  kind: "credit";
  id: string;
  number: string;
  invoice: string;
  amount: number;
  day: string;
  reason: string;
};
export type Refund = {
  kind: "refund";
  id: string;
  creditId: string;
  invoice: string;
  amount: number;
  day: string;
  reference: string;
};
type Adjustment = CreditNote | Refund;
type AdjustmentInput = Omit<CreditNote, "id" | "number"> | Omit<Refund, "id">;

export function adjustmentSnapshot() {
  try {
    return localStorage.getItem(adjustmentsKey) ?? "[]";
  } catch {
    return "[]";
  }
}

function readAdjustments(snapshot: string): Adjustment[] {
  const rows: unknown = JSON.parse(snapshot);
  if (
    !Array.isArray(rows) ||
    rows.some(
      (row) =>
        !row ||
        typeof row.id !== "string" ||
        typeof row.invoice !== "string" ||
        !Number.isSafeInteger(row.amount) ||
        row.amount <= 0 ||
        typeof row.day !== "string" ||
        !validDate(row.day) ||
        (row.kind === "credit"
          ? typeof row.number !== "string" || typeof row.reason !== "string"
          : row.kind !== "refund" ||
            typeof row.creditId !== "string" ||
            typeof row.reference !== "string"),
    )
  ) {
    throw new Error("Credit records could not be read.");
  }
  return rows;
}

export function decodeAdjustments(snapshot: string) {
  try {
    return readAdjustments(snapshot);
  } catch {
    return [];
  }
}

export function invoiceBalance(
  invoice: IssuedInvoice,
  payments: Payment[],
  adjustments: Adjustment[],
) {
  const paid = paidAgainst(payments, invoice.number);
  const rows = adjustments.filter((row) => row.invoice === invoice.number);
  const credit = rows.reduce(
    (sum, row) => sum + (row.kind === "credit" ? row.amount : 0),
    0,
  );
  const refunded = rows.reduce(
    (sum, row) => sum + (row.kind === "refund" ? row.amount : 0),
    0,
  );
  const net = invoice.total - credit - paid + refunded;
  return {
    ...invoice,
    paid,
    credit,
    refunded,
    balance: Math.max(0, net),
    refundable: Math.max(0, -net),
  };
}

export function withBalances(
  invoices: IssuedInvoice[],
  payments: Payment[],
  adjustments: Adjustment[],
) {
  return invoices.map((invoice) =>
    invoiceBalance(invoice, payments, adjustments),
  );
}

export function remainingOnCredit(credit: CreditNote, rows: Adjustment[]) {
  return (
    credit.amount -
    rows.reduce(
      (sum, row) =>
        sum +
        (row.kind === "refund" && row.creditId === credit.id ? row.amount : 0),
      0,
    )
  );
}

export async function recordAdjustment(id: string, input: AdjustmentInput) {
  function save() {
    const rows = readAdjustments(localStorage.getItem(adjustmentsKey) ?? "[]");
    const existing = rows.find((row) => row.id === id);
    if (existing) return existing;
    const invoice = decodeInvoices(invoiceSnapshot()).find(
      (row) => row.number === input.invoice,
    );
    if (!invoice)
      throw new PaymentError("invoice", "Choose an issued invoice.");
    const payments = readPayments(localStorage.getItem(storageKey) ?? "[]");
    const balance = invoiceBalance(invoice, payments, rows);
    const credit =
      input.kind === "refund"
        ? rows.find(
            (row): row is CreditNote =>
              row.kind === "credit" &&
              row.id === input.creditId &&
              row.invoice === input.invoice,
          )
        : undefined;
    if (input.kind === "refund" && !credit)
      throw new PaymentError("invoice", "Choose a credit note to refund.");
    if (
      !validDate(input.day) ||
      input.day < (credit?.day ?? invoice.issueDate)
    ) {
      throw new PaymentError(
        "day",
        credit
          ? "Enter a date on or after the credit note date."
          : "Enter a date on or after the invoice issue date.",
      );
    }
    const max = credit
      ? Math.min(balance.refundable, remainingOnCredit(credit, rows))
      : invoice.total - balance.credit;
    if (
      !Number.isSafeInteger(input.amount) ||
      input.amount <= 0 ||
      input.amount > max
    ) {
      throw new PaymentError(
        "amount",
        max > 0
          ? "Enter an amount up to " + invoiceMoney(max) + "."
          : "No amount remains available for this entry.",
      );
    }
    let entry: Adjustment;
    if (input.kind === "credit") {
      const reason = input.reason.trim();
      if (!reason || reason.length > 200)
        throw new PaymentError(
          "reason",
          "Enter a reason of up to 200 characters.",
        );
      const number =
        "CN-" +
        String(rows.filter((row) => row.kind === "credit").length + 1).padStart(
          4,
          "0",
        );
      entry = { ...input, id, number, reason };
    } else {
      const reference = input.reference.trim();
      if (reference.length > 100)
        throw new PaymentError("reference", "Use up to 100 characters.");
      if (
        reference &&
        rows.some(
          (row) =>
            row.kind === "refund" &&
            row.invoice === input.invoice &&
            row.reference.toLowerCase() === reference.toLowerCase(),
        )
      ) {
        throw new PaymentError(
          "reference",
          "This refund reference is already recorded for the invoice.",
        );
      }
      entry = { ...input, id, reference };
    }
    localStorage.setItem(adjustmentsKey, JSON.stringify([entry, ...rows]));
    window.dispatchEvent(new Event(adjustmentsKey));
    return entry;
  }
  return navigator.locks ? navigator.locks.request(ledgerLock, save) : save();
}
