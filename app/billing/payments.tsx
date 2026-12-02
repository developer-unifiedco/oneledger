import { Dropdown } from "../components/dropdown";
import {
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import { dateLabel, recent } from "../dashboard/model";
import { EventTable } from "../dashboard/ui";
import { billingToday, invoiceMoney, paiseInput, parsePaise } from "./invoice";
import {
  decodePayments,
  adjustmentSnapshot,
  decodeAdjustments,
  PaymentError,
  paymentMethods,
  paymentSnapshot,
  recordPayment,
  subscribePayments,
  withBalances,
} from "./receivables";
import {
  decodeInvoices,
  emptyInvoiceSnapshot,
  invoiceSnapshot,
  subscribeInvoices,
} from "./store";

const samplePayments = recent.filter((row) => row.kind === "Payment");
const fullDate = (day: string) => dateLabel(day, { dateStyle: "medium" });

export function Payments() {
  const issuedSnapshot = useSyncExternalStore(
    subscribeInvoices,
    invoiceSnapshot,
    emptyInvoiceSnapshot,
  );
  const receivedSnapshot = useSyncExternalStore(
    subscribePayments,
    paymentSnapshot,
    emptyInvoiceSnapshot,
  );
  const payments = useMemo(
    () => decodePayments(receivedSnapshot),
    [receivedSnapshot],
  );
  const creditSnapshot = useSyncExternalStore(
    subscribePayments,
    adjustmentSnapshot,
    emptyInvoiceSnapshot,
  );
  const invoices = useMemo(
    () =>
      withBalances(
        decodeInvoices(issuedSnapshot),
        payments,
        decodeAdjustments(creditSnapshot),
      ),
    [issuedSnapshot, payments, creditSnapshot],
  );
  const open = invoices.filter((row) => row.balance > 0);
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const selected = open.find((row) => row.number === invoiceNumber);
  const [amount, setAmount] = useState("");
  const [day, setDay] = useState(billingToday);
  const [method, setMethod] =
    useState<(typeof paymentMethods)[number]>("Bank transfer");
  const [reference, setReference] = useState("");
  const [filter, setFilter] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState<{ field?: string; message: string }>();
  const [saving, setSaving] = useState(false);
  const request = useRef<string | null>(null);
  const pending = useRef(false);
  const amountInPaise = parsePaise(amount.trim());
  const leftover =
    selected && amountInPaise !== null && amountInPaise <= selected.balance
      ? selected.balance - amountInPaise
      : null;
  const rows = payments.map((payment) => ({
    ...payment,
    customer:
      invoices.find((row) => row.number === payment.invoice)?.customer ?? "",
  }));
  const term = filter.trim().toLowerCase();
  const matches = rows.filter((row) =>
    [row.invoice, row.customer, row.reference, row.method].some((value) =>
      value.toLowerCase().includes(term),
    ),
  );

  function showError(field: string, message: string) {
    setError({ field, message });
    requestAnimationFrame(() =>
      document.getElementById("payment-" + field)?.focus(),
    );
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending.current) return;
    if (!selected) {
      showError("invoice", "Choose an issued invoice.");
      return;
    }
    setNotice("");
    setError(undefined);
    if (
      amountInPaise === null ||
      amountInPaise <= 0 ||
      amountInPaise > selected.balance
    ) {
      showError(
        "amount",
        "Enter an amount greater than ₹0 and up to " +
          invoiceMoney(selected.balance) +
          ".",
      );
      return;
    }
    pending.current = true;
    setSaving(true);
    try {
      request.current ??= crypto.randomUUID();
      const payment = await recordPayment(request.current, {
        invoice: selected.number,
        amount: amountInPaise,
        day,
        method,
        reference,
      });
      setNotice(
        invoiceMoney(payment.amount) +
          " recorded against " +
          payment.invoice +
          ".",
      );
      request.current = null;
      setAmount("");
      setReference("");
      setFilter("");
      requestAnimationFrame(() => {
        const field = document.getElementById("payment-amount");
        (field ?? document.getElementById("payment-records-title"))?.focus({
          preventScroll: true,
        });
      });
    } catch (err) {
      if (err instanceof PaymentError) {
        request.current = null;
        showError(err.field, err.message);
      } else {
        setError({
          message:
            "Couldn’t save the payment. Check browser storage and try again.",
        });
      }
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  function clearFieldError(name: string) {
    setError((current) => (current?.field === name ? undefined : current));
  }

  function field(name: string) {
    return {
      id: "payment-" + name,
      name,
      "aria-invalid": error?.field === name,
      "aria-describedby": error?.field === name ? "payment-error" : undefined,
    };
  }

  return (
    <div className="payment-workspace">
      <section className="tile payment-entry">
        <h2>Record a payment</h2>
        <p className="payment-intro">
          Log a payment you’ve received against an issued invoice.
        </p>
        {open.length ? (
          <form onSubmit={submit} autoComplete="off" noValidate>
            <fieldset disabled={saving}>
              <label htmlFor="payment-invoice">Invoice</label>
              <Dropdown
                id="payment-invoice"
                label="Invoice"
                search="Search invoice number or customer"
                placeholder="Choose an invoice"
                value={selected?.number ?? null}
                disabled={saving}
                invalid={error?.field === "invoice"}
                describedBy={
                  error?.field === "invoice" ? "payment-error" : undefined
                }
                onChange={(number) => {
                  setInvoiceNumber(number);
                  setAmount("");
                  setError(undefined);
                }}
                options={open.map((row) => ({
                  value: row.number,
                  label: row.number + " · " + row.customer,
                  detail: invoiceMoney(row.balance),
                }))}
              />
              <dl className="payment-balances">
                <div>
                  <dt>Invoice total</dt>
                  <dd>{selected ? invoiceMoney(selected.total) : "—"}</dd>
                </div>
                <div>
                  <dt>Received</dt>
                  <dd>
                    {selected
                      ? invoiceMoney(selected.paid - selected.refunded)
                      : "—"}
                  </dd>
                </div>
                <div>
                  <dt>Outstanding</dt>
                  <dd>{selected ? invoiceMoney(selected.balance) : "—"}</dd>
                </div>
              </dl>
              <div className="invoice-toolbar payment-amount-label">
                <label htmlFor="payment-amount">Payment amount (₹)</label>
                <button
                  type="button"
                  className="record-link"
                  disabled={!selected}
                  onClick={() => {
                    if (selected) {
                      setAmount(paiseInput(selected.balance));
                      clearFieldError("amount");
                    }
                  }}
                >
                  Use full balance
                </button>
              </div>
              <input
                {...field("amount")}
                required
                inputMode="decimal"
                maxLength={17}
                value={amount}
                onChange={(event) => {
                  setAmount(event.target.value);
                  clearFieldError("amount");
                }}
              />
              <div className="payment-fields">
                <div>
                  <label htmlFor="payment-day">Payment date</label>
                  <input
                    {...field("day")}
                    type="date"
                    required
                    min={selected?.issueDate}
                    value={day}
                    onChange={(event) => {
                      setDay(event.target.value);
                      clearFieldError("day");
                    }}
                  />
                </div>
                <div>
                  <label htmlFor="payment-method">Method</label>
                  <Dropdown
                    id="payment-method"
                    label="Method"
                    value={method}
                    disabled={saving}
                    onChange={(value) => {
                      setMethod(value);
                      setError(undefined);
                    }}
                    options={paymentMethods.map((value) => ({
                      value,
                      label: value,
                    }))}
                  />
                </div>
              </div>
              <label htmlFor="payment-reference">
                Reference <small>(optional)</small>
              </label>
              <input
                {...field("reference")}
                maxLength={100}
                spellCheck={false}
                placeholder="e.g. bank transaction ID…"
                value={reference}
                onChange={(event) => {
                  setReference(event.target.value);
                  clearFieldError("reference");
                }}
              />
            </fieldset>
            <p className="invoice-error" id="payment-error" aria-live="polite">
              {error?.message}
            </p>
            <div className="invoice-toolbar payment-actions">
              <span>
                Balance after payment{" "}
                <strong>
                  {leftover === null ? "—" : invoiceMoney(leftover)}
                </strong>
              </span>
              <button
                type="submit"
                className="invoice-action invoice-primary"
                disabled={saving}
              >
                {saving ? "Recording…" : "Record payment"}
              </button>
            </div>
          </form>
        ) : (
          <div className="payment-empty">
            <p>
              {invoices.length
                ? "No outstanding invoice balances."
                : "Issue or import an invoice before recording a payment."}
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
            <h2 id="payment-records-title" tabIndex={-1}>
              Recorded payments
            </h2>
            <strong className="payment-total rounded-full bg-emerald-50 px-3 py-1.5 text-emerald-900">
              Received{" "}
              {invoiceMoney(
                payments.reduce((total, row) => total + row.amount, 0),
              )}
            </strong>
          </header>
          <div className="invoice-success" role="status">
            {notice}
          </div>
          {payments.length > 0 ? (
            <>
              <input
                className="filter"
                name="payment-filter"
                aria-label="Filter recorded payments"
                autoComplete="off"
                placeholder="Find an invoice or reference…"
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
              />
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Invoice / customer</th>
                      <th scope="col">Date</th>
                      <th scope="col">Method / reference</th>
                      <th scope="col">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {matches.map((row) => (
                      <tr key={row.id}>
                        <td>
                          {row.invoice}
                          <small>{row.customer}</small>
                        </td>
                        <td>{fullDate(row.day)}</td>
                        <td>
                          {row.method}
                          {row.reference && <small>{row.reference}</small>}
                        </td>
                        <td>{invoiceMoney(row.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {!matches.length && (
                <p className="empty">No matching payments.</p>
              )}
            </>
          ) : (
            <p className="sub">No payments recorded in this browser yet.</p>
          )}
        </section>
        <details className="tile invoice-samples">
          <summary>Sample payments ({samplePayments.length})</summary>
          <EventTable rows={samplePayments} />
        </details>
      </div>
    </div>
  );
}
