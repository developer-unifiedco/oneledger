import { Dropdown } from "../components/dropdown";
import { useState } from "react";
import {
  compact,
  money,
  times,
  shift,
  dateLabel,
  followups,
  balanceTotal,
  type Ledger,
} from "./model";
import { downloadCSV } from "./download";
import { Icon } from "./ledger-icon";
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
export function Schedule({ inspect }: { inspect: Inspect }) {
  const [week, setWeek] = useState(0);
  const [selection, setSelection] = useState<{
    day: string;
    slot: number;
  } | null>({ day: "2026-12-02", slot: 1 });
  const first = shift("2026-11-30", week * 7);
  const days = Array.from({ length: 7 }, (_, i) => shift(first, i));
  const matches = selection
    ? followups.filter(
        (f) => f.day === selection.day && f.slot === selection.slot,
      )
    : [];
  const rows = matches.map((f) => f.row);
  function move(n: number) {
    setWeek(week + n);
    setSelection(null);
  }
  function showDay(day: string) {
    const firstEvent = followups.find((f) => f.day === day);
    setSelection({ day, slot: firstEvent?.slot ?? 1 });
  }
  const all = followups.filter((f) => days.includes(f.day)).map((f) => f.row);
  return (
    <section className="tile schedule">
      <header>
        <h2>Collection schedule</h2>
        <div className="flex items-center gap-2">
          <button
            className="control"
            title="Return to current week"
            onClick={() => {
              setWeek(0);
              showDay("2026-12-02");
            }}
          >
            {dateLabel(days[3], { month: "long", year: "numeric" })}
            <Icon name="down" size={12} />
          </button>
          <Round
            icon="plus"
            label="View this week's follow-ups"
            onClick={() =>
              inspect({
                title: "This week’s collections",
                subtitle:
                  dateLabel(first) +
                  " – " +
                  dateLabel(days[6]) +
                  " · scheduled follow-ups",
                invoices: all,
              })
            }
          />
        </div>
      </header>
      <div className="week-days">
        <Round label="Previous week" icon="left" onClick={() => move(-1)} />
        {days.map((day) => (
          <button
            key={day}
            aria-pressed={selection?.day === day}
            onClick={() => showDay(day)}
          >
            {dateLabel(day, { weekday: "short" })}, {Number(day.slice(-2))}
          </button>
        ))}
        <Round label="Next week" icon="right" onClick={() => move(1)} />
      </div>
      <div className="time-grid">
        {times.map((time, slot) => (
          <div className="time-row" key={time}>
            <small>{time}</small>
            {days.map((day) => {
              const count = followups.filter(
                (f) => f.day === day && f.slot === slot,
              ).length;
              const selected =
                selection?.day === day && selection.slot === slot;
              return (
                <button
                  key={day}
                  className={
                    (count ? "booked " : "") + (selected ? "selected" : "")
                  }
                  aria-label={
                    dateLabel(day) + " " + time + " · " + count + " follow-ups"
                  }
                  onClick={() => setSelection({ day, slot })}
                />
              );
            })}
          </div>
        ))}
      </div>
      {selection && (
        <article className="schedule-pop" key={selection.day + selection.slot}>
          <header>
            <strong>
              {rows.length ? "Upcoming collection" : "No follow-up scheduled"}
            </strong>
            <Round
              icon="close"
              label="Dismiss schedule detail"
              onClick={() => setSelection(null)}
            />
          </header>
          <div className="flex items-center gap-2">
            <span className="client-pill">
              {rows[0]?.customer ?? dateLabel(selection.day)}
            </span>
            <span className="time-pill">
              <Icon name="clock" size={12} />
              {times[selection.slot]}
            </span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs">
              {rows.length
                ? compact(balanceTotal(rows)) +
                  " open · " +
                  rows.length +
                  " invoice" +
                  (rows.length === 1 ? "" : "s")
                : "Available slot"}
            </span>
            {rows.length > 0 && (
              <Round
                label="Inspect scheduled invoices"
                icon="diagonal"
                onClick={() =>
                  inspect({
                    title: "Scheduled invoices",
                    subtitle:
                      dateLabel(selection.day) + " · " + times[selection.slot],
                    invoices: rows,
                  })
                }
              />
            )}
          </div>
        </article>
      )}
    </section>
  );
}
