# OneLedger billing checklist

## Demo prototype

- [x] **Issue a basic invoice.** Enter a customer, issue date, due date and line items. Calculate the total in INR, assign a unique invoice number, and save the issued invoice for later lookup.
- [x] **Record payments.** Apply full and partial payments, retain the payment date, method and reference, and calculate the amount outstanding. Prevent duplicate entries on retry.
- [x] **Apply credit notes.** Link each credit to its original invoice, update the outstanding balance, and preserve the invoice history. Track cash refunds as separate entries.
- [x] **Build the customer statement and collections report from saved records.** Reconcile an invoice of ₹10,000, a payment of ₹4,000 and a credit of ₹1,000. The invoice and statement should show ₹5,000 outstanding, and collections should show ₹4,000 received.
- [x] **Connect the dashboard to the saved ledger.** Update totals, aging, payment mix and drill-downs from the same records. Provide useful empty states for a new workspace.

## Before opening the app to customers

- [ ] Add workspace setup, business identity, authentication, roles and workspace isolation.
- [ ] Add customer and item records, editable invoice drafts, discounts and configurable taxes.
- [ ] Add receipt PDFs, email delivery and payment reminders.
- [ ] Add audit history, data exports, backup and restore checks.

## Later

- [ ] Add quotes, deposits, milestone billing, recurring invoices and subscriptions as customer needs warrant.
- [ ] Add payment links, automated collection and bank reconciliation.
- [ ] Add accounting integrations, multi-currency and market-specific electronic invoicing when needed.

## Local development

Open **Invoices → New invoice**. Issued invoices are saved in this browser and drafts are restored in the same tab. Use the live invoice preview to print or save a PDF through the browser. Import an existing OneLedger JSON backup from the issued invoice register. Use **Payments** to record full and partial payments against invoices in the same browser. Use **Credit notes** to apply credits and record refunds. **Customers**, **Collections**, **Reports** and the **Dashboard** read the same browser ledger. Select **Sample data** in those views to demonstrate the seeded ledger independently.
