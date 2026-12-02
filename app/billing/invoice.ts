export type InvoiceInput = {
  customer: string;
  issueDate: string;
  dueDate: string;
  items: { description: string; quantity: string; unitPrice: string }[];
};

export type InvoiceItem = {
  description: string;
  quantity: number;
  unitPrice: number;
  amount: number;
};

export type InvoiceData = {
  customer: string;
  issueDate: string;
  dueDate: string;
  items: InvoiceItem[];
  total: number;
};

export type IssuedInvoice = InvoiceData & { number: string };

export type InvoiceErrors = Record<string, string>;

export function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(value);
  return (
    Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value
  );
}

export const maxItems = 50;
export const billingToday = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(
    new Date(),
  );

export function parsePaise(value: string) {
  if (!/^\d{1,14}(\.\d{1,2})?$/.test(value)) return null;
  const [whole, fraction = ""] = value.split(".");
  const amount = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(amount) ? amount : null;
}

export function paiseInput(amount: number) {
  return (
    String(Math.trunc(amount / 100)) +
    "." +
    String(amount % 100).padStart(2, "0")
  );
}

export function lineAmount(quantity: string, unitPrice: string) {
  if (
    !/^\d{1,4}$/.test(quantity) ||
    Number(quantity) < 1 ||
    !/^\d{1,8}(\.\d{1,2})?$/.test(unitPrice)
  )
    return null;
  const price = parsePaise(unitPrice)!;
  return {
    quantity: Number(quantity),
    unitPrice: price,
    amount: Number(quantity) * price,
  };
}

export function validateInvoice(input: InvoiceInput) {
  const errors: InvoiceErrors = {};
  const customer = input.customer.trim();
  if (!customer || customer.length > 160)
    errors.customer = "Enter a customer name of up to 160 characters.";
  if (!validDate(input.issueDate))
    errors.issueDate = "Enter a valid issue date.";
  if (!validDate(input.dueDate) || input.dueDate < input.issueDate)
    errors.dueDate = "Enter a due date on or after the issue date.";
  if (!input.items.length || input.items.length > maxItems)
    errors.items = "Enter between 1 and 50 items.";
  let total = 0;
  const items = input.items.map((item, index) => {
    const description = item.description.trim();
    if (!description || description.length > 200)
      errors["description-" + index] =
        "Enter a description of up to 200 characters.";
    const line = lineAmount(item.quantity, item.unitPrice);
    if (!/^\d{1,4}$/.test(item.quantity) || Number(item.quantity) < 1)
      errors["quantity-" + index] = "Enter 1 to 9,999.";
    if (!/^\d{1,8}(\.\d{1,2})?$/.test(item.unitPrice))
      errors["unitPrice-" + index] =
        "Enter an amount with up to 2 decimal places.";
    total += line?.amount ?? 0;
    return {
      description,
      ...(line ?? { quantity: 0, unitPrice: 0, amount: 0 }),
    };
  });
  if (total <= 0 && !Object.keys(errors).length)
    errors.items = "The invoice total must be greater than ₹0.";
  const invoice = Object.keys(errors).length
    ? null
    : ({
        customer,
        issueDate: input.issueDate,
        dueDate: input.dueDate,
        items,
        total,
      } satisfies InvoiceData);
  return { errors, invoice };
}

const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
});
export const invoiceMoney = (paise: number) => currency.format(paise / 100);
