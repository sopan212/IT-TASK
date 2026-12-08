import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyBsqoR9DrdB5Tt0a0JuuSyenXzGicKlY2g',
  authDomain: 'it-ticket-7bf8a.firebaseapp.com',
  projectId: 'it-ticket-7bf8a',
  storageBucket: 'it-ticket-7bf8a.firebasestorage.app',
  messagingSenderId: '463416219379',
  appId: '1:463416219379:web:ea410c24427e7f76af0986',
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

let firestoreInstance: Firestore;
try {
  firestoreInstance = initializeFirestore(app, {
    localCache: persistentLocalCache({
      tabManager: persistentMultipleTabManager(),
    }),
  });
} catch {
  firestoreInstance = getFirestore(app);
}
export const db = firestoreInstance;

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: 'select_account',
});

export const ALLOWED_ADMIN_EMAIL = (
  import.meta.env.VITE_ALLOWED_EMAIL || ''
)
  .trim()
  .toLowerCase();

export function isAuthorizedUserEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  if (!ALLOWED_ADMIN_EMAIL) return false;
  return email.trim().toLowerCase() === ALLOWED_ADMIN_EMAIL;
}
