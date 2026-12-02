import { Dropdown } from "../components/dropdown";
import { useState } from "react";
import {
  balanceTotal,
  compact,
  dateLabel,
  money,
  sumEvents,
  type Ledger,
  type Kind,
} from "./model";
import { Icon } from "./ledger-icon";
import { type Inspect } from "./ui";

const tones = [
  "var(--deep)",
  "var(--accent)",
  "var(--light)",
  "var(--tint)",
  "#65625f",
];
export function Analytics({
  inspect,
  ledger,
}: {
  inspect: Inspect;
  ledger: Ledger;
}) {
  const {
    aging,
    channels,
    customers,
    invoices,
    monthsSeries,
    openInvoices,
    postings,
    recent,
  } = ledger;
  const [activity, setActivity] = useState("All entries");
  const monthData = monthsSeries(6);
  const cash = sumEvents(postings, "Payment");
  const net = sumEvents(postings, "Invoice") - sumEvents(postings, "Credit");
  const refunded = sumEvents(postings, "Refund");
  const pct = net > 0 ? Math.round((100 * (cash - refunded)) / net) : null;
  const mix = channels.map((channel) => ({
    name: channel,
    events: postings.filter((r) => r.channel === channel),
  }));
  const shares = mix.map((m) =>
    cash > 0 ? (100 * sumEvents(m.events, "Payment")) / cash : 0,
  );
  const gradient = shares
    .map((share, i) => {
      const start = shares.slice(0, i).reduce((sum, value) => sum + value, 0);
      return tones[i] + " " + start + "% " + (start + share) + "%";
    })
    .join(",");
  const max = Math.max(1, ...monthData.flatMap((m) => [m.Invoice, m.Payment]));
  return (
    <div className="analytics-grid">
      <section className="tile analysis">
        <h2>Collection efficiency</h2>
        <p className="sub">Net receipts against net billed</p>
        <div className="split-chart">
          <div
            className="ring"
            style={{
              background: `conic-gradient(var(--accent) ${Math.min(100, pct ?? 0)}%,#eeedeb 0)`,
            }}
          >
            <div>
              <strong>{pct === null ? "—" : pct + "%"}</strong>
              <small>collected</small>
            </div>
          </div>
          <div className="legend">
            <button
              onClick={() =>
                inspect({
                  title: "Collected payments",
                  events: postings.filter((r) => r.kind === "Payment"),
                })
              }
            >
              <i style={{ background: tones[1] }} />
              Received<b>{compact(cash)}</b>
            </button>
            <button
              onClick={() =>
                inspect({
                  title: "Outstanding invoices",
                  invoices: openInvoices,
                })
              }
            >
              <i style={{ background: "#c8c7c3" }} />
              Open<b>{compact(balanceTotal(openInvoices))}</b>
            </button>
            <button
              onClick={() =>
                inspect({
                  title: "Credit notes",
                  events: postings.filter((r) => r.kind === "Credit"),
                })
              }
            >
              Credits<b>{compact(sumEvents(postings, "Credit"))}</b>
            </button>
            {refunded > 0 && (
              <button
                onClick={() =>
                  inspect({
                    title: "Refunds",
                    events: postings.filter((row) => row.kind === "Refund"),
                  })
                }
              >
                Refunds<b>{money(refunded)}</b>
              </button>
            )}
          </div>
        </div>
      </section>
      <section className="tile analysis">
        <h2>Payment mix</h2>
        <p className="sub">Collections by payment method</p>
        <div className="split-chart">
          <div
            className="ring"
            style={{
              background:
                cash > 0 ? "conic-gradient(" + gradient + ")" : "#eeedeb",
            }}
          >
            <div>
              <strong>{compact(cash)}</strong>
              <small>received</small>
            </div>
          </div>
          <div className="legend">
            {mix.map((m, i) => (
              <button
                key={m.name}
                onClick={() =>
                  inspect({ title: m.name + " payments", events: m.events })
                }
              >
                <i style={{ background: tones[i] }} />
                {m.name}
                <b>{compact(sumEvents(m.events, "Payment"))}</b>
              </button>
            ))}
          </div>
        </div>
      </section>
      <section className="tile analysis">
        <h2>Billed vs. received</h2>
        <p className="sub">Monthly invoice and receipt totals</p>
        <div className="compare-legend">
          <i />
          Billed <i />
          Received
        </div>
        <div className="paired-chart">
          {monthData.map((m) => (
            <button
              key={m.start}
              aria-label={
                m.label +
                ": " +
                money(m.Invoice) +
                " billed, " +
                money(m.Payment) +
                " received"
              }
              title={
                money(m.Invoice) + " billed · " + money(m.Payment) + " received"
              }
              onClick={() =>
                inspect({
                  title: m.label + " · ledger entries",
                  events: m.rows,
                })
              }
            >
              <i
                style={{ height: Math.max(2, (m.Invoice / max) * 100) + "%" }}
              />
              <i
                style={{ height: Math.max(2, (m.Payment / max) * 100) + "%" }}
              />
              <small>{m.label}</small>
            </button>
          ))}
        </div>
      </section>
      <section className="tile analysis">
        <header>
          <h2>Recent activity</h2>
          <Dropdown
            appearance="compact"
            label="Filter recent activity"
            value={activity}
            onChange={setActivity}
            options={[
              "All entries",
              "Invoice",
              "Payment",
              "Credit",
              "Refund",
            ].map((value) => ({ value, label: value }))}
          />
        </header>
        <p className="sub">Latest changes to your ledger</p>
        {!recent.some(
          (row) => activity === "All entries" || row.kind === activity,
        ) && <p className="sub">No activity for this filter.</p>}
        <div className="activity-list">
          {recent
            .filter(
              (r) =>
                activity === "All entries" || r.kind === (activity as Kind),
            )
            .slice(0, 4)
            .map((r, i) => (
              <button
                key={r.id}
                onClick={() =>
                  inspect({
                    title: r.invoice,
                    invoice: invoices.find((inv) => inv.id === r.invoice),
                  })
                }
              >
                <i
                  style={{
                    background: ["#ffdfcc", "#dceada", "#dfdcf5", "#fae8aa"][i],
                  }}
                >
                  {r.customer
                    .split(" ")
                    .map((w) => w[0])
                    .slice(0, 2)
                    .join("")}
                </i>
                <span>
                  <b>{r.customer}</b>
                  <small>
                    {r.kind} · {r.id}
                  </small>
                </span>
                <strong>
                  {compact(r.amount)}
                  <small>{dateLabel(r.day)}</small>
                </strong>
              </button>
            ))}
        </div>
      </section>
      <section className="tile analysis">
        <h2>Receivables aging</h2>
        <p className="sub">
          {openInvoices.length} open invoices · by days past due
        </p>
        <div className="ranking">
          {aging.map((a, i) => (
            <button
              key={a.name}
              onClick={() =>
                inspect({ title: "Aging · " + a.name, invoices: a.rows })
              }
            >
              <span>
                {a.name}
                <b>{compact(balanceTotal(a.rows))}</b>
              </span>
              <i>
                <em
                  style={{
                    width:
                      (100 * balanceTotal(a.rows)) /
                        Math.max(
                          1,
                          ...aging.map((bucket) => balanceTotal(bucket.rows)),
                        ) +
                      "%",
                    background: tones[i],
                  }}
                />
              </i>
            </button>
          ))}
        </div>
      </section>
      <section className="tile analysis">
        <header>
          <h2>Top customers</h2>
          <a href="#customer-statement" className="control">
            See all <Icon name="diagonal" size={12} />
          </a>
        </header>
        <p className="sub">
          {customers.length
            ? "Ranked by invoiced value"
            : "Customers appear when you issue an invoice."}
        </p>
        <div className="ranking">
          {customers.slice(0, 4).map((c, i) => (
            <button
              key={c.name}
              onClick={() =>
                inspect({
                  title: c.name,
                  subtitle:
                    "Customer invoices · " + money(c.balance) + " outstanding",
                  invoices: c.rows,
                })
              }
            >
              <span>
                {c.name}
                <b>{compact(c.billed)}</b>
              </span>
              <i>
                <em
                  style={{
                    width: (c.billed / customers[0].billed) * 100 + "%",
                    background: tones[i],
                  }}
                />
              </i>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
