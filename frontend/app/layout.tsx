import type { Metadata } from "next";
import { Bricolage_Grotesque } from "next/font/google";
import { Footer, Header } from "@/components/ui";
import { WalletProvider } from "@/components/wallet";
import "./globals.css";

const font = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font" });

export const metadata: Metadata = {
  title: "AfriKES: the Kenya Shilling, on-chain",
  description: "1 AfriKES is always 1 KES. A testnet prototype.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={font.variable}>
      <body>
        <WalletProvider>
          <Header />
          <main>{children}</main>
          <Footer />
        </WalletProvider>
      </body>
    </html>
  );
}
