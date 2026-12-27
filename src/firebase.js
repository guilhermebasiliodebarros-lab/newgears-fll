import { initializeApp } from "firebase/app";
import { initializeAuth, browserSessionPersistence, browserPopupRedirectResolver } from 'firebase/auth';
import {
  initializeFirestore,
  memoryLocalCache
} from "firebase/firestore";

// --- AQUI ENTRA O CÓDIGO QUE VOCÊ COPIOU DO SITE ---
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyAeHmw9cMxzhu-nbXDIU21DxkcwZU0kKtM",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "gestao-new-gears.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "gestao-new-gears",
  storageBucket: "gestao-new-gears.firebasestorage.app",
  messagingSenderId: "230026094824",
  appId: "1:230026094824:web:fbc826414e299dba89815d"
};
// ---------------------------------------------------

const app = initializeApp(firebaseConfig);
// O acesso real sempre usa Firebase Auth. Sessões em computadores de uso
// compartilhado não ficam persistentes após fechar o navegador.
export const auth = initializeAuth(app, { persistence: browserSessionPersistence, popupRedirectResolver: browserPopupRedirectResolver });
export const FIREBASE_AUTH_ENABLED = true;
export const db = initializeFirestore(app, { localCache: memoryLocalCache() });
