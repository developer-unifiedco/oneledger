import { Invoices } from "../billing/invoices";
import { Payments } from "../billing/payments";
import { CreditNotes } from "../billing/credit-notes";
import { Customers } from "./customers";
import { type Ledger, type Section } from "./model";
import { type Inspect } from "./ui";
import { RevenueChart, Schedule } from "./charts";
import { CollectionsReport, DueCalendar, OpenReceivables } from "./reports";

export function Register({
  section,
  inspect,
  ledger,
}: {
  section: Section;
  inspect: Inspect;
  ledger: Ledger;
}) {
  if (section === "Invoices") return <Invoices />;
  if (section === "Payments") return <Payments />;
  if (section === "Credit notes") return <CreditNotes />;
  if (section === "Customers")
    return <Customers ledger={ledger} inspect={inspect} />;
  if (section === "Collections")
    return (
      <div className="collection-layout">
        {ledger.sample ? (
          <Schedule inspect={inspect} />
        ) : (
          <DueCalendar ledger={ledger} inspect={inspect} />
        )}
        <OpenReceivables ledger={ledger} inspect={inspect} />
      </div>
    );
  if (section === "Reports")
    return (
      <>
        <CollectionsReport ledger={ledger} />
        <RevenueChart ledger={ledger} inspect={inspect} />
      </>
    );
  return null;
}
