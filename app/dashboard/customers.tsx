import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Dropdown } from "../components/dropdown";
import { Icon } from "./ledger-icon";
import { money, routes, sumMoney, type Ledger } from "./model";
import { Statement } from "./reports";
import { type Inspect } from "./ui";

const directoryHref = "#" + routes.Customers;
const sortOptions = [
  "Name A–Z",
  "Highest outstanding",
  "Highest billed",
] as const;

function subscribeCustomer(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

function customerInHash() {
  const [path, query] = window.location.hash.split("?", 2);
  return path === directoryHref
    ? (new URLSearchParams(query).get("customer") ?? "")
    : "";
}

export function Customers({
  ledger,
  inspect,
}: {
  ledger: Ledger;
  inspect: Inspect;
}) {
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<(typeof sortOptions)[number]>("Name A–Z");
  const selected = useSyncExternalStore(
    subscribeCustomer,
    customerInHash,
    () => "",
  );
  const customer = ledger.customers.find((row) => row.name === selected);
  const searchField = useRef<HTMLInputElement>(null);
  const previousSelection = useRef("");
  const name = customer?.name;

  useEffect(() => {
    if (name) {
      document.getElementById("selected-customer-name")?.focus();
    } else if (previousSelection.current) {
      const link = document.getElementById(
        "customer-" + encodeURIComponent(previousSelection.current),
      );
      (link ?? searchField.current)?.focus();
    }
    previousSelection.current = name ?? "";
  }, [name]);

  if (customer) {
    return (
      <div className="grid gap-3">
        <a
          href={directoryHref}
          className="invoice-action invoice-secondary w-fit"
        >
          <Icon name="left" size={14} /> All customers
        </a>
        <Statement
          key={customer.name}
          customer={customer}
          ledger={ledger}
          inspect={inspect}
        />
      </div>
    );
  }

  const term = search.trim().toLocaleLowerCase();
  const rows = ledger.customers
    .filter((row) => row.name.toLocaleLowerCase().includes(term))
    .sort((a, b) => {
      const difference =
        sort === "Highest outstanding"
          ? b.balance - a.balance
          : sort === "Highest billed"
            ? b.billed - a.billed
            : 0;
      return difference || a.name.localeCompare(b.name);
    });

  return (
    <section className="tile customer-directory">
      <header className="report-heading">
        <div>
          <h2>Customer directory</h2>
          <p className="sub">
            Billing totals and balances across each customer’s invoices.
          </p>
        </div>
        {ledger.customers.length > 0 && (
          <span className="rounded-full bg-stone-100 px-3 py-1.5 text-xs text-stone-700">
            {ledger.customers.length}{" "}
            {ledger.customers.length === 1 ? "customer" : "customers"}
          </span>
        )}
      </header>
      {ledger.customers.length === 0 ? (
        <div className="payment-empty">
          <p>Customers appear when you issue or import their first invoice.</p>
          <a className="invoice-action invoice-secondary" href="#invoices">
            Go to invoices
          </a>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="customer-search flex min-w-0 items-center gap-2 rounded-xl border bg-white px-3">
              <Icon name="search" size={16} />
              <input
                ref={searchField}
                name="customer-search"
                aria-label="Search customers"
                type="search"
                autoComplete="off"
                placeholder="Search customers…"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
              {search && (
                <button
                  aria-label="Clear customer search"
                  type="button"
                  onClick={() => {
                    setSearch("");
                    searchField.current?.focus();
                  }}
                >
                  <Icon name="close" size={14} />
                </button>
              )}
            </div>
            <Dropdown
              appearance="compact"
              label="Sort customers"
              value={sort}
              onChange={setSort}
              options={sortOptions.map((value) => ({ value, label: value }))}
            />
          </div>
          <div className="table-scroll report-table customer-directory-table">
            <table>
              <thead>
                <tr>
                  <th scope="col">Customer</th>
                  <th scope="col" className="hidden sm:table-cell">
                    Invoices
                  </th>
                  <th scope="col" className="hidden md:table-cell">
                    Billed
                  </th>
                  <th scope="col" className="hidden md:table-cell">
                    Net received
                  </th>
                  <th scope="col">Outstanding</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const net = sumMoney(
                    row.rows.map((invoice) =>
                      sumMoney([invoice.paid, -(invoice.refunded ?? 0)]),
                    ),
                  );
                  const count = row.rows.length;
                  return (
                    <tr key={row.name}>
                      <td>
                        <a
                          id={"customer-" + encodeURIComponent(row.name)}
                          className="customer-link inline-flex items-center gap-2 rounded-md font-semibold"
                          href={
                            directoryHref +
                            "?" +
                            new URLSearchParams({
                              customer: row.name,
                            }).toString()
                          }
                        >
                          <span>{row.name}</span>
                          <Icon name="arrow" size={14} />
                        </a>
                        <span className="customer-mobile-count text-xs text-stone-600 sm:hidden">
                          {count} {count === 1 ? "invoice" : "invoices"}
                        </span>
                      </td>
                      <td className="hidden sm:table-cell">{count}</td>
                      <td className="hidden md:table-cell">
                        {money(row.billed)}
                      </td>
                      <td className="hidden md:table-cell">{money(net)}</td>
                      <td>
                        <strong>{money(row.balance)}</strong>
                        {row.refundable > 0 && (
                          <small className="ml-auto">
                            Refund due {money(row.refundable)}
                          </small>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div aria-live="polite">
            {rows.length === 0 && (
              <p className="empty">No customers match your search.</p>
            )}
          </div>
        </>
      )}
    </section>
  );
}
