export const sections = [
  "Dashboard",
  "Invoices",
  "Payments",
  "Credit notes",
  "Customers",
  "Collections",
  "Reports",
] as const;
export type Section = (typeof sections)[number];
export const routes: Record<Section, string> = {
  Dashboard: "overview",
  Invoices: "invoices",
  Payments: "payments",
  "Credit notes": "credit-notes",
  Customers: "customer-statement",
  Collections: "collections",
  Reports: "collections-report",
};
export const asOf = "2026-12-02";
export const countries = [
  { name: "India", code: "IN", flag: "🇮🇳", x: 43, y: 43 },
  { name: "United States", code: "US", flag: "🇺🇸", x: 22, y: 60 },
  { name: "Germany", code: "DE", flag: "🇩🇪", x: 59, y: 31 },
  { name: "United Kingdom", code: "GB", flag: "🇬🇧", x: 76, y: 49 },
];
const clients = [
  ["Juniper Studio", "IN"],
  ["Northstar Labs", "US"],
  ["Atlas Works", "GB"],
  ["Forma GmbH", "DE"],
  ["Cedar & Co.", "IN"],
  ["Mason House", "US"],
  ["Kite Creative", "IN"],
  ["Fieldwork", "GB"],
  ["Werk Studio", "DE"],
  ["Cobalt Systems", "US"],
  ["Salt Paper", "IN"],
  ["Vista Supply", "IN"],
];
export const channels = ["Bank", "UPI", "Card"] as const;
export type Channel = (typeof channels)[number] | "Cash";
export type Kind = "Invoice" | "Payment" | "Credit" | "Refund";
export type Posting = {
  id: string;
  invoice: string;
  customer: string;
  day: string;
  kind: Kind;
  amount: number;
  channel?: Channel;
  reference?: string;
};
export type Invoice = {
  id: string;
  customer: string;
  country: string;
  day: string;
  due: string;
  amount: number;
  paid: number;
  credit: number;
  refunded?: number;
  refundable?: number;
  balance: number;
  events: Posting[];
};
export const dateAt = (month: number, day: number) =>
  new Date(Date.UTC(2026, month, day)).toISOString().slice(0, 10);
export function shift(day: string, n: number) {
  return new Date(Date.parse(day) + n * 86400000).toISOString().slice(0, 10);
}
export function dateLabel(
  day: string,
  options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" },
) {
  return new Intl.DateTimeFormat("en-GB", {
    ...options,
    timeZone: "UTC",
  }).format(new Date(day));
}
const rupees = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });
export const money = (value: number) =>
  (value < 0 ? "−₹" : "₹") + rupees.format(Math.abs(value));
export function compact(value: number) {
  if (Math.abs(value) >= 100000)
    return "₹" + +(value / 100000).toFixed(2) + "L";
  if (Math.abs(value) >= 1000) return "₹" + +(value / 1000).toFixed(1) + "k";
  return money(value);
}
function makeInvoice(
  number: number,
  client: number,
  day: string,
  due: string,
  amount: number,
  payment: number,
  paidOn: string,
  credit: number,
): Invoice {
  const suffix = String(number).padStart(4, "0");
  const id = "INV-" + suffix;
  const [customer, country] = clients[client];
  const base = { customer, invoice: id };
  const events: Posting[] = [{ ...base, id, kind: "Invoice", day, amount }];
  if (payment && paidOn <= asOf)
    events.push({
      ...base,
      id: "PAY-" + suffix,
      day: paidOn,
      kind: "Payment",
      amount: payment,
      channel: channels[number % 3],
    });
  if (credit && shift(day, 1) <= asOf)
    events.push({
      ...base,
      id: "CN-" + suffix,
      day: shift(day, 1),
      kind: "Credit",
      amount: credit,
    });
  const paid = sumEvents(events, "Payment");
  const applied = sumEvents(events, "Credit");
  return {
    id,
    customer,
    country,
    day,
    due,
    amount,
    paid,
    credit: applied,
    balance: amount - paid - applied,
    events,
  };
}
export function sumMoney(amounts: number[]) {
  return (
    amounts.reduce((total, amount) => total + Math.round(amount * 100), 0) / 100
  );
}

export function sumEvents(rows: Posting[], kind: Kind) {
  return sumMoney(
    rows.filter((row) => row.kind === kind).map((row) => row.amount),
  );
}

// Deterministic demonstration ledger. Invoice balances and all reports use the same postings.
function demoInvoices() {
  const rows = [
    makeInvoice(1, 0, "2026-12-01", "2026-12-02", 10000, 4000, asOf, 1000),
  ];
  let sequence = 2;
  for (let month = 3; month <= 11; month++) {
    const count = month === 11 ? 4 : [8, 10, 7, 13, 10, 15, 11][month % 7];
    for (let i = 0; i < count; i++) {
      const n = sequence++;
      const day = dateAt(
        month,
        month === 11 ? 1 + (i % 2) : 1 + ((i * 5 + month * 2) % 28),
      );
      const amount = 3500 + ((n * 137) % 211) * 100;
      const credit = n % 7 === 0 ? 1000 : 0;
      const share = n % 13 === 0 ? 0 : n % 6 === 0 ? 0.5 : 1;
      rows.push(
        makeInvoice(
          n,
          (n * 5) % clients.length,
          day,
          shift(day, 7 + (n % 22)),
          amount,
          Math.round((amount - credit) * share),
          shift(day, 1 + (n % 23)),
          credit,
        ),
      );
    }
  }
  return rows.sort(
    (a, b) => b.day.localeCompare(a.day) || a.id.localeCompare(b.id),
  );
}
export const invoices = demoInvoices();
const eventOrder: Record<Kind, number> = {
  Invoice: 0,
  Payment: 1,
  Credit: 2,
  Refund: 3,
};
export const balanceTotal = (rows: Invoice[]) =>
  sumMoney(rows.map((row) => row.balance));
export const times = ["8 AM", "10 AM", "12 PM", "3 PM", "5 PM"];

export function createLedger(invoices: Invoice[], day: string, sample = false) {
  const postings = invoices
    .flatMap((row) => row.events)
    .sort(
      (a, b) =>
        a.day.localeCompare(b.day) || eventOrder[a.kind] - eventOrder[b.kind],
    );
  const openInvoices = invoices.filter((row) => row.balance > 0);
  const overdue = openInvoices.filter((row) => row.due < day);
  const customerGroups = new Map<string, Invoice[]>();
  for (const row of invoices) {
    const group = customerGroups.get(row.customer);
    if (group) group.push(row);
    else customerGroups.set(row.customer, [row]);
  }
  const customers = [...customerGroups]
    .map(([name, rows]) => ({
      name,
      country: rows[0].country,
      rows,
      billed: sumMoney(rows.map((row) => row.amount)),
      balance: balanceTotal(rows),
      refundable: sumMoney(rows.map((row) => row.refundable ?? 0)),
    }))
    .sort((a, b) => b.billed - a.billed);
  function monthsSeries(count: number) {
    const [year, month] = day.slice(0, 7).split("-").map(Number);
    return Array.from({ length: count }, (_, index) => {
      const start = new Date(Date.UTC(year, month - count + index, 1))
        .toISOString()
        .slice(0, 10);
      const rows = postings.filter((row) =>
        row.day.startsWith(start.slice(0, 7)),
      );
      return {
        start,
        label: dateLabel(start, { month: "short" }),
        rows,
        Invoice: sumEvents(rows, "Invoice"),
        Payment: sumEvents(rows, "Payment"),
        Credit: sumEvents(rows, "Credit"),
        Refund: sumEvents(rows, "Refund"),
      };
    });
  }
  const aging = [
    { name: "Current", rows: openInvoices.filter((row) => row.due >= day) },
    ...[
      [1, 30],
      [31, 60],
      [61, 90],
      [91, Infinity],
    ].map(([min, max]) => ({
      name: Number.isFinite(max) ? min + "–" + max + " days" : "90+ days",
      rows: overdue.filter((row) => {
        const age = (Date.parse(day) - Date.parse(row.due)) / 86400000;
        return age >= min && age <= max;
      }),
    })),
  ];
  return {
    invoices,
    asOf: day,
    sample,
    postings,
    openInvoices,
    overdue,
    recent: [...postings].reverse(),
    customers,
    monthsSeries,
    aging,
    channels: sample ? [...channels] : [...channels, "Cash" as const],
  };
}
export type Ledger = ReturnType<typeof createLedger>;
export const demoLedger = createLedger(invoices, asOf, true);
export const { recent } = demoLedger;

export const followups = demoLedger.openInvoices.map((row, i) => ({
  row,
  day:
    row.id === "INV-0001"
      ? asOf
      : row.due < asOf
        ? shift(asOf, i % 9)
        : row.due,
  slot: row.id === "INV-0001" ? 1 : i % times.length,
}));
