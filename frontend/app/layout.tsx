import type { Metadata } from "next";
import { Bricolage_Grotesque } from "next/font/google";
import { Header } from "@/components/ui";
import { WalletProvider } from "@/components/wallet";
import { addressUrl, CONTRACT } from "@backend/shared/chain";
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
        </WalletProvider>
        <footer>
          Test network only. Nothing here has real value.
          {CONTRACT && <> <a href={addressUrl(CONTRACT)} target="_blank" rel="noreferrer">AfriKES contract on Arc Testnet</a></>}
        </footer>
      </body>
    </html>
  );
}
