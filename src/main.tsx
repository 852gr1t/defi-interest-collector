import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SuiClientProvider, WalletProvider } from "@mysten/dapp-kit";
import { registerSlushWallet } from "@mysten/slush-wallet";
import "@mysten/dapp-kit/dist/index.css";
import "./index.css";
import App from "./App";

registerSlushWallet("DeFi Interest Collector");

const queryClient = new QueryClient();
const networks = {
  mainnet: { url: "https://fullnode.mainnet.sui.io:443", network: "mainnet" },
} as const;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <SuiClientProvider networks={networks} defaultNetwork="mainnet">
        <WalletProvider autoConnect>
          <App />
        </WalletProvider>
      </SuiClientProvider>
    </QueryClientProvider>
  </StrictMode>,
);
