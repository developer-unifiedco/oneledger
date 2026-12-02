import { invoiceMoney, validDate, type IssuedInvoice } from "./invoice";
import { updateWorkspace } from "./workspace";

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
  return updateWorkspace((workspace) => {
    const rows = workspace.payments;
    const existing = rows.find((row) => row.id === id);
    if (existing) return existing;
    const invoice = workspace.invoices.find(
      (row) => row.number === input.invoice,
    );
    if (!invoice)
      throw new PaymentError("invoice", "Choose an issued invoice.");
    if (!validDate(input.day) || input.day < invoice.issueDate)
      throw new PaymentError(
        "day",
        "Enter a date on or after the invoice issue date.",
      );
    const { balance } = invoiceBalance(invoice, rows, workspace.adjustments);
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
    rows.unshift(payment);
    return payment;
  });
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
export type Adjustment = CreditNote | Refund;
type AdjustmentInput = Omit<CreditNote, "id" | "number"> | Omit<Refund, "id">;

export function invoiceBalance<T extends IssuedInvoice>(
  invoice: T,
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

export function withBalances<T extends IssuedInvoice>(
  invoices: T[],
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
  return updateWorkspace((workspace) => {
    const rows = workspace.adjustments;
    const existing = rows.find((row) => row.id === id);
    if (existing) return existing;
    const invoice = workspace.invoices.find(
      (row) => row.number === input.invoice,
    );
    if (!invoice)
      throw new PaymentError("invoice", "Choose an issued invoice.");
    const payments = workspace.payments;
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
        String(
          Math.max(
            0,
            ...rows.flatMap((row) =>
              row.kind === "credit" && /^CN-\d+$/.test(row.number)
                ? [Number(row.number.slice(3))]
                : [],
            ),
          ) + 1,
        ).padStart(4, "0");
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
    rows.unshift(entry);
    return entry;
  });
}
