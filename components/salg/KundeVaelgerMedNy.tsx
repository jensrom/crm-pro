"use client";

import { useRouter } from "next/navigation";
import { Select } from "@/components/ui/input";

const NY = "__ny-kunde";

/**
 * Kundevalg med "+ Ny kunde…" øverst i listen. Vælges den, går man til
 * oprettelsen af en ny kunde og kommer bagefter tilbage hertil med den nye
 * kunde valgt.
 */
export function KundeVaelgerMedNy({
  kunder,
  valgt,
  retur,
  kanOprette,
  id,
}: {
  kunder: { id: string; name: string }[];
  valgt?: string | null;
  /** Siden man vender tilbage til, fx /leads */
  retur: string;
  kanOprette: boolean;
  id?: string;
}) {
  const router = useRouter();
  return (
    <Select
      id={id}
      name="companyId"
      required
      defaultValue={valgt && kunder.some((k) => k.id === valgt) ? valgt : ""}
      onChange={(e) => {
        if (e.target.value === NY) router.push(`/kunder/ny?retur=${encodeURIComponent(retur)}`);
      }}
    >
      {/* Pladsholderen vises i feltet, men ikke i listen — så "Ny kunde" står øverst */}
      <option value="" disabled hidden>Vælg kunde…</option>
      {kanOprette && <option value={NY}>+ Ny kunde…</option>}
      {kunder.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
    </Select>
  );
}
