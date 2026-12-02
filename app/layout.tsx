import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "OneLedger | Billing workspace",
  description: "Your invoices, collections and customer balances in one workspace.",
  icons: { icon: "/ledger.svg" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return <html lang="en"><body>{children}</body></html>;
}
