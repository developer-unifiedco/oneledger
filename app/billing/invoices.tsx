import {
  useMemo,
  useSyncExternalStore,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { dateLabel, invoices as demoInvoices, shift } from "../dashboard/model";
import { Icon } from "../dashboard/ledger-icon";
import { Records } from "../dashboard/ui";
import {
  decodePayments,
  adjustmentSnapshot,
  decodeAdjustments,
  paymentSnapshot,
  subscribePayments,
  withBalances,
} from "./receivables";
import { InvoicePreview, type InvoicePreviewData } from "./invoice-preview";
import {
  decodeInvoices,
  emptyInvoiceSnapshot,
  importInvoices,
  invoiceSnapshot,
  issueBrowserInvoice,
  subscribeInvoices,
} from "./store";
import {
  invoiceMoney,
  billingToday,
  lineAmount,
  maxItems,
  validateInvoice,
  type InvoiceErrors,
  type InvoiceInput,
  type IssuedInvoice,
} from "./invoice";

type DraftItem = InvoiceInput["items"][number] & { key: string };
type Draft = Omit<InvoiceInput, "items"> & {
  requestKey: string;
  items: DraftItem[];
};
const draftKey = "oneledger-invoice-draft";
const newItem = (): DraftItem => ({
  key: crypto.randomUUID(),
  description: "",
  quantity: "1",
  unitPrice: "",
});

function newDraft(): Draft {
  const issueDate = billingToday();
  return {
    requestKey: crypto.randomUUID(),
    customer: "",
    issueDate,
    dueDate: shift(issueDate, 14),
    items: [newItem()],
  };
}

function savedDraft(): Draft | null {
  try {
    return JSON.parse(sessionStorage.getItem(draftKey) ?? "null");
  } catch {
    return null;
  }
}

function storeDraft(draft: Draft | null) {
  try {
    if (draft) sessionStorage.setItem(draftKey, JSON.stringify(draft));
    else sessionStorage.removeItem(draftKey);
  } catch {
    // The editor remains usable when the browser disables session storage.
  }
}

function Field({
  label,
  name,
  error,
  children,
}: {
  label: string;
  name: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <label htmlFor={name}>{label}</label>
      {children}
      {error && (
        <p id={name + "-error"} className="invoice-error">
          {error}
        </p>
      )}
    </div>
  );
}

function Composer({
  draft,
  update,
  issued,
  discard,
  previewInvoice,
}: {
  draft: Draft;
  update: (draft: Draft) => void;
  issued: (invoice: IssuedInvoice) => void;
  discard: () => void;
  previewInvoice: () => void;
}) {
  const [errors, setErrors] = useState<InvoiceErrors>({});
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const total = draft.items.reduce(
    (sum, item) =>
      sum + (lineAmount(item.quantity, item.unitPrice)?.amount ?? 0),
    0,
  );

  function setItem(
    index: number,
    field: keyof InvoiceInput["items"][number],
    value: string,
  ) {
    update({
      ...draft,
      items: draft.items.map((item, i) =>
        i === index ? { ...item, [field]: value } : item,
      ),
    });
  }

  function showErrors(next: InvoiceErrors) {
    setErrors(next);
    const first = Object.keys(next)[0];
    requestAnimationFrame(() => {
      (
        document.getElementById(first) ??
        document.getElementById("invoice-items-title")
      )?.focus();
    });
  }

  function field(name: string) {
    return {
      id: name,
      required: true,
      name,
      "aria-invalid": Boolean(errors[name]),
      "aria-describedby": errors[name] ? name + "-error" : undefined,
    };
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (submitting.current) return;
    const { errors: next, invoice } = validateInvoice(draft);
    if (!invoice) {
      showErrors(next);
      return;
    }
    setErrors({});
    setProblem("");
    submitting.current = true;
    setBusy(true);
    try {
      issued(await issueBrowserInvoice(draft.requestKey, invoice));
    } catch {
      setProblem(
        "Couldn’t save this invoice. Check that browser storage is available, then try again.",
      );
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return (
    <form
      className="tile invoice-composer"
      noValidate
      autoComplete="off"
      onSubmit={submit}
    >
      <div className="invoice-toolbar invoice-composer-heading">
        <h2>New invoice</h2>
        <button
          type="button"
          className="invoice-action invoice-secondary invoice-preview-jump"
          onClick={previewInvoice}
        >
          View preview
        </button>
      </div>
      <fieldset disabled={busy}>
        <div className="invoice-basics">
          <Field label="Customer" name="customer" error={errors.customer}>
            <input
              {...field("customer")}
              autoComplete="organization"
              maxLength={160}
              placeholder="e.g. Juniper Studio…"
              value={draft.customer}
              onChange={(e) => update({ ...draft, customer: e.target.value })}
            />
          </Field>
          <Field label="Issue date" name="issueDate" error={errors.issueDate}>
            <input
              {...field("issueDate")}
              type="date"
              value={draft.issueDate}
              onChange={(e) => update({ ...draft, issueDate: e.target.value })}
            />
          </Field>
          <Field label="Due date" name="dueDate" error={errors.dueDate}>
            <input
              {...field("dueDate")}
              type="date"
              min={draft.issueDate}
              value={draft.dueDate}
              onChange={(e) => update({ ...draft, dueDate: e.target.value })}
            />
          </Field>
        </div>
        <h3 id="invoice-items-title" tabIndex={-1}>
          Line items
        </h3>
        {draft.items.map((item, index) => (
          <div key={item.key} className="invoice-line">
            <Field
              label="Description"
              name={"description-" + index}
              error={errors["description-" + index]}
            >
              <input
                {...field("description-" + index)}
                maxLength={200}
                value={item.description}
                onChange={(e) => setItem(index, "description", e.target.value)}
              />
            </Field>
            <Field
              label="Quantity"
              name={"quantity-" + index}
              error={errors["quantity-" + index]}
            >
              <input
                {...field("quantity-" + index)}
                inputMode="numeric"
                maxLength={4}
                value={item.quantity}
                onChange={(e) => setItem(index, "quantity", e.target.value)}
              />
            </Field>
            <Field
              label="Unit price (₹)"
              name={"unitPrice-" + index}
              error={errors["unitPrice-" + index]}
            >
              <input
                {...field("unitPrice-" + index)}
                inputMode="decimal"
                maxLength={11}
                value={item.unitPrice}
                onChange={(e) => setItem(index, "unitPrice", e.target.value)}
              />
            </Field>
            <div className="invoice-line-total">
              <span>Amount</span>
              <strong>
                {invoiceMoney(
                  lineAmount(item.quantity, item.unitPrice)?.amount ?? 0,
                )}
              </strong>
            </div>
            <button
              type="button"
              className="round"
              aria-label={"Remove item " + (index + 1)}
              disabled={draft.items.length === 1}
              onClick={() => {
                update({
                  ...draft,
                  items: draft.items.filter((row) => row.key !== item.key),
                });
                requestAnimationFrame(() =>
                  document
                    .getElementById("description-" + Math.max(0, index - 1))
                    ?.focus(),
                );
              }}
            >
              <Icon name="close" size={15} />
            </button>
          </div>
        ))}
        <button
          type="button"
          className="invoice-action invoice-secondary"
          disabled={draft.items.length >= maxItems}
          onClick={() => {
            update({ ...draft, items: [...draft.items, newItem()] });
            requestAnimationFrame(() =>
              document
                .getElementById("description-" + draft.items.length)
                ?.focus(),
            );
          }}
        >
          <Icon name="plus" size={15} /> Add line item
        </button>
      </fieldset>
      <div className="invoice-total">
        <span>Total (INR)</span>
        <strong>{invoiceMoney(total)}</strong>
      </div>
      <div aria-live="polite">
        {errors.items && <p className="invoice-error">{errors.items}</p>}
        {problem && <p className="invoice-error">{problem}</p>}
      </div>
      <div className="invoice-toolbar">
        <button
          type="button"
          className="invoice-action invoice-secondary"
          disabled={busy}
          onClick={discard}
        >
          Discard invoice
        </button>
        <button
          type="submit"
          className="invoice-action invoice-primary"
          disabled={busy}
        >
          {busy ? "Issuing…" : "Issue invoice"}
        </button>
      </div>
    </form>
  );
}

export function Invoices() {
  const snapshot = useSyncExternalStore(
    subscribeInvoices,
    invoiceSnapshot,
    emptyInvoiceSnapshot,
  );
  const received = useSyncExternalStore(
    subscribePayments,
    paymentSnapshot,
    emptyInvoiceSnapshot,
  );
  const credits = useSyncExternalStore(
    subscribePayments,
    adjustmentSnapshot,
    emptyInvoiceSnapshot,
  );
  const invoices = useMemo(
    () =>
      withBalances(
        decodeInvoices(snapshot),
        decodePayments(received),
        decodeAdjustments(credits),
      ),
    [snapshot, received, credits],
  );
  const [draft, setDraft] = useState<Draft | null>(savedDraft);
  const [selected, setSelected] = useState<string>();
  const [status, setStatus] = useState("");
  const [importError, setImportError] = useState("");
  const [importing, setImporting] = useState(false);
  const [term, setTerm] = useState("");
  const [sampleTerm, setSampleTerm] = useState("");
  const newButton = useRef<HTMLButtonElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const previewHeading = useRef<HTMLHeadingElement>(null);

  function updateDraft(value: Draft | null) {
    storeDraft(value);
    setDraft(value);
  }

  function focusPreview() {
    requestAnimationFrame(() => {
      const heading = previewHeading.current;
      heading?.focus({ preventScroll: true });
      if (window.matchMedia("(max-width: 1050px)").matches) {
        heading?.scrollIntoView({ block: "start" });
      }
    });
  }

  function showPreview(number: string) {
    setSelected(number);
    focusPreview();
  }

  const sample =
    demoInvoices.find((row) => row.id === (selected ?? "INV-0001")) ??
    demoInvoices[0];
  const selectedInvoice =
    invoices.find((row) => row.number === selected) ??
    (!selected ? invoices[0] : undefined);
  const sampleTotal = sample.amount * 100;
  const savedPreview: InvoicePreviewData = selectedInvoice ?? {
    number: sample.id,
    customer: sample.customer,
    issueDate: sample.day,
    dueDate: sample.due,
    items: [
      {
        description: "Sample billed item",
        quantity: 1,
        unitPrice: sampleTotal,
        amount: sampleTotal,
      },
    ],
    total: sampleTotal,
    paid: sample.paid * 100,
    credit: sample.credit * 100,
    sample: true,
  };

  const draftItems = draft?.items.map((item) => ({
    description: item.description,
    ...lineAmount(item.quantity, item.unitPrice),
  }));
  const preview: InvoicePreviewData = draft
    ? {
        customer: draft.customer,
        issueDate: draft.issueDate,
        dueDate: draft.dueDate,
        items: draftItems ?? [],
        total:
          draftItems?.reduce((total, item) => total + (item.amount ?? 0), 0) ??
          0,
      }
    : savedPreview;
  const printable = draft ? Boolean(validateInvoice(draft).invoice) : true;
  const rows = invoices.filter((row) =>
    (row.number + " " + row.customer)
      .toLowerCase()
      .includes(term.trim().toLowerCase()),
  );

  async function loadBackup(file: File) {
    setImportError("");
    setStatus("");
    setImporting(true);
    try {
      await importInvoices(file);
      setTerm("");
      setStatus("Invoice backup imported.");
    } catch (error) {
      setImportError(
        error instanceof Error
          ? error.message
          : "Couldn’t import the invoice backup.",
      );
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="invoice-workspace">
      <div className="invoice-workspace-main">
        {draft ? (
          <Composer
            draft={draft}
            update={updateDraft}
            previewInvoice={focusPreview}
            discard={() => {
              updateDraft(null);
              requestAnimationFrame(() => newButton.current?.focus());
            }}
            issued={(row) => {
              setTerm("");
              setStatus("Invoice " + row.number + " issued.");
              updateDraft(null);
              showPreview(row.number);
            }}
          />
        ) : (
          <>
            <section className="tile register invoice-register">
              <header className="invoice-toolbar">
                <h2>Issued invoices</h2>
                <div className="invoice-register-actions">
                  <input
                    hidden
                    ref={fileInput}
                    type="file"
                    accept=".json,application/json"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      event.target.value = "";
                      if (file) void loadBackup(file);
                    }}
                  />
                  <button
                    type="button"
                    className="invoice-action invoice-secondary"
                    disabled={importing}
                    onClick={() => fileInput.current?.click()}
                  >
                    {importing ? "Importing…" : "Import backup"}
                  </button>
                  <button
                    ref={newButton}
                    className="invoice-action invoice-primary"
                    onClick={() => {
                      setStatus("");
                      setImportError("");
                      updateDraft(newDraft());
                      requestAnimationFrame(() =>
                        document.getElementById("customer")?.focus(),
                      );
                    }}
                  >
                    <Icon name="plus" size={16} /> New invoice
                  </button>
                </div>
              </header>
              <div aria-live="polite">
                {status && <p className="invoice-success">{status}</p>}
                {importError && <p className="invoice-error">{importError}</p>}
              </div>
              {invoices.length ? (
                <>
                  <input
                    className="filter"
                    name="invoice-filter"
                    autoComplete="off"
                    aria-label="Filter issued invoices"
                    placeholder="Find an invoice…"
                    value={term}
                    onChange={(event) => setTerm(event.target.value)}
                  />
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th scope="col">Invoice</th>
                          <th scope="col">Issued</th>
                          <th scope="col">Due</th>
                          <th scope="col">Total</th>
                          <th scope="col">Outstanding</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((row) => (
                          <tr
                            key={row.number}
                            className={
                              selectedInvoice?.number === row.number
                                ? "invoice-selected"
                                : undefined
                            }
                          >
                            <td>
                              <button
                                className="record-link"
                                aria-current={
                                  selectedInvoice?.number === row.number ||
                                  undefined
                                }
                                onClick={() => showPreview(row.number)}
                              >
                                {row.number}
                              </button>
                              <small>{row.customer}</small>
                            </td>
                            <td>{dateLabel(row.issueDate)}</td>
                            <td>{dateLabel(row.dueDate)}</td>
                            <td>{invoiceMoney(row.total)}</td>
                            <td>
                              {row.refundable
                                ? "Refund due " + invoiceMoney(row.refundable)
                                : row.balance
                                  ? invoiceMoney(row.balance)
                                  : row.credit
                                    ? "Settled"
                                    : "Paid"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {!rows.length && (
                    <p className="empty">No matching invoices.</p>
                  )}
                </>
              ) : (
                <p className="sub">No issued invoices in this browser yet.</p>
              )}
            </section>
            <details className="tile invoice-samples">
              <summary>Sample invoices ({demoInvoices.length})</summary>
              <input
                className="filter"
                aria-label="Filter sample invoices"
                name="sample-invoice-filter"
                placeholder="Find a sample invoice…"
                autoComplete="off"
                value={sampleTerm}
                onChange={(event) => setSampleTerm(event.target.value)}
              />
              <Records
                rows={demoInvoices.filter((row) =>
                  (row.id + " " + row.customer)
                    .toLowerCase()
                    .includes(sampleTerm.trim().toLowerCase()),
                )}
                inspect={(detail) => {
                  if (detail.invoice) showPreview(detail.invoice.id);
                }}
              />
            </details>
          </>
        )}
      </div>
      <InvoicePreview
        data={preview}
        heading={previewHeading}
        printable={printable}
      />
    </div>
  );
}
