import { useWalletConnection } from "@solana/react-hooks";
import { VaultCard } from "./VaultCard";

export default function App() {
  const { connectors, connect, disconnect, wallet, status } = useWalletConnection();
  const address = wallet?.account.address.toString();

  return (
    <div className="relative min-h-screen overflow-x-clip bg-bg1 text-foreground font-sans">
      <main className="relative z-10 mx-auto flex min-h-screen max-w-4xl flex-col gap-10 border-x border-border-low px-6 py-16">
        
        {/* HEADER PERSONALIZADO EVENTFI */}
        <header className="space-y-3">
          <div className="flex items-center gap-2">
            <span className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center text-white font-bold">E</span>
            <p className="text-sm uppercase tracking-[0.18em] text-muted font-bold">
              EventFi • Ticketing Web3
            </p>
          </div>
          <h1 className="text-4xl font-bold tracking-tight text-foreground">
            Tus eventos, tus tickets, <span className="text-primary">tus NFTs.</span>
          </h1>
          <p className="max-w-3xl text-lg leading-relaxed text-muted">
            Compra tickets para los mejores eventos en Solana. Seguridad total, 
            trazabilidad on-chain y cero fraudes con tecnología de NFTs.
          </p>
        </header>

        {/* SECCIÓN DE WALLET */}
        <section className="w-full max-w-3xl space-y-4 rounded-2xl border border-border-low bg-card p-6 shadow-xl">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <p className="text-lg font-semibold tracking-tight">Acceso a tu Wallet</p>
              <p className="text-sm text-muted">Conecta tu wallet para comprar y gestionar tus tickets.</p>
            </div>
            <span className={`rounded-full px-3 py-1 text-xs font-bold uppercase ${status === "connected" ? "bg-green-100 text-green-700" : "bg-cream text-foreground/80"}`}>
              {status === "connected" ? "● Online" : "● Offline"}
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {connectors.map((connector) => (
              <button
                key={connector.id}
                onClick={() => connect(connector.id)}
                disabled={status === "connecting"}
                className="group flex items-center justify-between rounded-xl border border-border-low bg-card px-4 py-3 text-left transition hover:-translate-y-1 hover:border-primary disabled:opacity-50"
              >
                <span className="flex flex-col">
                  <span className="text-base font-semibold">{connector.name}</span>
                  <span className="text-xs text-muted">
                    {status === "connecting" ? "Conectando..." : status === "connected" && wallet?.connector.id === connector.id ? "Wallet Activa" : "Click para conectar"}
                  </span>
                </span>
                <div className="h-2 w-2 rounded-full bg-border-low group-hover:bg-primary" />
              </button>
            ))}
          </div>

          {status === "connected" && (
            <div className="flex flex-wrap items-center gap-3 border-t border-border-low pt-4">
              <span className="rounded-lg border border-border-low bg-cream px-3 py-2 font-mono text-xs">
                {address}
              </span>
              <button
                onClick={() => disconnect()}
                className="text-sm font-medium text-red-500 hover:underline cursor-pointer"
              >
                Desconectar
              </button>
            </div>
          )}
        </section>

        {/* AQUÍ ES DONDE APARECERÁ LA COMPRA DE TICKETS */}
        <div className="space-y-4">
          <h2 className="text-2xl font-bold tracking-tight">Eventos Disponibles</h2>
          <VaultCard />
        </div>

      </main>
    </div>
  );
}