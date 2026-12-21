"use client";

import { Moon, Sparkles, Sun } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { vaelgTema } from "@/app/actions/tema";

/**
 * Det nordiske designs temaknapper: lys ↔ mørk, og en genvej tilbage til Cove.
 * Valget gemmes på brugeren (lib/tema.ts), så det følger med på alle enheder.
 */
export function ThemeToggle({ stor = false }: { stor?: boolean }) {
  const [moerk, setMoerk] = useState(false);
  const [cove, setCove] = useState(false);
  const [, start] = useTransition();

  useEffect(() => {
    setMoerk(document.documentElement.dataset.tema === "moerk");
    setCove(document.documentElement.dataset.tema === "cove");
  }, []);

  function skift() {
    // Fra Cove går man til det nordiske design; ellers skiftes mellem lys og mørk
    const ny = cove ? false : !moerk;
    setMoerk(ny);
    setCove(false);
    // Skift med det samme i browseren; serveren gemmer valget bagefter
    document.documentElement.classList.toggle("dark", ny);
    document.documentElement.classList.remove("cove");
    document.documentElement.dataset.tema = ny ? "moerk" : "lys";
    start(() => vaelgTema(ny ? "moerk" : "lys"));
  }

  const str = stor ? "h-10 w-10" : "h-9 w-9";
  return (
    <>
      <button
        onClick={skift}
        aria-label={cove ? "Skift til det nordiske design" : moerk ? "Skift til lyst tema" : "Skift til mørkt tema"}
        title={cove ? "Nordisk design" : moerk ? "Lyst tema" : "Mørkt tema"}
        className={`${str} grid place-items-center rounded-lg knap-glas`}
      >
        {moerk || cove ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </button>
      {!cove && <button
        onClick={() => start(() => vaelgTema("cove"))}
        aria-label="Skift til Cove-udseendet"
        title="Cove-udseendet"
        className={`${str} grid place-items-center rounded-lg knap-glas`}
      >
        <Sparkles className="h-4 w-4" />
      </button>}
    </>
  );
}
