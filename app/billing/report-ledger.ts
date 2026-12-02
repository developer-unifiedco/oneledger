import { useMemo, useSyncExternalStore } from "react";
import {
  asOf,
  createLedger,
  type Invoice,
  type Posting,
} from "../dashboard/model";
import { billingToday } from "./invoice";
import {
  adjustmentSnapshot,
  decodeAdjustments,
  decodePayments,
  paymentSnapshot,
  subscribePayments,
  withBalances,
} from "./receivables";
import {
  decodeInvoices,
  emptyInvoiceSnapshot,
  invoiceSnapshot,
  subscribeInvoices,
} from "./store";

const noClockChanges = () => () => {};

export function useBrowserLedger() {
  const issued = useSyncExternalStore(
    subscribeInvoices,
    invoiceSnapshot,
    emptyInvoiceSnapshot,
  );
  const receipts = useSyncExternalStore(
    subscribePayments,
    paymentSnapshot,
    emptyInvoiceSnapshot,
  );
  const adjustments = useSyncExternalStore(
    subscribePayments,
    adjustmentSnapshot,
    emptyInvoiceSnapshot,
  );
  const today = useSyncExternalStore(noClockChanges, billingToday, () => asOf);
  return useMemo(() => {
    const payments = decodePayments(receipts);
    const credits = decodeAdjustments(adjustments);
    const rows = withBalances(decodeInvoices(issued), payments, credits);
    const invoiceRows: Invoice[] = rows.map((row) => {
      const base = { customer: row.customer, invoice: row.number };
      const events: Posting[] = [
        {
          ...base,
          id: row.number,
          day: row.issueDate,
          amount: row.total / 100,
          kind: "Invoice",
        },
        ...payments
          .filter((payment) => payment.invoice === row.number)
          .map(
            (payment): Posting => ({
              ...base,
              id: "PAY-" + payment.id.slice(0, 8),
              day: payment.day,
              amount: payment.amount / 100,
              kind: "Payment",
              channel:
                payment.method === "Bank transfer" ? "Bank" : payment.method,
              reference: payment.reference,
            }),
          ),
        ...credits
          .filter((entry) => entry.invoice === row.number)
          .map(
            (entry): Posting => ({
              ...base,
              id:
                entry.kind === "credit"
                  ? entry.number
                  : "REF-" + entry.id.slice(0, 8),
              day: entry.day,
              amount: entry.amount / 100,
              kind: entry.kind === "credit" ? "Credit" : "Refund",
              reference:
                entry.kind === "credit" ? entry.reason : entry.reference,
            }),
          ),
      ];
      return {
        id: row.number,
        customer: row.customer,
        country: "",
        day: row.issueDate,
        due: row.dueDate,
        amount: row.total / 100,
        balance: row.balance / 100,
        paid: row.paid / 100,
        credit: row.credit / 100,
        refunded: row.refunded / 100,
        refundable: row.refundable / 100,
        events,
      };
    });
    return createLedger(invoiceRows, today);
  }, [issued, receipts, adjustments, today]);
}
