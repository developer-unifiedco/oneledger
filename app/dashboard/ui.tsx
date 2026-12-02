import { useEffect, useRef, type ReactNode } from "react";
import { Icon, type IconName } from "./ledger-icon";
import { compact, money, dateLabel, type Invoice, type Posting } from "./model";

export type Detail = {
  title: string;
  subtitle?: string;
  invoices?: Invoice[];
  events?: Posting[];
  invoice?: Invoice;
};
export type Inspect = (detail: Detail) => void;
export function Round({
  label,
  icon,
  onClick,
}: {
  label: string;
  icon: IconName;
  onClick: () => void;
}) {
  return (
    <button
      className="round"
      onClick={onClick}
      aria-label={label}
      title={label}
    >
      <Icon name={icon} />
    </button>
  );
}
export function Count({
  value,
  currency = false,
}: {
  value: number;
  currency?: boolean;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      return;
    const start = performance.now();
    let frame = 0;
    function tick(now: number) {
      const progress = Math.min(1, (now - start) / 780);
      const n = Math.round(value * (1 - (1 - progress) ** 3));
      if (el)
        el.textContent = currency
          ? compact(progress === 1 ? value : n)
          : n.toLocaleString("en-IN");
      if (progress < 1) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, currency]);
  return (
    <span ref={ref}>
      {currency ? compact(value) : value.toLocaleString("en-IN")}
    </span>
  );
}
export function Modal({
  title,
  children,
  close,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="modal-inner">
        <header className="flex items-center justify-between gap-3">
          <h2>{title}</h2>
          <Round label="Close dialog" icon="close" onClick={close} />
        </header>
        {children}
      </div>
    </dialog>
  );
}
export function Records({
  rows,
  inspect,
}: {
  rows: Invoice[];
  inspect: Inspect;
}) {
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>Invoice / customer</th>
            <th>Due</th>
            <th>Billed</th>
            <th>Open</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td>
                <button
                  className="record-link"
                  onClick={() => inspect({ title: r.id, invoice: r })}
                >
                  {r.id}
                </button>
                <small>{r.customer}</small>
              </td>
              <td>{dateLabel(r.due)}</td>
              <td>{money(r.amount)}</td>
              <td>{money(r.balance)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <p className="empty">No matching invoices.</p>}
    </div>
  );
}
export function EventTable({ rows }: { rows: Posting[] }) {
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>Record / invoice</th>
            <th>Date</th>
            <th>Type</th>
            <th>Amount</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td>
                {r.id}
                <small>
                  {r.customer} · {r.invoice}
                </small>
              </td>
              <td>{dateLabel(r.day)}</td>
              <td>
                {r.channel ?? r.kind}
                {r.reference && <small>{r.reference}</small>}
              </td>
              <td>{money(r.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <p className="empty">No entries in this period.</p>}
    </div>
  );
}
export function DetailView({
  detail,
  inspect,
}: {
  detail: Detail;
  inspect: Inspect;
}) {
  const row = detail.invoice;
  if (row)
    return (
      <>
        <p className="sub">
          {row.customer} · Due {dateLabel(row.due)}
        </p>
        <div className="detail-metrics">
          {[
            ["Billed", row.amount],
            ["Received", row.paid],
            ["Credits", row.credit],
            ...((row.refunded ?? 0) > 0 ? [["Refunded", row.refunded]] : []),
            ["Open", row.balance],
            ...((row.refundable ?? 0) > 0
              ? [["Refund due", row.refundable]]
              : []),
          ].map(([l, v]) => (
            <div key={l}>
              <small>{l}</small>
              <strong>{money(Number(v))}</strong>
            </div>
          ))}
        </div>
        <EventTable
          rows={[...row.events].sort((a, b) => a.day.localeCompare(b.day))}
        />
      </>
    );
  return (
    <>
      {detail.subtitle && <p className="sub">{detail.subtitle}</p>}
      {detail.invoices && (
        <Records rows={detail.invoices} inspect={inspect} />
      )}{" "}
      {detail.events && <EventTable rows={detail.events} />}
    </>
  );
}
