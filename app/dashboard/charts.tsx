import { Dropdown } from "../components/dropdown";
import { useState } from "react";
import { compact, money, type Ledger } from "./model";
import { downloadCSV } from "./download";
import { Round, type Inspect } from "./ui";

export function RevenueChart({
  inspect,
  ledger,
}: {
  inspect: Inspect;
  ledger: Ledger;
}) {
  const [kind, setKind] = useState<"Invoice" | "Payment" | "Credit" | "Refund">(
    "Invoice",
  );
  const [period, setPeriod] = useState(7);
  const [picked, setPicked] = useState<string>();
  const months = ledger.monthsSeries(period);
  const peak = Math.max(...months.map((m) => m[kind]));
  const magnitude = 10 ** Math.floor(Math.log10(Math.max(0.01, peak / 5)));
  const step = Math.ceil(peak / 5 / magnitude) * magnitude;
  const max = step * 5 || 100;
  const active = months.some((m) => m.start === picked)
    ? picked
    : months.find((m) => m[kind] === peak)?.start;
  return (
    <section className="tile chart-card">
      <header>
        <Dropdown
          appearance="title"
          label="Chart metric"
          value={kind}
          onChange={setKind}
          options={[
            { value: "Invoice", label: "Invoice volume" },
            { value: "Payment", label: "Cash collected" },
            { value: "Credit", label: "Credit notes" },
            { value: "Refund", label: "Refunds" },
          ]}
        />
        <div className="flex gap-2 items-center">
          <Dropdown
            appearance="compact"
            label="Chart date range"
            value={String(period)}
            onChange={(value) => setPeriod(Number(value))}
            options={[3, 6, 7].map((n) => ({
              value: String(n),
              label: "Last " + n + " months",
            }))}
          />
          <Round
            label="Export chart CSV"
            icon="export"
            onClick={() =>
              downloadCSV("oneledger-monthly-billing.csv", [
                [
                  "Month",
                  "Invoiced INR",
                  "Received INR",
                  "Credited INR",
                  "Refunded INR",
                ],
                ...months.map((m) => [
                  m.start.slice(0, 7),
                  m.Invoice,
                  m.Payment,
                  m.Credit,
                  m.Refund,
                ]),
              ])
            }
          />
        </div>
      </header>
      <div className="plot">
        <div className="gridlines">
          {[5, 4, 3, 2, 1, 0].map((i) => (
            <div key={i}>
              <small>{compact((i * max) / 5)}</small>
              <i />
            </div>
          ))}
        </div>
        <div className="bars">
          {months.map((m) => (
            <button
              className={"bar-button " + (active === m.start ? "active" : "")}
              key={m.start}
              aria-label={m.label + " · " + money(m[kind]) + " · view entries"}
              onPointerEnter={() => setPicked(m.start)}
              onFocus={() => setPicked(m.start)}
              onClick={() =>
                inspect({
                  title:
                    m.label +
                    " · " +
                    {
                      Invoice: "Invoices",
                      Payment: "Collections",
                      Credit: "Credits",
                      Refund: "Refunds",
                    }[kind],
                  subtitle: money(m[kind]) + " · " + m.start.slice(0, 4),
                  events: m.rows.filter((r) => r.kind === kind),
                })
              }
            >
              <span
                className="bar"
                style={{ height: Math.max(1, (m[kind] / max) * 100) + "%" }}
              >
                <span className="bar-tip">{compact(m[kind])}</span>
              </span>
              <span className="axis-month">{m.label}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
