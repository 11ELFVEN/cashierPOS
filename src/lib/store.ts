import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

interface User {
  email: string;
  role: string;
  nama: string;
}

export interface CartItem {
  id: string | number;
  name: string;
  price: number;
  qty: number;
  category: string;
  image: string;
  isPackage: boolean;
  packageDetails?: string;
}

interface AppState {
  // Auth
  user: User | null;
  setUser: (user: User | null) => void;
  loginTime: number | null;
  logout: () => void;

  // POS State
  cart: CartItem[];
  addToCart: (item: any) => void;
  removeFromCart: (id: string | number) => void;
  updateQty: (id: string | number, delta: number) => void;
  clearCart: () => void;

  // Config & Shift
  warungConfig: any;
  setWarungConfig: (config: any) => void;
  activeShift: string | null;
  setActiveShift: (shiftId: string | null) => void;

  // Offline Mode
  offlineQueue: any[];
  addOfflineTransaction: (trx: any) => void;
  removeOfflineTransaction: (idTrx: string) => void;
  clearOfflineQueue: () => void;
}

import { safeLocalStorage } from './utils';

const SESSION_DURATION = 14 * 24 * 60 * 60 * 1000; // 14 hari dalam milidetik

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      user: null,
      loginTime: null,
      setUser: (user) => set({ user, loginTime: Date.now() }),
      logout: () => set({ user: null, loginTime: null, activeShift: null, cart: [] }),
      
      cart: [],
      addToCart: (item) => set((state) => {
        const existing = state.cart.find((c) => c.id === item.id);
        if (existing) {
          return { cart: state.cart.map((c) => c.id === item.id ? { ...c, qty: c.qty + 1 } : c) };
        }
        return { cart: [...state.cart, { ...item, qty: 1 }] };
      }),
      removeFromCart: (id) => set((state) => ({ cart: state.cart.filter((c) => c.id !== id) })),
      updateQty: (id, delta) => set((state) => ({
        cart: state.cart.map((c) => {
          if (c.id === id) {
            const newQty = c.qty + delta;
            return { ...c, qty: newQty > 0 ? newQty : 1 }; // Min qty is 1
          }
          return c;
        })
      })),
      clearCart: () => set({ cart: [] }),

      warungConfig: { name: "WNB Kasir", address: "", phone: "", footer: "", logo: "", qris: "" },
      setWarungConfig: (config) => set({ warungConfig: config }),
      
      activeShift: null,
      setActiveShift: (shiftId) => set({ activeShift: shiftId }),

      offlineQueue: [],
      addOfflineTransaction: (trx) => set((state) => ({ offlineQueue: [...state.offlineQueue, trx] })),
      removeOfflineTransaction: (idTrx) => set((state) => ({ offlineQueue: state.offlineQueue.filter(t => t.idTrx !== idTrx) })),
      clearOfflineQueue: () => set({ offlineQueue: [] }),
    }),
    {
      name: 'wnb-kasir-storage',
      storage: createJSONStorage(() => ({
        getItem: (name) => safeLocalStorage.getItem(name),
        setItem: (name, value) => safeLocalStorage.setItem(name, value),
        removeItem: (name) => safeLocalStorage.removeItem(name),
      })), 
      onRehydrateStorage: () => (state) => {
        if (state && state.loginTime) {
          const now = Date.now();
          if (now - state.loginTime > SESSION_DURATION) {
            console.log("Sesi 14 hari habis. Logout otomatis.");
            state.user = null;
            state.loginTime = null;
            state.activeShift = null;
          }
        }
      }
    }
  )
);
