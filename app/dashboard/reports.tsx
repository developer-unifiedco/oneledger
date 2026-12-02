import { useState } from "react";
import { Dropdown } from "../components/dropdown";
import { downloadCSV } from "./download";
import {
  dateLabel,
  money,
  shift,
  sumEvents,
  sumMoney,
  type Ledger,
  type Posting,
} from "./model";
import { EventTable, Records, type Inspect } from "./ui";

const fullDate = (day: string) => dateLabel(day, { dateStyle: "medium" });

function Metrics({ values }: { values: [string, number][] }) {
  return (
    <dl className="report-metrics grid grid-cols-2 gap-3 sm:grid-cols-4">
      {values.map(([name, value]) => (
        <div key={name} className="min-w-0 rounded-xl bg-stone-100 px-3 py-3">
          <dt className="text-xs text-stone-700">{name}</dt>
          <dd className="mt-1 text-lg font-semibold tabular-nums break-words">
            {money(value)}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function statementRows(postings: Posting[]) {
  let runningPaise = 0;
  return postings.map((row) => {
    const amount =
      row.kind === "Invoice" || row.kind === "Refund"
        ? row.amount
        : -row.amount;
    runningPaise += Math.round(amount * 100);
    return { ...row, amount, balance: runningPaise / 100 };
  });
}

export function Statement({
  customer,
  ledger,
  inspect,
}: {
  customer: Ledger["customers"][number];
  ledger: Ledger;
  inspect: Inspect;
}) {
  const [invoiceId, setInvoiceId] = useState("");
  const invoice = customer.rows.find((row) => row.id === invoiceId);
  const postings = invoice
    ? ledger.postings.filter((row) => row.invoice === invoice.id)
    : ledger.postings.filter((row) => row.customer === customer.name);
  const rows = statementRows(postings);
  const billed = sumEvents(postings, "Invoice");
  const received = sumEvents(postings, "Payment");
  const refunded = sumEvents(postings, "Refund");
  const credits = sumEvents(postings, "Credit");
  const outstanding = invoice?.balance ?? customer.balance;
  const refundable = invoice ? (invoice.refundable ?? 0) : customer.refundable;

  return (
    <section className="tile register report-register">
      <header className="report-heading">
        <div>
          <h2
            id="selected-customer-name"
            tabIndex={-1}
            className="customer-statement-name"
          >
            {customer.name}
          </h2>
          <p className="sub">Customer statement</p>
        </div>
        {rows.length > 0 && (
          <button
            className="invoice-action invoice-secondary"
            onClick={() =>
              downloadCSV("oneledger-customer-statement.csv", [
                [
                  "Date",
                  "Customer",
                  "Invoice",
                  "Reference",
                  "Entry",
                  "Change (INR)",
                  "Running balance (INR)",
                ],
                ...rows.map((row) => [
                  row.day,
                  row.customer,
                  row.invoice,
                  row.reference ?? row.id,
                  row.kind,
                  row.amount,
                  row.balance,
                ]),
              ])
            }
          >
            Export CSV
          </button>
        )}
      </header>
      <div className="report-filters customer-statement-filters">
        <div>
          <label htmlFor="statement-invoice">Invoice</label>
          <Dropdown
            id="statement-invoice"
            label="Statement invoice"
            search="Search invoices"
            value={invoice?.id ?? ""}
            onChange={setInvoiceId}
            options={[
              { value: "", label: "All invoices" },
              ...customer.rows.map((row) => ({
                value: row.id,
                label: row.id,
              })),
            ]}
          />
        </div>
      </div>
      <Metrics
        values={[
          ["Billed", billed],
          ["Net received", sumMoney([received, -refunded])],
          ["Credits", credits],
          ["Outstanding", outstanding],
        ]}
      />
      {refundable > 0 && <p className="sub">Refund due {money(refundable)}</p>}
      <div className="table-scroll report-table">
        <table>
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">Invoice / reference</th>
              <th scope="col">Entry</th>
              <th scope="col">Change</th>
              <th scope="col">Running balance</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td>{fullDate(row.day)}</td>
                <td>
                  <button
                    className="record-link"
                    onClick={() =>
                      inspect({
                        title: row.invoice,
                        invoice: ledger.invoices.find(
                          (item) => item.id === row.invoice,
                        ),
                      })
                    }
                  >
                    {row.invoice}
                  </button>
                  {(row.reference || row.id !== row.invoice) && (
                    <small>{row.reference || row.id}</small>
                  )}
                </td>
                <td>{row.kind}</td>
                <td>{money(row.amount)}</td>
                <td>{money(row.balance)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function CollectionsReport({ ledger }: { ledger: Ledger }) {
  const [period, setPeriod] = useState("All dates");
  const [type, setType] = useState("All entries");
  const start =
    period === "Last 30 days"
      ? shift(ledger.asOf, -29)
      : ledger.asOf.slice(0, 7) + "-01";
  const cash = ledger.recent.filter(
    (row) =>
      (row.kind === "Payment" || row.kind === "Refund") &&
      (period === "All dates" || (row.day >= start && row.day <= ledger.asOf)),
  );
  const paid = sumEvents(cash, "Payment");
  const refunded = sumEvents(cash, "Refund");
  const visible = cash.filter(
    (row) => type === "All entries" || row.kind === type,
  );
  return (
    <section className="tile register report-register">
      <header className="report-heading">
        <div>
          <h2>Collections report</h2>
          <p className="sub">
            Track money received and returned. Credit notes appear on the
            customer statement.
          </p>
        </div>
        {visible.length > 0 && (
          <button
            className="invoice-action invoice-secondary"
            onClick={() =>
              downloadCSV("oneledger-collections.csv", [
                [
                  "Date",
                  "Invoice",
                  "Customer",
                  "Entry",
                  "Method",
                  "Reference",
                  "Cash movement (INR)",
                ],
                ...visible.map((row) => [
                  row.day,
                  row.invoice,
                  row.customer,
                  row.kind,
                  row.channel ?? "",
                  row.reference ?? row.id,
                  row.kind === "Refund" ? -row.amount : row.amount,
                ]),
              ])
            }
          >
            Export CSV
          </button>
        )}
      </header>
      <div className="report-filters">
        <div>
          <label htmlFor="collections-period">Date range</label>
          <Dropdown
            id="collections-period"
            label="Collections date range"
            value={period}
            onChange={setPeriod}
            options={["All dates", "This month", "Last 30 days"].map(
              (value) => ({ value, label: value }),
            )}
          />
        </div>
        <div>
          <label htmlFor="collections-entry">Entries shown</label>
          <Dropdown
            id="collections-entry"
            label="Collections entry type"
            value={type}
            onChange={setType}
            options={[
              { value: "All entries", label: "All entries" },
              { value: "Payment", label: "Payments" },
              { value: "Refund", label: "Refunds" },
            ]}
          />
        </div>
      </div>
      <Metrics
        values={[
          ["Received", paid],
          ["Refunded", refunded],
          ["Net collected", sumMoney([paid, -refunded])],
        ]}
      />
      <div className="report-table">
        <EventTable rows={visible} />
      </div>
    </section>
  );
}

export function OpenReceivables({
  ledger,
  inspect,
}: {
  ledger: Ledger;
  inspect: Inspect;
}) {
  const [bucket, setBucket] = useState("All open");
  const rows =
    bucket === "All open"
      ? ledger.openInvoices
      : (ledger.aging.find((row) => row.name === bucket)?.rows ?? []);
  return (
    <section className="tile register report-register">
      <header className="report-heading">
        <div>
          <h2>Open receivables</h2>
          <p className="sub">
            {rows.length} open ·{" "}
            {money(sumMoney(rows.map((row) => row.balance)))} outstanding
          </p>
        </div>
        <Dropdown
          appearance="compact"
          label="Receivables aging filter"
          value={bucket}
          onChange={setBucket}
          options={["All open", ...ledger.aging.map((row) => row.name)].map(
            (value) => ({ value, label: value }),
          )}
        />
      </header>
      <Records
        rows={[...rows].sort((a, b) => a.due.localeCompare(b.due))}
        inspect={inspect}
      />
    </section>
  );
}

function countForDate(rows: Ledger["openInvoices"], day: string) {
  return rows.filter((row) => row.due === day);
}

export function DueCalendar({
  ledger,
  inspect,
}: {
  ledger: Ledger;
  inspect: Inspect;
}) {
  const [week, setWeek] = useState(0);
  const [day, setDay] = useState(ledger.asOf);
  const anchor = shift(
    ledger.asOf,
    -((new Date(ledger.asOf).getUTCDay() + 6) % 7),
  );
  const first = shift(anchor, 7 * week);
  const days = Array.from({ length: 7 }, (_, index) => shift(first, index));
  const active = days.includes(day) ? day : first;
  const due = countForDate(ledger.openInvoices, active);
  const elsewhere = ledger.openInvoices
    .filter((row) => days.includes(row.due))
    .sort((a, b) => a.due.localeCompare(b.due));
  return (
    <section className="tile report-register due-calendar">
      <header className="report-heading">
        <div>
          <h2>Upcoming due dates</h2>
          <p className="sub">
            {dateLabel(first)} – {dateLabel(days[6])}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            className="invoice-action invoice-secondary"
            onClick={() => setWeek(week - 1)}
            aria-label="Previous week"
          >
            ‹
          </button>
          <button
            className="invoice-action invoice-secondary"
            onClick={() => {
              setWeek(0);
              setDay(ledger.asOf);
            }}
          >
            Today
          </button>
          <button
            className="invoice-action invoice-secondary"
            onClick={() => setWeek(week + 1)}
            aria-label="Next week"
          >
            ›
          </button>
        </div>
      </header>
      <div className="due-days grid grid-cols-7 gap-1 sm:gap-2">
        {days.map((date) => {
          const count = countForDate(ledger.openInvoices, date).length;
          return (
            <button
              key={date}
              aria-pressed={active === date}
              onClick={() => setDay(date)}
              aria-label={fullDate(date) + " · " + count + " due"}
              className="min-w-0 rounded-xl border border-stone-200 px-1 py-2 text-center aria-pressed:border-stone-900 aria-pressed:bg-stone-100"
            >
              <span className="block text-[10px] text-stone-700 sm:text-xs">
                {dateLabel(date, { weekday: "short" })}
              </span>
              <strong className="block text-sm sm:text-base">
                {Number(date.slice(-2))}
              </strong>
              <small>{count ? count + " due" : "—"}</small>
            </button>
          );
        })}
      </div>
      <p className="sub mt-4">
        {due.length
          ? money(sumMoney(due.map((row) => row.balance))) +
            " due on " +
            fullDate(active)
          : "No invoices due on " + fullDate(active) + "."}
      </p>
      {due.length > 0 ? (
        <Records rows={due} inspect={inspect} />
      ) : (
        elsewhere.length > 0 && (
          <div className="mt-3">
            <h3 className="text-sm font-medium">Other due dates this week</h3>
            <Records rows={elsewhere} inspect={inspect} />
          </div>
        )
      )}
    </section>
  );
}
