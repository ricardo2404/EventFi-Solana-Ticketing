import { useEffect, useState } from "react";
import Login from "../components/Login";
import Sidebar from "../components/Sidebar";
import { useAuth } from "../components/AuthContext";
import { db } from "./lib/firebase";

import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { useWallet } from "@solana/wallet-adapter-react";
import {
  Connection,
  PublicKey,
  SystemProgram,
  Transaction,
} from "@solana/web3.js";
import { Metaplex, walletAdapterIdentity } from "@metaplex-foundation/js";
import { QRCodeCanvas } from "qrcode.react";
import { Html5QrcodeScanner } from "html5-qrcode";
import { motion } from "framer-motion";
import { ExternalLink, History } from "lucide-react";

import { collection, addDoc, getDocs, query, orderBy, limit } from "firebase/firestore";

// ⚓ IMPORTACIONES DE ANCHOR PARA SOLANA
import { Program, AnchorProvider, BN } from "@coral-xyz/anchor";
import idl from "./idl/ticketing.json";

export default function App() {
  const { user } = useAuth();
  const { publicKey, wallet } = useWallet();

  const [mounted, setMounted] = useState(false);
  const [view, setView] = useState("home");

  
  const [tickets, setTickets] = useState<string[]>([]);
  const [status, setStatus] = useState("");
  const [scannerActive, setScannerActive] = useState(false);

  // 💰 FINANCIAMIENTO
  const [funds, setFunds] = useState(0);
  const goal = 5;

  // 🎤 EVENTOS
  const [events, setEvents] = useState<any[]>([]);
  const [newEvent, setNewEvent] = useState("");

  // 🛒 MARKET
  const [market, setMarket] = useState<any[]>([]);

  // 🔗 SOLANA TRANSACTIONS
  const [transactions, setTransactions] = useState<any[]>([]);

  useEffect(() => {
    setMounted(true);
  }, []);

  const connection = new Connection("https://api.devnet.solana.com");

  // ⚓ CONFIGURACIÓN DEL SMART CONTRACT (ANCHOR)
  // Usamos useMemo o validación directa para el provider
  const getProvider = () => {
    if (!wallet) return null;
    return new AnchorProvider(
      connection,
      wallet.adapter as any,
      { preflightCommitment: "processed" }
    );
  };

  const provider = getProvider();
  const programId = new PublicKey("DMLD7zoMg5AZYk57CRdFsmhvGNaRYNpcNyXoxX9F4fEi");
  
  // Solo inicializamos el programa si hay provider
  const program = provider ? new Program(idl as any, programId, provider) : null;

  // 🎟️ MINT NFT LOGIC
  const mintNFT = async () => {
    if (!publicKey || !wallet) {
      setStatus("❌ Conecta tu wallet");
      return;
    }

    try {
      setStatus("⏳ Creando NFT...");
      const metaplex = Metaplex.make(connection).use(
        walletAdapterIdentity(wallet.adapter)
      );

      const { nft } = await metaplex.nfts().create(
        {
          uri: "https://raw.githubusercontent.com/metaplex-foundation/metaplex/master/packages/js/test/fixtures/metadata.json",
          name: "Event Ticket NFT",
          sellerFeeBasisPoints: 0,
        },
        { commitment: "finalized" }
      );

      const mint = nft.address.toBase58();
      setTicket(mint);
      setTickets((prev) => [...prev, mint]);
      setFunds((prev) => prev + 1);

      setStatus("🎉 NFT creado con éxito");
    } catch (error) {
      console.error(error);
      setStatus("❌ Error creando NFT");
    }
  };

  const validarNFT = async (mintAddress: string) => {
    try {
      setStatus("⏳ Validando...");
      const metaplex = Metaplex.make(connection);
      await metaplex.nfts().findByMint({
        mintAddress: new PublicKey(mintAddress),
      });
      setStatus("✅ NFT válido en blockchain");
    } catch {
      setStatus("❌ NFT inválido");
    }
  };

  // 📷 SCANNER LOGIC
  useEffect(() => {
    if (!scannerActive || view !== "organizer") return;

    const scanner = new Html5QrcodeScanner(
      "reader",
      { fps: 10, qrbox: 250 },
      false
    );

    scanner.render(
      (decodedText) => {
        validarNFT(decodedText);
        scanner.clear();
        setScannerActive(false);
      },
      () => {}
    );

    return () => {
      scanner.clear().catch(() => {});
    };
  }, [scannerActive, view]);

  // 🔗 CARGA DE DATOS (ON-CHAIN + FIREBASE)
  useEffect(() => {
    const loadData = async () => {
      try {
        // 1. OBTENER EVENTOS DIRECTO DE SOLANA
        if (program) {
          const eventAccounts = await (program.account as any).event.all();
          const formattedEvents = eventAccounts.map((e: any) => ({
            id: e.publicKey.toBase58(),
            eventPda: e.publicKey.toBase58(),
            name: e.account.name,
            ticketPrice: e.account.ticketPrice.toString(),
            organizer: e.account.organizer.toBase58(),
            ticketsSold: e.account.ticketsSold
          }));
          setEvents(formattedEvents);

          // 2. OBTENER TICKETS DEL USUARIO DESDE SOLANA
          if (publicKey) {
            const userTickets = await (program.account as any).ticket.all([
              {
                memcmp: {
                  offset: 8, // Saltamos el discriminador de 8 bytes de Anchor
                  bytes: publicKey.toBase58(),
                }
              }
            ]);
            
            const formattedTickets = userTickets.map((t: any) => t.publicKey.toBase58());
            setTickets(formattedTickets);
            setFunds(formattedTickets.length);
          }
        }

        // 3. OBTENER MARKET Y TRANSACCIONES DE FIREBASE
        const marketSnap = await getDocs(collection(db, "market"));
        setMarket(marketSnap.docs.map(doc => ({ id: doc.id, ...doc.data() })));

        const q = query(collection(db, "transactions"), orderBy("timestamp", "desc"), limit(5));
        const txSnap = await getDocs(q);
        setTransactions(txSnap.docs.map(doc => ({ id: doc.id, ...doc.data() })));

      } catch (error) {
        console.error("Error cargando datos:", error);
      }
    };
    
    // Cargar datos al cambiar de vista o conectar wallet
    if (view || publicKey) {
      loadData();
    }
  }, [view, publicKey, program]);

  // ⚓ CREAR EVENTO (100% SOLANA)
  const createEvent = async () => {
    if (!newEvent || !publicKey || !program) {
      setStatus("❌ Wallet no conectada o datos incompletos");
      return;
    }

    try {
      setStatus("⏳ Creando evento en Solana...");

      const [eventPda] = PublicKey.findProgramAddressSync(
        [Buffer.from("event"), publicKey.toBuffer(), Buffer.from(newEvent)],
        programId
      );

      const ticketPriceLamports = new BN(100000000); // 0.1 SOL
      
      const tx = await program.methods
        .createEvent(newEvent, ticketPriceLamports)
        .accounts({
          organizer: publicKey,
          event: eventPda,
          systemProgram: SystemProgram.programId,
        } as any)
        .rpc();

      console.log("Evento creado On-Chain. Firma:", tx);
      setStatus("🎉 Evento registrado en la Blockchain");

      setNewEvent("");
      setView("home");
    } catch (error) {
      console.error("Error en contrato Anchor:", error);
      setStatus("❌ Error creando evento on-chain");
    }
  };

  const sellTicket = async (ticketData: any) => {
    try {
      setStatus("⏳ Listando en Marketplace...");
      await addDoc(collection(db, "market"), {
        ...ticketData,
        price: 0.1,
        seller: ticketData.owner,
        event: "Evento Web3" 
      });
      setStatus("✅ Ticket listado en Marketplace");
    } catch (error) {
      console.error(error);
      setStatus("❌ Error al listar ticket");
    }
  };

  // ⚓ COMPRAR TICKET (SOLANA + HISTORIAL FIREBASE)
  const buyTicket = async (marketTicket: any) => {
    if (!publicKey || !wallet || !program) {
      setStatus("❌ Wallet no conectada");
      return;
    }
    
    try {
      setStatus("⏳ Procesando contrato inteligente...");
      let signature = "";

      if (events.length > 0 && events[0].eventPda && events[0].organizer) {
        const eventPubkey = new PublicKey(events[0].eventPda);
        const organizerPubkey = new PublicKey(events[0].organizer);
        
        const [ticketPda] = PublicKey.findProgramAddressSync(
          [Buffer.from("ticket"), eventPubkey.toBuffer(), publicKey.toBuffer()],
          programId
        );

        signature = await program.methods
          .buyTicket()
          .accounts({
            buyer: publicKey,
            organizer: organizerPubkey,
            event: eventPubkey,
            ticket: ticketPda,
            systemProgram: SystemProgram.programId,
          } as any)
          .rpc();
          
      } else {
        // Fallback a transferencia simple si no hay eventos creados
        const transaction = new Transaction().add(
          SystemProgram.transfer({
            fromPubkey: publicKey,
            toPubkey: new PublicKey(marketTicket.seller),
            lamports: 0.1 * 1000000000,
          })
        );
        signature = await wallet.adapter.sendTransaction(transaction, connection);
        await connection.confirmTransaction(signature, "confirmed");
      }

      // Registro en Firebase
      await addDoc(collection(db, "transactions"), {
        signature,
        buyer: publicKey.toBase58(),
        seller: marketTicket.seller,
        amount: 0.1,
        timestamp: Date.now(),
        type: "PURCHASE"
      });

      setStatus(`🚀 Compra exitosa. Sig: ${signature.slice(0, 8)}...`);
      setView("profile"); 
    } catch (error) {
      console.error(error);
      setStatus("❌ Error en la transacción");
    }
  };

  if (!mounted) return null;
  
  // 🔐 CONTROL DE ACCESO WEB3
  if (!user) return <Login />;

  return (
    <div className="flex min-h-screen bg-[#0a0a0b] text-white flex-col md:flex-row">
      <Sidebar setView={setView} currentView={view} />

      <div className="flex-1 p-4 md:p-8 space-y-8 overflow-y-auto w-full">
        {/* HEADER */}
        <header className="flex flex-col md:flex-row justify-between items-start md:items-center bg-[#161618] p-4 rounded-2xl border border-white/5 shadow-2xl gap-4">
          <div>
            <h1 className="text-2xl font-bold bg-gradient-to-r from-purple-400 to-cyan-400 bg-clip-text text-transparent italic uppercase">
              Eventure Dashboard
            </h1>
            <p className="text-gray-500 text-sm">Gestión de Activos y Eventos Web3</p>
          </div>
          <div className="wallet-button-modern">
            <WalletMultiButton />
          </div>
        </header>

        {/* 💰 DASHBOARD SUPERIOR */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <section className="lg:col-span-2 bg-gradient-to-br from-[#1c1c1f] to-[#161618] p-6 rounded-3xl border border-white/10 shadow-xl flex flex-col justify-center">
            <div className="flex justify-between items-end mb-4">
              <div>
                <p className="text-gray-400 text-xs font-bold uppercase tracking-widest">Fondo de Financiación</p>
                <h3 className="text-4xl font-black mt-1">{funds} <span className="text-xl text-purple-400">/ {goal} SOL</span></h3>
              </div>
              <p className="text-cyan-400 font-bold">{((funds / goal) * 100).toFixed(0)}%</p>
            </div>
            <div className="w-full bg-black/40 h-3 rounded-full overflow-hidden border border-white/5">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${(funds / goal) * 100}%` }}
                className="bg-gradient-to-r from-purple-600 via-blue-500 to-cyan-400 h-full shadow-[0_0_15px_rgba(168,85,247,0.5)]"
              />
            </div>
          </section>

          <section className="bg-[#161618] p-5 rounded-3xl border border-white/5">
            <div className="flex items-center gap-2 mb-4 text-gray-400">
              <History size={16} />
              <h3 className="text-xs font-bold uppercase tracking-widest">Actividad Solana</h3>
            </div>
            <div className="space-y-3">
              {transactions.length === 0 && <p className="text-xs text-gray-600 italic">No hay transacciones aún...</p>}
              {transactions.map((tx, idx) => (
                <div key={idx} className="flex items-center justify-between text-[10px] bg-black/20 p-2 rounded-lg border border-white/5">
                  <span className="text-purple-400 font-mono">TX: {tx.signature?.slice(0, 6)}...</span>
                  <a 
                    href={`https://explorer.solana.com/tx/${tx.signature}?cluster=devnet`} 
                    target="_blank" 
                    rel="noreferrer"
                    className="text-cyan-400 hover:text-white transition-colors"
                  >
                    <ExternalLink size={12} />
                  </a>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* CONTENIDO PRINCIPAL SEGÚN LA VISTA */}
        <div className="min-h-[60vh]">
          
          {view === "home" && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {events.length === 0 && <p className="text-gray-500 italic col-span-3">No hay eventos en la blockchain aún. Ve a Organizador a crear uno.</p>}
              {events.map((event, idx) => (
                <motion.div
                  key={idx}
                  whileHover={{ y: -5 }}
                  className="group bg-[#161618] rounded-3xl p-5 border border-white/5 hover:border-purple-500/50 transition-all shadow-lg"
                >
                  <div className="h-40 bg-gradient-to-tr from-purple-900/20 to-blue-900/20 rounded-2xl mb-4 flex items-center justify-center border border-white/5">
                    <span className="text-4xl opacity-50 text-white">🎫</span>
                  </div>
                  <h2 className="text-xl font-bold mb-4 tracking-tight group-hover:text-purple-400 transition-colors uppercase">
                    {event.name}
                  </h2>
                  <button
                    onClick={mintNFT}
                    className="w-full py-3 bg-white text-black font-bold rounded-xl hover:bg-purple-400 hover:text-white transition-all shadow-lg uppercase text-xs tracking-widest"
                  >
                    Obtener Ticket NFT
                  </button>
                </motion.div>
              ))}
            </div>
          )}

          {view === "profile" && (
            <div className="space-y-6">
              <h2 className="text-3xl font-black uppercase italic tracking-tighter">Mis Activos Digitales</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {tickets.length === 0 && <p className="text-gray-500 italic">Aún no tienes tickets en esta wallet.</p>}
                {tickets.map((t, i) => (
                  <div key={i} className="bg-[#1c1c1f] p-5 rounded-3xl border border-white/10 text-center">
                    <div className="bg-white p-3 rounded-2xl mb-4 inline-block shadow-xl">
                      <QRCodeCanvas value={t} size={150} />
                    </div>
                    <p className="text-[10px] text-gray-500 truncate mb-4 font-mono">{t}</p>
                    <div className="space-y-2">
                      <button
                        onClick={() => validarNFT(t)}
                        className="w-full py-2 bg-cyan-600/20 text-cyan-400 border border-cyan-500/30 rounded-xl hover:bg-cyan-500 hover:text-white transition-all font-bold text-[10px] uppercase tracking-widest"
                      >
                        Validar
                      </button>
                      <button
                        onClick={() => sellTicket({ mint: t, owner: publicKey?.toBase58() })}
                        className="w-full py-2 bg-yellow-600/20 text-yellow-400 border border-yellow-500/30 rounded-xl hover:bg-yellow-500 hover:text-white transition-all font-bold text-[10px] uppercase tracking-widest"
                      >
                        Listar Venta
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {view === "market" && (
            <div className="space-y-6">
              <h2 className="text-3xl font-black uppercase italic tracking-tighter">Marketplace P2P</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {market.length === 0 && <p className="text-gray-500 italic">No hay tickets a la venta en este momento.</p>}
                {market.map((t, idx) => (
                  <div key={idx} className="bg-[#161618] p-6 rounded-3xl border border-white/5 flex flex-col justify-between">
                    <div>
                      <div className="text-[9px] text-purple-400 font-bold mb-2 uppercase tracking-[0.2em]">Signature / Mint</div>
                      <p className="text-xs break-all text-gray-400 mb-6 font-mono">{t.mint}</p>
                    </div>
                    <button
                      onClick={() => buyTicket(t)}
                      className="w-full py-4 bg-gradient-to-r from-purple-600 to-blue-600 rounded-2xl font-black text-sm uppercase tracking-widest hover:shadow-[0_0_20px_rgba(168,85,247,0.4)] transition-all"
                    >
                      Comprar / {t.price} SOL
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {view === "organizer" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="bg-[#161618] p-8 rounded-3xl border border-white/5 space-y-6">
                <h2 className="text-2xl font-black italic uppercase tracking-tighter text-purple-400">Setup de Evento</h2>
                <div className="space-y-4">
                  <input
                    placeholder="Nombre del evento"
                    className="bg-black/50 border border-white/10 p-4 w-full rounded-2xl focus:border-purple-500 focus:outline-none transition-all text-sm"
                    value={newEvent}
                    onChange={(e) => setNewEvent(e.target.value)}
                  />
                  <button
                    onClick={createEvent}
                    className="bg-white text-black w-full py-4 rounded-2xl font-black text-xs uppercase tracking-[0.2em] hover:bg-purple-500 hover:text-white transition-all shadow-xl"
                  >
                    Publicar en Blockchain
                  </button>
                </div>
              </div>
              <div className="bg-[#161618] p-8 rounded-3xl border border-white/5 flex flex-col items-center justify-center">
                <h2 className="text-2xl font-black mb-6 italic text-cyan-400 uppercase tracking-tighter">Validación QR</h2>
                {!scannerActive ? (
                  <button onClick={() => setScannerActive(true)} className="flex flex-col items-center gap-4 group">
                    <div className="w-20 h-20 bg-cyan-500/10 rounded-full flex items-center justify-center border border-cyan-500/20 group-hover:scale-110 transition-transform italic font-black text-2xl">📷</div>
                    <span className="text-cyan-400 font-bold tracking-widest uppercase text-[10px]">Escanear Entrada</span>
                  </button>
                ) : (
                  <div className="w-full max-w-sm overflow-hidden rounded-2xl border-2 border-cyan-500">
                    <div id="reader"></div>
                    <button onClick={() => setScannerActive(false)} className="w-full bg-red-500/10 text-red-500 py-3 text-[9px] font-black uppercase tracking-widest hover:bg-red-500 hover:text-white transition-all">Detener</button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* NOTIFICACIONES TOAST */}
        {status && (
          <motion.div initial={{ opacity: 0, y: 50 }} animate={{ opacity: 1, y: 0 }} className="fixed bottom-8 right-8 bg-white text-black px-6 py-4 rounded-2xl font-black shadow-2xl border-l-4 border-cyan-500 z-50 flex items-center gap-4 text-[11px] uppercase tracking-widest">
            {status}
            <button onClick={() => setStatus("")} className="opacity-30 hover:opacity-100">✕</button>
          </motion.div>
        )}
      </div>

      <style>{`
        .wallet-adapter-button {
          background-color: transparent !important;
          border: 1px solid rgba(255,255,255,0.05) !important;
          border-radius: 12px !important;
          font-weight: 800 !important;
          font-size: 10px !important;
          text-transform: uppercase !important;
          letter-spacing: 0.1em !important;
        }
      `}</style>
    </div>
  );
}