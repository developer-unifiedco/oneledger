import type { Ref } from "react";
import { dateLabel } from "../dashboard/model";
import { Icon } from "../dashboard/ledger-icon";
import { invoiceMoney } from "./invoice";

export type InvoicePreviewData = {
  number?: string;
  customer: string;
  issueDate: string;
  dueDate: string;
  items: {
    description: string;
    quantity?: number;
    unitPrice?: number;
    amount?: number;
  }[];
  total: number;
  paid?: number;
  credit?: number;
  refunded?: number;
};

function displayDate(value: string) {
  return value && Number.isFinite(Date.parse(value))
    ? dateLabel(value, { dateStyle: "medium" })
    : "—";
}

export function InvoicePreview({
  data,
  heading,
  printable,
  editDueDate,
}: {
  data: InvoicePreviewData;
  heading: Ref<HTMLHeadingElement>;
  printable: boolean;
  editDueDate?: () => void;
}) {
  const paid = data.paid ?? 0;
  const credit = data.credit ?? 0;
  const refunded = data.refunded ?? 0;
  const balance = data.total - paid - credit + refunded;
  return (
    <aside className="invoice-preview" aria-labelledby="invoice-preview-title">
      <div className="invoice-preview-controls invoice-toolbar">
        <h2 id="invoice-preview-title" ref={heading} tabIndex={-1}>
          Invoice preview
        </h2>
        <div className="flex flex-wrap gap-2">
          {editDueDate && (
            <button
              type="button"
              className="invoice-action invoice-secondary"
              onClick={editDueDate}
            >
              Edit due date
            </button>
          )}
          {printable && (
            <button
              className="invoice-action invoice-secondary"
              type="button"
              onClick={() => window.print()}
            >
              <Icon name="printer" size={16} /> Print / Save PDF
            </button>
          )}
        </div>
      </div>
      <article
        className="invoice-paper"
        aria-label={data.number ? "Invoice " + data.number : "Draft invoice"}
      >
        <header className="invoice-paper-heading">
          <div>
            <p className="invoice-paper-sender">
              <Icon name="ledgerMark" size={20} /> OneLedger
            </p>
            <p className="invoice-paper-muted">Demo billing workspace</p>
          </div>
          <div>
            <h3>Invoice</h3>
            <p>{data.number ?? "Draft"}</p>
          </div>
        </header>
        <dl className="invoice-paper-meta">
          <div>
            <dt>Bill to</dt>
            <dd>{data.customer || "Customer name"}</dd>
          </div>
          <div>
            <dt>Issue date</dt>
            <dd>{displayDate(data.issueDate)}</dd>
          </div>
          <div>
            <dt>Due date</dt>
            <dd>{displayDate(data.dueDate)}</dd>
          </div>
        </dl>
        <table className="invoice-paper-items">
          <thead>
            <tr>
              <th scope="col">Description</th>
              <th scope="col">Qty</th>
              <th scope="col">Unit price</th>
              <th scope="col">Amount</th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((item, index) => (
              <tr key={index}>
                <td>{item.description || "Item description"}</td>
                <td>{item.quantity ?? "—"}</td>
                <td>
                  {item.unitPrice === undefined
                    ? "—"
                    : invoiceMoney(item.unitPrice)}
                </td>
                <td>
                  {item.amount === undefined ? "—" : invoiceMoney(item.amount)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <dl className="invoice-paper-totals">
          <div>
            <dt>Invoice total</dt>
            <dd>{invoiceMoney(data.total)}</dd>
          </div>
          {paid > 0 && (
            <div>
              <dt>Paid</dt>
              <dd>{invoiceMoney(paid)}</dd>
            </div>
          )}
          {credit > 0 && (
            <div>
              <dt>Credits</dt>
              <dd>{invoiceMoney(credit)}</dd>
            </div>
          )}
          {refunded > 0 && (
            <div>
              <dt>Refunds recorded</dt>
              <dd>{invoiceMoney(refunded)}</dd>
            </div>
          )}
          <div className="invoice-paper-balance">
            <dt>{balance < 0 ? "Refund due" : "Amount due"}</dt>
            <dd>{invoiceMoney(Math.abs(balance))}</dd>
          </div>
        </dl>
        <footer>
          <span>OneLedger</span>
          <span>Currency: INR</span>
        </footer>
      </article>
    </aside>
  );
}
