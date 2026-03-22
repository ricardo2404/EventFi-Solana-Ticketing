import { Buffer } from 'buffer';
window.Buffer = Buffer;


// ... el resto de tus imports
// ... resto de tus imports (React, App, etc)


import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Providers } from "./providers";
import AuthProvider from "../components/AuthContext";
import App from "./App";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Providers>
      <AuthProvider>
        <App />
      </AuthProvider>
    </Providers>
  </StrictMode>
);