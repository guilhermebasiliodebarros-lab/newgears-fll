import { initializeApp } from "firebase/app";
import { initializeAuth, browserSessionPersistence, browserPopupRedirectResolver, connectAuthEmulator } from 'firebase/auth';
import {
  initializeFirestore, connectFirestoreEmulator,
  memoryLocalCache
} from "firebase/firestore";

// --- AQUI ENTRA O CÓDIGO QUE VOCÊ COPIOU DO SITE ---
// Local candidate tests never use the live project, even if a .env file exists.
const localEmulator = import.meta.env.DEV && import.meta.env.VITE_NEWGEARS_EMULATOR === 'true';
const firebaseConfig = localEmulator ? { apiKey:'demo-api-key', authDomain:'localhost', projectId:'demo-newgears-security', appId:'1:123:web:demo' } : {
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
export const auth = initializeAuth(app, { persistence: browserSessionPersistence, popupRedirectResolver: browserPopupRedirectResolver, connectAuthEmulator });
if (localEmulator) connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings:true });
export const FIREBASE_AUTH_ENABLED = true;
export const db = initializeFirestore(app, { localCache: memoryLocalCache() });
if (localEmulator) connectFirestoreEmulator(db,'127.0.0.1',8182);
