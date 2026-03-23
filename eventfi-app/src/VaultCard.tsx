import { useState, useCallback } from "react";
import {
  useWalletConnection,
  useSendTransaction,
} from "@solana/react-hooks";
import { PublicKey, SystemProgram, TransactionInstruction } from "@solana/web3.js";
import { Buffer } from "buffer";
// Nota: Si no tienes sha256 instalado, corre: npm install js-sha256
import { sha256 } from "js-sha256";

// CONFIGURACIÓN DEL CONTRATO EVENTFI
const PROGRAM_ID = new PublicKey("5h8qNVKFsdv2dBd49YiKUBKZgi3k5LYhxJHYGsDHQ34G");
const EVENT_NAME = "Hackathon Solana 2026"; 

// ⚠️ IMPORTANTE: Pon aquí tu dirección de wallet (la que sale en 'solana address')
const ORGANIZER_ADDRESS = new PublicKey("5h8qNVKFsdv2dBd49YiKUBKZgi3k5LYhxJHYGsDHQ34G"); 
const TICKET_PRICE_SOL = 0.1;

export function VaultCard() {
  const { wallet, status } = useWalletConnection();
  const { send, isSending } = useSendTransaction();
  const [txStatus, setTxStatus] = useState<string | null>(null);

  const handleBuyTicket = useCallback(async () => {
    if (!wallet) return;

    try {
      setTxStatus("Preparando transacción...");

      // 1. Derivar la PDA del Evento (Semillas: "event" + nombre del evento)
      const [eventPda] = PublicKey.findProgramAddressSync(
        [Buffer.from("event"), Buffer.from(EVENT_NAME)],
        PROGRAM_ID
      );

      // 2. Calcular el Discriminador de Anchor para "buy_ticket"
      // Anchor usa los primeros 8 bytes del hash sha256 de "global:nombre_funcion"
      const data = Buffer.from(sha256.digest("global:buy_ticket")).slice(0, 8);

      // 3. Construir la instrucción manual compatible con Anchor
      const instruction = new TransactionInstruction({
        keys: [
          { pubkey: eventPda, isSigner: false, isWritable: true },
         { 
  pubkey: new PublicKey(wallet.account.address.toString()), 
  isSigner: true, 
  isWritable: true 
},
          { pubkey: ORGANIZER_ADDRESS, isSigner: false, isWritable: true },
          { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
        ],
        programId: PROGRAM_ID,
        data: data, 
      });

      setTxStatus("Esperando firma en Phantom...");

      const signature = await (send as any)({
  instructions: [instruction],
});

      setTxStatus(`¡Éxito! Transacción: ${signature?.slice(0, 15)}...`);
    } catch (err) {
      console.error("Error detallado:", err);
      setTxStatus("Error. ¿Ya creaste el evento en la blockchain?");
    }
  }, [wallet, send]);

  if (status !== "connected") {
    return (
      <div className="rounded-2xl border-2 border-dashed border-border-low bg-card/50 p-12 text-center">
        <p className="text-muted font-medium">Conecta tu wallet para acceder a EventFi</p>
      </div>
    );
  }

  return (
    <section className="w-full max-w-3xl overflow-hidden rounded-3xl border border-border-low bg-card shadow-2xl transition-all hover:shadow-primary/5">
      <div className="flex flex-col md:flex-row">
        {/* Arte del Ticket */}
        <div className="flex w-full items-center justify-center bg-gradient-to-br from-primary via-purple-600 to-blue-600 p-12 md:w-2/5">
          <div className="text-7xl drop-shadow-2xl">🎫</div>
        </div>

        {/* Detalles del Evento */}
        <div className="flex-1 p-8 space-y-6">
          <div className="space-y-2">
            <span className="rounded-full bg-primary/10 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-primary">
              Live on Devnet
            </span>
            <h3 className="text-3xl font-bold tracking-tight">{EVENT_NAME}</h3>
            <p className="text-sm text-muted">Asegura tu lugar en el evento del año.</p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-2xl border border-border-low bg-bg1 p-4 text-center">
              <p className="text-[10px] uppercase text-muted font-bold">Precio</p>
              <p className="text-xl font-black">{TICKET_PRICE_SOL} SOL</p>
            </div>
            <div className="rounded-2xl border border-border-low bg-bg1 p-4 text-center">
              <p className="text-[10px] uppercase text-muted font-bold">Formato</p>
              <p className="text-xl font-black">NFT</p>
            </div>
          </div>

          <button
            onClick={handleBuyTicket}
            disabled={isSending}
            className="group relative w-full overflow-hidden rounded-2xl bg-foreground py-5 font-bold text-background transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
          >
            <span className="relative z-10">
              {isSending ? "Procesando..." : "Comprar Ticket Ahora"}
            </span>
          </button>

          {txStatus && (
            <div className="animate-pulse rounded-xl bg-primary/5 p-4 text-center font-mono text-[11px] text-primary border border-primary/20">
              {txStatus}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}