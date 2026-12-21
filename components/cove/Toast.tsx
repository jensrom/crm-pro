"use client";

import { createContext, useCallback, useContext, useState } from "react";
import { CheckCircle2 } from "lucide-react";

/** Mørk toast-pille øverst i midten — bekræfter en handling uden at forstyrre. */
type Toast = { id: number; tekst: string };
const Ctx = createContext<(tekst: string) => void>(() => {});

export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const vis = useCallback((tekst: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, tekst }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);
  return (
    <Ctx.Provider value={vis}>
      {children}
      <div aria-live="polite" className="fixed top-4 left-1/2 -translate-x-1/2 z-[80] flex flex-col items-center gap-2 pointer-events-none">
        {toasts.map((t) => (
          <div key={t.id} className="cove-toast pointer-events-auto">
            <CheckCircle2 className="h-4 w-4 text-[#3B7BFF] shrink-0" />
            {t.tekst}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
