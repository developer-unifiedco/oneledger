import {
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import { Dropdown } from "../components/dropdown";
import { dateLabel, recent } from "../dashboard/model";
import { EventTable } from "../dashboard/ui";
import { billingToday, invoiceMoney, paiseInput, parsePaise } from "./invoice";
import {
  adjustmentSnapshot,
  decodeAdjustments,
  decodePayments,
  PaymentError,
  paymentSnapshot,
  recordAdjustment,
  remainingOnCredit,
  subscribePayments,
  withBalances,
} from "./receivables";
import {
  decodeInvoices,
  emptyInvoiceSnapshot,
  invoiceSnapshot,
  subscribeInvoices,
} from "./store";

const sampleCredits = recent.filter((row) => row.kind === "Credit");

export function CreditNotes() {
  const issued = useSyncExternalStore(
    subscribeInvoices,
    invoiceSnapshot,
    emptyInvoiceSnapshot,
  );
  const payments = useSyncExternalStore(
    subscribePayments,
    paymentSnapshot,
    emptyInvoiceSnapshot,
  );
  const credits = useSyncExternalStore(
    subscribePayments,
    adjustmentSnapshot,
    emptyInvoiceSnapshot,
  );
  const ledger = useMemo(() => decodeAdjustments(credits), [credits]);
  const invoices = useMemo(
    () =>
      withBalances(decodeInvoices(issued), decodePayments(payments), ledger),
    [issued, payments, ledger],
  );
  const creditable = invoices.filter((row) => row.total > row.credit);
  const notes = ledger.filter((row) => row.kind === "credit");
  const refunds = ledger.filter((row) => row.kind === "refund");
  const [invoiceId, setInvoiceId] = useState("");
  const [refundId, setRefundId] = useState("");
  const [amount, setAmount] = useState("");
  const [day, setDay] = useState(billingToday);
  const [reason, setReason] = useState("");
  const [reference, setReference] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState<{ field?: string; message: string }>();
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const request = useRef<string | null>(null);

  const credit = notes.find((row) => row.id === refundId);
  const invoice = invoices.find(
    (row) => row.number === (credit?.invoice ?? invoiceId),
  );
  const refund = Boolean(credit);
  const max = invoice
    ? credit
      ? Math.min(invoice.refundable, remainingOnCredit(credit, ledger))
      : invoice.total - invoice.credit
    : 0;
  const amountPaise = parsePaise(amount.trim());
  const dueAfterCredit =
    invoice && amountPaise && amountPaise <= max
      ? Math.max(0, invoice.balance - amountPaise)
      : null;

  function resetFields() {
    request.current = null;
    setAmount("");
    setReason("");
    setReference("");
    setError(undefined);
  }

  function openRefund(id: string) {
    resetFields();
    setStatus("");
    setRefundId(id);
    requestAnimationFrame(() =>
      document.getElementById("credit-amount")?.focus(),
    );
  }

  function showError(field: string, message: string) {
    setError({ field, message });
    requestAnimationFrame(() =>
      document.getElementById("credit-" + field)?.focus(),
    );
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending.current) return;
    setStatus("");
    setError(undefined);
    if (!invoice) {
      showError("invoice", "Choose an issued invoice.");
      return;
    }
    if (!amountPaise || amountPaise > max) {
      showError(
        "amount",
        max > 0
          ? "Enter an amount up to " + invoiceMoney(max) + "."
          : "No amount is available for this entry.",
      );
      return;
    }
    pending.current = true;
    setBusy(true);
    const common = { invoice: invoice.number, amount: amountPaise, day };
    try {
      request.current ??= crypto.randomUUID();
      const entry = await recordAdjustment(
        request.current,
        credit
          ? { ...common, kind: "refund", creditId: credit.id, reference }
          : { ...common, kind: "credit", reason },
      );
      setStatus(
        entry.kind === "credit"
          ? entry.number + " issued for " + entry.invoice + "."
          : invoiceMoney(entry.amount) + " refund recorded.",
      );
      resetFields();
      setRefundId("");
    } catch (err) {
      if (err instanceof PaymentError) {
        request.current = null;
        showError(err.field, err.message);
      } else
        setError({
          message:
            "Couldn’t save this entry. Check browser storage and try again.",
        });
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  function field(name: string) {
    return {
      id: "credit-" + name,
      name,
      "aria-invalid": error?.field === name,
      "aria-describedby": error?.field === name ? "credit-error" : undefined,
      onInput: () =>
        setError((current) => (current?.field === name ? undefined : current)),
    };
  }

  return (
    <div className="payment-workspace">
      <section className="tile payment-entry">
        <div className="invoice-toolbar">
          <h2>{refund ? "Record a refund" : "Issue a credit note"}</h2>
          {refund && (
            <button
              className="record-link"
              onClick={() => {
                setRefundId("");
                resetFields();
              }}
            >
              Back to credit note
            </button>
          )}
        </div>
        <p className="payment-intro">
          {refund
            ? "Log money already returned to the customer."
            : "Adjust an issued invoice for a return or billing correction."}
        </p>
        {creditable.length || credit ? (
          <form onSubmit={submit} autoComplete="off" noValidate>
            <fieldset disabled={busy}>
              {credit ? (
                <p className="payment-credit-link">
                  <strong>{credit.number}</strong> · {credit.invoice} ·{" "}
                  {invoice?.customer}
                </p>
              ) : (
                <>
                  <label htmlFor="credit-invoice">Invoice</label>
                  <Dropdown
                    id="credit-invoice"
                    label="Invoice"
                    search="Search invoice number or customer"
                    placeholder="Choose an invoice"
                    disabled={busy}
                    value={invoiceId || null}
                    invalid={error?.field === "invoice"}
                    describedBy={
                      error?.field === "invoice" ? "credit-error" : undefined
                    }
                    onChange={(value) => {
                      setInvoiceId(value);
                      resetFields();
                    }}
                    options={creditable.map((row) => ({
                      value: row.number,
                      label: row.number + " · " + row.customer,
                      detail: invoiceMoney(row.total - row.credit),
                    }))}
                  />
                </>
              )}
              <dl className="payment-balances">
                <div>
                  <dt>Invoice total</dt>
                  <dd>{invoice ? invoiceMoney(invoice.total) : "—"}</dd>
                </div>
                <div>
                  <dt>{refund ? "Refund balance" : "Amount due"}</dt>
                  <dd>
                    {invoice
                      ? invoiceMoney(
                          refund ? invoice.refundable : invoice.balance,
                        )
                      : "—"}
                  </dd>
                </div>
                <div>
                  <dt>
                    {refund ? "Available on this note" : "Available to credit"}
                  </dt>
                  <dd>{invoice ? invoiceMoney(max) : "—"}</dd>
                </div>
              </dl>
              <div className="payment-fields">
                <div>
                  <label htmlFor="credit-amount">
                    {refund ? "Refund amount (₹)" : "Credit amount (₹)"}
                  </label>
                  <input
                    {...field("amount")}
                    required
                    inputMode="decimal"
                    maxLength={17}
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="credit-day">
                    {refund ? "Refund date" : "Credit date"}
                  </label>
                  <input
                    {...field("day")}
                    required
                    type="date"
                    min={credit?.day ?? invoice?.issueDate}
                    value={day}
                    onChange={(event) => setDay(event.target.value)}
                  />
                </div>
              </div>
              {refund ? (
                <>
                  <label htmlFor="credit-reference">
                    Reference <small>(optional)</small>
                  </label>
                  <input
                    {...field("reference")}
                    maxLength={100}
                    spellCheck={false}
                    placeholder="e.g. refund transaction ID…"
                    value={reference}
                    onChange={(event) => setReference(event.target.value)}
                  />
                </>
              ) : (
                <>
                  <label htmlFor="credit-reason">Reason</label>
                  <input
                    {...field("reason")}
                    required
                    maxLength={200}
                    placeholder="e.g. Returned item…"
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                  />
                </>
              )}
            </fieldset>
            <p id="credit-error" className="invoice-error" aria-live="polite">
              {error?.message}
            </p>
            <div className="invoice-toolbar payment-actions">
              {refund ? (
                <button
                  type="button"
                  className="record-link"
                  disabled={!max}
                  onClick={() => setAmount(paiseInput(max))}
                >
                  Use refundable amount
                </button>
              ) : (
                <span>
                  Amount due after credit{" "}
                  <strong>
                    {dueAfterCredit === null
                      ? "—"
                      : invoiceMoney(dueAfterCredit)}
                  </strong>
                </span>
              )}
              <button
                className="invoice-action invoice-primary"
                disabled={busy}
              >
                {busy
                  ? "Saving…"
                  : refund
                    ? "Record refund"
                    : "Issue credit note"}
              </button>
            </div>
          </form>
        ) : (
          <div className="payment-empty">
            <p>
              {invoices.length
                ? "No issued invoices have an amount available to credit."
                : "Issue or import an invoice before adding a credit note."}
            </p>
            <a className="invoice-action invoice-secondary" href="#invoices">
              Go to invoices
            </a>
          </div>
        )}
      </section>
      <div className="invoice-workspace-main">
        <section className="tile register payment-register">
          <header className="invoice-toolbar">
            <h2>Credit and refund history</h2>
            <strong className="payment-total rounded-full bg-orange-50 px-3 py-1.5 text-orange-950">
              Credited{" "}
              {invoiceMoney(notes.reduce((sum, row) => sum + row.amount, 0))}
            </strong>
          </header>
          <p className="invoice-success" role="status">
            {status}
          </p>
          {notes.length ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th scope="col">Credit note / invoice</th>
                    <th scope="col">Date</th>
                    <th scope="col">Reason</th>
                    <th scope="col">Amount</th>
                    <th scope="col">Refund</th>
                  </tr>
                </thead>
                <tbody>
                  {notes.map((row) => {
                    const target = invoices.find(
                      (item) => item.number === row.invoice,
                    );
                    const canRefund =
                      target &&
                      Math.min(
                        target.refundable,
                        remainingOnCredit(row, ledger),
                      ) > 0;
                    return (
                      <tr key={row.id}>
                        <td>
                          {row.number}
                          <small>
                            {row.invoice} · {target?.customer}
                          </small>
                        </td>
                        <td>{dateLabel(row.day, { dateStyle: "medium" })}</td>
                        <td className="credit-history-text">{row.reason}</td>
                        <td>{invoiceMoney(row.amount)}</td>
                        <td>
                          {canRefund ? (
                            <button
                              className="record-link"
                              disabled={busy}
                              onClick={() => openRefund(row.id)}
                            >
                              Record refund
                            </button>
                          ) : (
                            "—"
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="sub">No credit notes issued in this browser yet.</p>
          )}
          {refunds.length > 0 && (
            <div className="table-scroll mt-4">
              <table>
                <caption className="pb-2 text-left font-medium">
                  Recorded refunds
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Credit note / invoice</th>
                    <th scope="col">Date</th>
                    <th scope="col">Reference</th>
                    <th scope="col">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {refunds.map((row) => (
                    <tr key={row.id}>
                      <td>
                        {notes.find((note) => note.id === row.creditId)?.number}
                        <small>{row.invoice}</small>
                      </td>
                      <td>{dateLabel(row.day, { dateStyle: "medium" })}</td>
                      <td className="credit-history-text">
                        {row.reference || "—"}
                      </td>
                      <td>{invoiceMoney(row.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        <details className="tile invoice-samples">
          <summary>Sample credit notes ({sampleCredits.length})</summary>
          <EventTable rows={sampleCredits} />
        </details>
      </div>
    </div>
  );
}
