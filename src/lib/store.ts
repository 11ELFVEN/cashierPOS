import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

interface User {
  email: string;
  role: string;
  nama: string;
}

interface AppState {
  user: User | null;
  setUser: (user: User | null) => void;
  loginTime: number | null;
  logout: () => void;
}

const SESSION_DURATION = 14 * 24 * 60 * 60 * 1000; // 14 hari dalam milidetik

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      user: null,
      loginTime: null,
      setUser: (user) => set({ user, loginTime: Date.now() }),
      logout: () => set({ user: null, loginTime: null }),
    }),
    {
      name: 'wnb-kasir-storage', // name of the item in the storage
      storage: createJSONStorage(() => localStorage), 
      onRehydrateStorage: () => (state) => {
        // Cek kedaluwarsa 2 minggu saat aplikasi diload ulang di browser
        if (state && state.loginTime) {
          const now = Date.now();
          if (now - state.loginTime > SESSION_DURATION) {
            console.log("Sesi 14 hari habis. Logout otomatis.");
            state.user = null;
            state.loginTime = null;
          }
        }
      }
    }
  )
);
