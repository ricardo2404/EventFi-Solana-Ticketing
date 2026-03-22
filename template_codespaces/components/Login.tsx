import { useState } from "react";
import { useAuth } from "./AuthContext";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { useWallet } from "@solana/wallet-adapter-react";

export default function Login() {
  const { login } = useAuth();
  const { publicKey } = useWallet();

  const [username, setUsername] = useState("");
  const [role, setRole] = useState<"cliente" | "organizador">("cliente");

  return (
    <div className="flex items-center justify-center min-h-screen bg-[#0a0a0b] text-white">
      <div className="bg-[#161618] border border-white/10 p-8 rounded-3xl w-full max-w-sm space-y-6 shadow-2xl">
        <div className="text-center">
          <div className="w-16 h-16 bg-gradient-to-br from-purple-600 to-blue-500 rounded-2xl flex items-center justify-center shadow-[0_0_20px_rgba(168,85,247,0.3)] mx-auto mb-4">
            <span className="font-black text-3xl text-white italic">E</span>
          </div>
          <h1 className="text-2xl font-black bg-gradient-to-r from-purple-400 to-cyan-400 bg-clip-text text-transparent italic uppercase mb-1">EventFi</h1>
          <p className="text-gray-500 text-xs mb-6">Conecta tu wallet para acceder</p>
        </div>
        
        <div className="flex justify-center wallet-button-modern">
          <WalletMultiButton />
        </div>

        {publicKey && (
          <div className="space-y-4 pt-4 border-t border-white/5 animate-fadeIn">
            <input
              placeholder="¿Cómo te llamas?"
              className="w-full bg-black/50 border border-white/10 p-3 rounded-xl focus:border-purple-500 outline-none text-sm transition-colors"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
            <select
              className="w-full bg-black/50 border border-white/10 p-3 rounded-xl focus:border-purple-500 outline-none text-sm transition-colors cursor-pointer"
              value={role}
           onChange={(e) => setRole(e.target.value as "cliente" | "organizador")}
            >
              <option value="cliente">Soy Cliente (Comprar Tickets)</option>
              <option value="organizador">Soy Organizador (Crear Eventos)</option>
            </select>
            <button
              onClick={() => {
                if (!username) return;
                login(username, role);
              }}
              className="bg-white text-black font-black w-full p-3 rounded-xl hover:bg-purple-500 hover:text-white transition-all text-xs uppercase tracking-widest shadow-lg"
            >
              Entrar a la dApp
            </button>
          </div>
        )}
      </div>
    </div>
  );
}