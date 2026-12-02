"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from "react";
import { Highlights } from "./dashboard/highlights";
import { RevenueChart, Schedule } from "./dashboard/charts";
import { Analytics } from "./dashboard/analytics";
import { Dropdown } from "./components/dropdown";
import { DueCalendar } from "./dashboard/reports";
import { useBrowserLedger } from "./billing/report-ledger";
import { Register } from "./dashboard/registers";
import { Icon } from "./dashboard/ledger-icon";
import { Count, DetailView, Modal, type Detail } from "./dashboard/ui";
import {
  balanceTotal,
  compact,
  dateLabel,
  demoLedger,
  type Ledger,
  money,
  routes,
  sections,
  shift,
  sumEvents,
  type Section,
} from "./dashboard/model";
import { themes, type Theme } from "./dashboard/themes";

function subscribe(listener: () => void) {
  window.addEventListener("hashchange", listener);
  return () => window.removeEventListener("hashchange", listener);
}
const currentPage = () =>
  sections.find((s) => "#" + routes[s] === location.hash.split("?")[0]) ??
  "Dashboard";
const themeKey = "oneledger-theme";
function storedTheme(): Theme {
  try {
    const key = localStorage.getItem(themeKey);
    return key && Object.hasOwn(themes, key) ? (key as Theme) : "fusion";
  } catch {
    return "fusion";
  }
}
function onTheme(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener("ledger-theme", listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener("ledger-theme", listener);
  };
}
function Navigation({ section }: { section: Section }) {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const nav = ref.current;
    const el = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !el) return;
    const update = () => {
      nav.style.setProperty("--tab-left", el.offsetLeft + "px");
      nav.style.setProperty("--tab-width", el.offsetWidth + "px");
      if (
        el.offsetLeft < nav.scrollLeft ||
        el.offsetLeft + el.offsetWidth > nav.scrollLeft + nav.clientWidth
      )
        nav.scrollTo({
          left: Math.max(
            0,
            el.offsetLeft - nav.clientWidth / 2 + el.offsetWidth / 2,
          ),
          behavior: "instant",
        });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(nav);
    observer.observe(el);
    return () => observer.disconnect();
  }, [section]);
  return (
    <nav aria-label="Billing workspace" ref={ref}>
      <i className="nav-pill" />
      {sections.map((s) => (
        <a
          key={s}
          aria-current={s === section ? "page" : undefined}
          href={"#" + routes[s]}
        >
          {s}
        </a>
      ))}
    </nav>
  );
}
type Overlay = "search" | "alerts" | "settings" | "account" | Detail | null;
function Command({
  query,
  setQuery,
  inspect,
  go,
  ledger,
}: {
  ledger: Ledger;
  query: string;
  setQuery: (s: string) => void;
  inspect: (d: Detail) => void;
  go: (s: Section) => void;
}) {
  const { customers, recent, invoices } = ledger;
  const q = query.trim().toLowerCase();
  const tabs = sections.filter((s) => s.toLowerCase().includes(q));
  const people = customers
    .filter((c) => c.name.toLowerCase().includes(q))
    .slice(0, 4);
  const records = recent
    .filter((r) =>
      (r.id + " " + r.customer + " " + r.invoice + " " + (r.reference ?? ""))
        .toLowerCase()
        .includes(q),
    )
    .slice(0, 8);
  return (
    <>
      <input
        autoFocus
        className="command-input"
        aria-label="Search workspace"
        placeholder="Search invoices, customers, payments…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <div className="commands">
        {tabs.map((s) => (
          <button key={s} onClick={() => go(s)}>
            {s}
            <small>Navigate ↗</small>
          </button>
        ))}
        {people.map((c) => (
          <button
            key={c.name}
            onClick={() =>
              inspect({
                title: c.name,
                subtitle: money(c.balance) + " outstanding",
                invoices: c.rows,
              })
            }
          >
            {c.name}
            <small>Customer</small>
          </button>
        ))}
        {records.map((r) => (
          <button
            key={r.id}
            onClick={() =>
              inspect({
                title: r.invoice,
                invoice: invoices.find((i) => i.id === r.invoice),
              })
            }
          >
            {r.id} · {r.customer}
            <small>{money(r.amount)}</small>
          </button>
        ))}
        {!tabs.length && !people.length && !records.length && (
          <p className="empty">No matches for “{query}”.</p>
        )}
      </div>
    </>
  );
}
export default function Home() {
  const section = useSyncExternalStore(
    subscribe,
    currentPage,
    () => "Dashboard" as Section,
  );
  const saved = useSyncExternalStore(
    onTheme,
    storedTheme,
    () => "fusion" as Theme,
  );
  const browserLedger = useBrowserLedger();
  const [source, setSource] = useState<"Browser ledger" | "Sample data">(
    "Browser ledger",
  );
  const canChooseSource = [
    "Dashboard",
    "Customers",
    "Collections",
    "Reports",
  ].includes(section);
  const ledger =
    canChooseSource && source === "Sample data" ? demoLedger : browserLedger;
  const { asOf, customers, invoices, openInvoices, overdue, postings } = ledger;
  const current = postings.filter(
    (row) => row.day > shift(asOf, -30) && row.day <= asOf,
  );
  const previous = postings.filter(
    (row) => row.day <= shift(asOf, -30) && row.day > shift(asOf, -60),
  );
  const kpis = [
    { label: "Invoiced", kind: "Invoice" },
    { label: "Cash received", kind: "Payment" },
  ] as const;
  const picker = (
    <Dropdown
      appearance="compact"
      label="Reporting data"
      value={source}
      onChange={setSource}
      options={["Browser ledger", "Sample data"].map((value) => ({
        value: value as typeof source,
        label: value,
      }))}
    />
  );
  const [fallback, setFallback] = useState<Theme>();
  const theme = fallback ?? saved;
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [query, setQuery] = useState("");
  const search = useCallback(() => {
    setQuery("");
    setOverlay("search");
  }, [setQuery, setOverlay]);
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        search();
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [search]);
  const palette = themes[theme];
  const styles = {
    "--accent": palette.accent,
    "--deep": palette.deep,
  } as CSSProperties;
  function selectTheme(key: Theme) {
    try {
      localStorage.setItem(themeKey, key);
      window.dispatchEvent(new Event("ledger-theme"));
      setFallback(undefined);
    } catch {
      setFallback(key);
    }
  }
  const titles = {
    search: "Search workspace",
    settings: "Appearance",
    alerts: "Collection alerts",
    account: "Demo workspace",
  };
  return (
    <div className="shell" style={styles}>
      <a
        className="skip"
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("main")?.focus();
        }}
      >
        Skip to dashboard
      </a>
      <header className="top">
        <a href="#overview" className="brand">
          <svg width="25" height="25" viewBox="0 0 32 32" aria-hidden="true">
            <g
              fill="none"
              stroke="var(--accent)"
              strokeWidth="3.5"
              strokeLinecap="round"
            >
              <path d="m6 26 19-19M8 10h12M14 22h10" />
            </g>
            <circle cx="27" cy="5" r="2.4" fill="var(--light)" />
          </svg>
          OneLedger
        </a>
        <Navigation section={section} />
        <div className="tools">
          <button
            className="search-tool"
            onClick={search}
            aria-label="Open command palette"
          >
            <Icon name="search" size={15} />
            <span>Search</span>
            <kbd>⌘K</kbd>
          </button>
          <button
            className={overdue.length ? "top-circle alert" : "top-circle"}
            aria-label="Collection alerts"
            onClick={() => setOverlay("alerts")}
          >
            <Icon name="bell" size={20} />
          </button>
          <button
            className="top-circle"
            aria-label="Theme settings"
            onClick={() => setOverlay("settings")}
          >
            <Icon name="settings" size={20} />
          </button>
          <button
            className="avatar"
            onClick={() => setOverlay("account")}
            aria-label="Workspace account"
          >
            O
          </button>
        </div>
      </header>
      <main id="main" tabIndex={-1}>
        {section === "Dashboard" ? (
          <>
            <div className="dashboard-source flex flex-wrap items-center justify-between gap-2">
              <h1 className="sr-only">Billing dashboard</h1>
              <p className="sub">
                Through {dateLabel(asOf, { dateStyle: "long" })}
              </p>
              {picker}
            </div>
            {!invoices.length && (
              <div className="dashboard-empty flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white p-4">
                <p>Issue or import an invoice to populate your dashboard.</p>
                <a href="#invoices" className="invoice-action invoice-primary">
                  Go to invoices
                </a>
              </div>
            )}
            <div className="kpis">
              {kpis.map((k) => {
                const value = sumEvents(current, k.kind);
                const last = sumEvents(previous, k.kind);
                const diff = last ? Math.round((value / last - 1) * 100) : null;
                return (
                  <button
                    key={k.label}
                    title="Last 30 days vs. previous 30 days"
                    onClick={() =>
                      setOverlay({
                        title: k.label,
                        subtitle: "Last 30 days · " + money(value),
                        events: current
                          .filter((row) => row.kind === k.kind)
                          .reverse(),
                      })
                    }
                  >
                    <small>{k.label} · 30 days</small>
                    <div>
                      <strong>
                        <Count value={value} currency />
                      </strong>
                      {diff !== null && (
                        <span
                          className={"badge " + (diff >= 0 ? "good" : "bad")}
                        >
                          {diff > 0 ? "+" : ""}
                          {diff}%
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
              <button
                onClick={() =>
                  setOverlay({
                    title: "Outstanding invoices",
                    invoices: openInvoices,
                  })
                }
              >
                <small>Outstanding</small>
                <div>
                  <strong>
                    <Count value={balanceTotal(openInvoices)} currency />
                  </strong>
                </div>
              </button>
            </div>
            <Highlights inspect={setOverlay} ledger={ledger} />
            <div className="middle">
              <RevenueChart inspect={setOverlay} ledger={ledger} />
              {ledger.sample ? (
                <Schedule inspect={setOverlay} />
              ) : (
                <DueCalendar ledger={ledger} inspect={setOverlay} />
              )}
            </div>
            <Analytics inspect={setOverlay} ledger={ledger} />
          </>
        ) : (
          <div className="page-view" key={section}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1>{section}</h1>
              {canChooseSource && picker}
            </div>
            <Register
              key={section + (canChooseSource ? source : "")}
              section={section}
              inspect={setOverlay}
              ledger={ledger}
            />
          </div>
        )}
      </main>
      <footer>
        OneLedger{" "}
        <span>{ledger.sample ? "Sample data" : "Browser ledger"} · INR</span>
      </footer>
      {overlay && (
        <Modal
          title={typeof overlay === "object" ? overlay.title : titles[overlay]}
          close={() => setOverlay(null)}
        >
          {typeof overlay === "object" ? (
            <DetailView detail={overlay} inspect={setOverlay} />
          ) : overlay === "search" ? (
            <Command
              query={query}
              ledger={ledger}
              setQuery={setQuery}
              inspect={setOverlay}
              go={(s) => {
                location.hash = routes[s];
                setOverlay(null);
              }}
            />
          ) : overlay === "settings" ? (
            <>
              <p className="sub">Workspace accent</p>
              <div className="themes">
                {(Object.keys(themes) as Theme[]).map((key) => (
                  <button
                    key={key}
                    aria-pressed={key === theme}
                    onClick={() => selectTheme(key)}
                  >
                    <i style={{ background: themes[key].accent }} />
                    {themes[key].name}
                    {key === theme ? " ✓" : ""}
                  </button>
                ))}
              </div>
            </>
          ) : overlay === "alerts" ? (
            <DetailView
              detail={{
                title: "Overdue invoices",
                subtitle:
                  compact(balanceTotal(overdue)) +
                  " past due across " +
                  overdue.length +
                  " invoices",
                invoices: overdue,
              }}
              inspect={setOverlay}
            />
          ) : (
            <p className="sub">
              OneLedger billing workspace
              <br />
              {ledger.sample ? "Sample data" : "Browser ledger"} ·{" "}
              {dateLabel(asOf, { dateStyle: "long" })}
              <br />
              {customers.length} customers · {invoices.length} invoices
            </p>
          )}
        </Modal>
      )}
    </div>
  );
}
