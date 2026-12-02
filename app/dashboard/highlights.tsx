import { useState } from "react";
import {
  countries,
  compact,
  balanceTotal,
  money,
  dateLabel,
  type Ledger,
  type Channel,
} from "./model";
import { Icon, type IconName } from "./ledger-icon";
import { Count, Round, type Inspect } from "./ui";

const channelIcons: Record<Channel, IconName> = {
  Bank: "bank",
  UPI: "upi",
  Card: "card",
  Cash: "wallet",
};

function Velocity({ inspect, ledger }: { inspect: Inspect; ledger: Ledger }) {
  const { channels, invoices, postings } = ledger;
  const [channel, setChannel] = useState<Channel | null>(null);
  const receipts = postings.filter(
    (row) => row.kind === "Payment" && (!channel || row.channel === channel),
  );
  const issueDays = new Map(invoices.map((row) => [row.id, row.day]));
  const days = Math.round(
    receipts.reduce(
      (sum, row) =>
        sum +
        (Date.parse(row.day) - Date.parse(issueDays.get(row.invoice)!)) /
          86400000,
      0,
    ) / Math.max(1, receipts.length),
  );
  const ratio = Math.min(1, days / 30);
  const show = () =>
    inspect({
      title: channel ? channel + " receipts" : "Payment receipts",
      subtitle:
        "Average days from invoice issue to receipt · all recorded receipts",
      events: [...receipts].reverse(),
    });
  return (
    <section className="tile velocity">
      <header>
        <h2>Payment performance</h2>
        <Round label="Inspect payment performance" icon="plus" onClick={show} />
      </header>
      <div className="velocity-body">
        <div>
          <small>Avg. time to collect:</small>
          <div className="flex items-center gap-2">
            <strong className="large-number">
              {receipts.length ? <Count value={days} /> : "—"}
            </strong>
            {receipts.length > 0 && (
              <span className="badge good">
                <Icon name="trend" size={12} />
                {days <= 15 ? "Fast" : "Steady"}
              </span>
            )}
          </div>
          <small>Days per receipt</small>
        </div>
        <svg
          className="gauge"
          viewBox="0 0 180 104"
          role="img"
          aria-label={days + " days on a 30 day scale"}
        >
          <defs>
            <linearGradient id="warm-arc">
              <stop stopColor="var(--tint)" />
              <stop offset=".55" stopColor="var(--accent)" />
              <stop offset="1" stopColor="var(--deep)" />
            </linearGradient>
          </defs>
          <path className="gauge-track" d="M14 89a76 76 0 0 1 152 0" />
          <path
            className="gauge-value"
            pathLength="100"
            strokeDasharray={ratio * 100 + " 100"}
            d="M14 89a76 76 0 0 1 152 0"
          />
          <g
            style={{
              transform: "rotate(" + (-90 + ratio * 180) + "deg)",
              transformOrigin: "90px 88px",
            }}
            className="needle"
          >
            <path d="m89 36-6 19 8-4 6 3z" fill="#191816" />
          </g>
        </svg>
      </div>
      <div className="channel-row">
        {channels.map((c, i) => (
          <button
            key={c}
            className={"channel ch" + i}
            aria-label={"Filter by " + c}
            aria-pressed={channel === c}
            onClick={() => setChannel(channel === c ? null : c)}
          >
            <Icon name={channelIcons[c]} size={20} />
            <sup>{postings.filter((r) => r.channel === c).length}</sup>
          </button>
        ))}
        <button className="channel-detail" onClick={show}>
          <span className="cross-logo">✣</span>
          <span>
            <b>{channel ?? "All payments"}</b>
            <small>
              {receipts.length} {receipts.length === 1 ? "receipt" : "receipts"}
            </small>
          </span>
          <Icon name="diagonal" size={14} />
        </button>
      </div>
    </section>
  );
}
export function Highlights({
  inspect,
  ledger,
}: {
  inspect: Inspect;
  ledger: Ledger;
}) {
  const { asOf, customers, invoices, openInvoices, overdue, sample } = ledger;
  const largest = customers
    .filter((row) => row.balance > 0)
    .sort((a, b) => b.balance - a.balance)
    .slice(0, 4);
  const [note, setNote] = useState(0);
  const [country, setCountry] = useState(0);
  const notes = [
    {
      label: "Overdue invoices",
      title: overdue.length
        ? compact(balanceTotal(overdue)) + " is past due"
        : "No invoices past due",
      foot:
        overdue.length === 1
          ? "1 invoice to review"
          : overdue.length + " invoices to review",
      rows: overdue,
    },
    {
      label: "Part-paid invoices",
      title: "Follow up on partial payments",
      foot: "Open balances after the first payment",
      rows: openInvoices.filter((i) => i.paid > 0),
    },
    {
      label: "Applied credits",
      title: "Returns reduced customer balances",
      foot: "Invoices with credit notes",
      rows: invoices.filter((i) => i.credit > 0),
    },
  ];
  const active = notes[note];
  const geo = countries[country];
  const rows = invoices.filter((row) => row.country === geo.code);
  const accounts = customers.filter((c) => c.country === geo.code);
  const inspectOpen = () =>
    inspect({
      title: "Open invoices",
      subtitle:
        money(balanceTotal(openInvoices)) + " outstanding as of " + asOf,
      invoices: openInvoices,
    });
  const inspectRegion = () =>
    inspect({
      title: geo.name + " · customer invoices",
      subtitle:
        accounts.length +
        " customers · " +
        money(balanceTotal(rows)) +
        " outstanding",
      invoices: rows,
    });
  return (
    <div className="highlights">
      <Velocity inspect={inspect} ledger={ledger} />
      <section className="tile action-card">
        <header>
          <h2>
            Manage
            <br />
            invoices
          </h2>
          <Round
            icon="diagonal"
            label="Open invoice register"
            onClick={() => {
              window.location.hash = "invoices";
            }}
          />
        </header>
        <button className="action-pill" onClick={inspectOpen}>
          <i>
            <Icon name="plus" size={15} />
          </i>
          Review open
        </button>
        <div className="action-total">
          <strong>
            <Count value={openInvoices.length} />
          </strong>
          <span>
            Invoices with
            <br />a balance
          </span>
        </div>
      </section>
      <section className="tile notes-card">
        <header>
          <h2>
            Billing
            <br />
            insights
          </h2>
          <Round
            label="Next billing insight"
            icon="plus"
            onClick={() => setNote((note + 1) % notes.length)}
          />
        </header>
        <div className="note-stack">
          <button
            className="paper-note"
            key={note}
            onClick={() =>
              inspect({
                title: active.label,
                subtitle: active.foot,
                invoices: active.rows,
              })
            }
          >
            <div className="flex justify-between items-center">
              <span className="tiny-pill">
                <Icon name="clock" size={11} />
                {dateLabel(asOf)}
              </span>
              <span>···</span>
            </div>
            <strong>{active.title}</strong>
            <small>
              <i />
              {active.foot}
            </small>
          </button>
        </div>
      </section>
      {!sample ? (
        <section className="tile region-card">
          <header>
            <h2>
              Outstanding
              <br />
              by customer
            </h2>
            <a
              className="round"
              href="#customer-statement"
              aria-label="Open customer statements"
            >
              <Icon name="diagonal" />
            </a>
          </header>
          {largest.length === 0 ? (
            <p className="sub">No customer balances due.</p>
          ) : (
            <div className="ranking">
              <p className="sub">
                Total due <strong>{money(balanceTotal(openInvoices))}</strong>
              </p>
              {largest.map((row) => (
                <button
                  key={row.name}
                  onClick={() =>
                    inspect({
                      title: row.name,
                      invoices: row.rows.filter(
                        (invoice) => invoice.balance > 0,
                      ),
                    })
                  }
                >
                  <span>
                    {row.name}
                    <b>{money(row.balance)}</b>
                  </span>
                  <i>
                    <em
                      style={{
                        width: (100 * row.balance) / largest[0].balance + "%",
                        background: "var(--accent)",
                      }}
                    />
                  </i>
                </button>
              ))}
            </div>
          )}
        </section>
      ) : (
        <section className="tile region-card">
          <header>
            <h2>
              Top customers
              <br />
              by country
            </h2>
            <Round
              icon="diagonal"
              label="Inspect country invoices"
              onClick={inspectRegion}
            />
          </header>
          <div className="map">
            <svg
              className="streets"
              width="100%"
              height="100%"
              aria-hidden="true"
            >
              <defs>
                <pattern
                  id="blocks"
                  width="102"
                  height="76"
                  patternUnits="userSpaceOnUse"
                >
                  <rect
                    x="4"
                    y="7"
                    rx="9"
                    width="90"
                    height="57"
                    fill="#e6e6e4"
                  />
                  <path d="M0 0v76m0-3h102" stroke="white" strokeWidth="5" />
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill="url(#blocks)" />
              <path
                d="M-30 220 600 -80"
                stroke="white"
                strokeWidth="8"
                opacity=".85"
              />
            </svg>
            <div className="flags">
              {countries.map((c, i) => (
                <button
                  key={c.code}
                  title={c.name}
                  aria-label={"Show " + c.name}
                  aria-pressed={country === i}
                  onClick={() => setCountry(i)}
                >
                  {c.flag}
                </button>
              ))}
            </div>
            <div
              className="map-pin"
              style={{ left: geo.x + "%", top: geo.y + "%" }}
            >
              <span>{geo.flag}</span>
            </div>
            <button className="map-result" onClick={inspectRegion}>
              <i>{geo.flag}</i>
              <strong>{accounts.length}</strong>
              <small>{geo.name}</small>
              <b>
                <Icon name="diagonal" size={13} />
              </b>
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
