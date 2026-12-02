import { useMemo, useSyncExternalStore } from "react";
import {
  asOf,
  createLedger,
  type Invoice,
  type Posting,
} from "../dashboard/model";
import { billingToday } from "./invoice";
import { withBalances } from "./receivables";
import { useWorkspace } from "./workspace";

const noClockChanges = () => () => {};

export function useDemoLedger() {
  const workspace = useWorkspace();
  const today = useSyncExternalStore(noClockChanges, billingToday, () => asOf);
  return useMemo(() => {
    const { payments, adjustments: credits } = workspace;
    const rows = withBalances(workspace.invoices, payments, credits);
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
              id: payment.id.startsWith("PAY-")
                ? payment.id
                : "PAY-" + payment.id.slice(0, 8),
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
        country: row.country ?? "",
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
  }, [workspace, today]);
}
