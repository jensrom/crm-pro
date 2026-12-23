import { kraevSuperAdmin } from "@/lib/auth";
import { OpretDialog } from "@/components/ui/opret-dialog";
import { NyBrugerFormular } from "@/components/indstillinger/NyBrugerFormular";
import { BekraeftSlet } from "@/components/ui/bekraeft-slet";
import Link from "next/link";
import { AlertTriangle, Crown, KeyRound, Lock, LogOut, ShieldCheck, Unlock } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { GemtAf } from "@/components/ui/gemt-af";
import { db } from "@/lib/db";
import { hentSession } from "@/lib/auth";
import { datoKort } from "@/lib/format";
import { gemBruger, logUdAlleSteder, nulstilPin, ophaevSpaerring, sletBruger } from "@/app/actions/auth";
import { BekraeftHandling } from "@/components/ui/bekraeft-handling";
import { HAENDELSE_TEKST } from "@/lib/sikkerhed";
import { cn } from "@/lib/utils";
import { ROLLER, normaliserRolle, rettigheder, rolleNavn } from "@/lib/roller";
import { sikrAfdelinger } from "@/lib/afdelinger";

export const dynamic = "force-dynamic";

const FEJL: Record<string, string> = {
  mangler: "Initialer, navn og PIN skal udfyldes.",
  pin: "PIN skal være 4–8 cifre.",
  "svag-pin": "Den PIN er for let at gætte (fx 1111, 1234, 9876 eller 1212). Vælg en anden — gerne 6 cifre.",
  initialer: "De initialer er allerede i brug.",
  "sidste-admin": "Der skal altid være mindst én aktiv superadministrator tilbage — ellers kan ingen komme ind i Indstillinger.",
  "sig-selv": "Du kan ikke slette din egen bruger.",
};

const BESKEDER: Record<string, string> = {
  oprettet: "Brugeren er oprettet.",
  gemt: "Brugeren er gemt.",
  pin: "PIN'en er nulstillet. Brugeren er logget ud på alle enheder og en evt. spærring er ophævet.",
  "logget-ud": "Brugeren er logget ud på alle enheder.",
  ophaevet: "Spærringen er ophævet.",
  slettet: "Brugeren er slettet.",
};

export default async function BrugerSide({
  searchParams,
}: {
  searchParams: Promise<{ rediger?: string; besked?: string; fejl?: string; "ny-bruger"?: string }>;
}) {
  await kraevSuperAdmin();
  const sp = await searchParams;
  const { rediger, besked, fejl } = sp;
  const nyBruger = sp["ny-bruger"] === "1";
  // Faste afdelinger (se lib/afdelinger.ts) skal altid kunne vælges.
  try { await sikrAfdelinger(); } catch { /* må ikke vælte siden */ }
  const [brugere, mig, profiler, log] = await Promise.all([
    db.user.findMany({ orderBy: [{ isActive: "desc" }, { initials: "asc" }], include: { senderProfile: { select: { name: true } } } }),
    hentSession(),
    db.senderProfile.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true, isDefault: true } }),
    db.securityEvent.findMany({ orderBy: { createdAt: "desc" }, take: 40 }),
  ]);
  const nu = new Date();
  const AfdelingValg = ({ id, valgt }: { id: string; valgt?: string | null }) => (
    <div>
      <Label htmlFor={id}>Afdeling (afsender på tilbud og ordrer)</Label>
      <Select id={id} name="senderProfileId" defaultValue={valgt ?? ""}>
        <option value="">{profiler.find((p) => p.isDefault) ? `Standard (${profiler.find((p) => p.isDefault)!.name})` : "Ingen — fælles oplysninger"}</option>
        {profiler.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </Select>
    </div>
  );
  const under = rediger ? brugere.find((b) => b.id === rediger) : null;

  return (
    <div className="max-w-4xl flex flex-col gap-5">
      <details className="group rounded-2xl border border-[color:var(--linje)] bg-card/60">
        <summary className="cursor-pointer list-none px-5 py-3 flex items-center justify-between gap-3 text-sm">
          <span className="font-semibold">Roller og rettigheder</span>
          <span className="text-xs text-muted-foreground group-open:hidden">Vis</span>
          <span className="text-xs text-muted-foreground hidden group-open:inline">Skjul</span>
        </summary>
        <div className="overflow-x-auto border-t border-[color:var(--linje)]">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wide text-muted-foreground border-b border-border">
                <th className="px-5 py-2 font-medium">Rolle</th>
                <th className="px-3 py-2 font-medium">Salg</th>
                <th className="px-3 py-2 font-medium">Kunder</th>
                <th className="px-5 py-2 font-medium">Særligt</th>
              </tr>
            </thead>
            <tbody>
              {ROLLER.map((r) => {
                const ret = rettigheder(r.key);
                const niv = (n: string) => (n === "skriv" ? "Skrive" : n === "laes" ? "Læse" : "—");
                return (
                  <tr key={r.key} className="border-b border-border/60 last:border-0 stribe">
                    <td className="px-5 py-1.5 font-medium whitespace-nowrap">{r.label}</td>
                    <td className="px-3 py-1.5 whitespace-nowrap">{niv(ret.salg)}</td>
                    <td className="px-3 py-1.5 whitespace-nowrap">{niv(ret.kunder)}</td>
                    <td className="px-5 py-1.5 text-muted-foreground">
                      {[
                        ret.indstillinger && "Systemindstillinger",
                        ret.opsaetning && "Katalog, priser, årsmål, hurtigtekster, dokumenter",
                        ["admin", "superadmin"].includes(r.key) && "Slette · sætte kunder inaktive",
                        ret.intern && "Intern salg",
                        ret.opgaver && ret.salg !== "skriv" && "Krydse aktiviteter af",
                      ].filter(Boolean).join(" · ") || "–"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </details>

      {besked && BESKEDER[besked] && (
        <Card className="border-success/40 bg-success/[0.06]"><CardBody className="text-sm">{BESKEDER[besked]}</CardBody></Card>
      )}
      {fejl && FEJL[fejl] && !nyBruger && (
        <Card className="border-danger/40 bg-danger/[0.06]">
          <CardBody className="text-sm flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 text-danger mt-0.5 shrink-0" />
            {FEJL[fejl]}
          </CardBody>
        </Card>
      )}

      <Card>
        <CardHeader
          title={`Brugere (${brugere.length})`}
          description="Login sker med initialer og PIN."
          action={
            <OpretDialog id="ny-bruger" knap="Tilføj bruger" titel="Tilføj bruger" beskrivelse="Initialer og PIN er login. Resten står på tilbud, ordrer og i systemet." inline aabenFraStart={!!(fejl && FEJL[fejl] && nyBruger)}>
              <NyBrugerFormular profiler={profiler} fejl={fejl ? FEJL[fejl] : null} />
            </OpretDialog>
          }
        />
        <CardBody className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wide text-muted-foreground border-b border-border">
                  <th className="px-5 py-2 font-medium">Bruger</th>
                  <th className="px-3 py-2 font-medium hidden md:table-cell">Mail</th>
                  <th className="px-3 py-2 font-medium">Rolle</th>
                  <th className="px-3 py-2 font-medium whitespace-nowrap hidden sm:table-cell">Sidst inde</th>
                  <th className="px-5 py-2 font-medium" />
                </tr>
              </thead>
              <tbody>
                {brugere.map((b) => (
                  <tr data-href={`/indstillinger/brugere?rediger=${b.id}`} key={b.id} className={cn("stribe hover:bg-secondary/60", !b.isActive && "opacity-60")}>
                    <td className="px-5 py-1.5 max-w-[22rem]">
                      <div className="flex items-baseline gap-2.5 min-w-0">
                        <span className="font-semibold tracking-widest w-12 shrink-0">{b.initials}</span>
                        <span className="truncate">
                          {b.name}
                          {b.id === mig?.id && <span className="ml-1.5 text-xs text-muted-foreground">(dig)</span>}
                          {(b.title || b.senderProfile) && (
                            <span className="ml-1.5 text-xs text-muted-foreground">· {[b.title, b.senderProfile?.name].filter(Boolean).join(" · ")}</span>
                          )}
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-1.5 text-muted-foreground text-xs truncate max-w-[14rem] hidden md:table-cell">{b.email ?? "–"}</td>
                    <td className="px-3 py-1.5 whitespace-nowrap">
                      {b.role === "superadmin"
                        ? <Badge variant="default"><Crown className="h-3 w-3 mr-1 inline" />Superadministrator</Badge>
                        : normaliserRolle(b.role) === "admin"
                        ? <Badge variant="info"><ShieldCheck className="h-3 w-3 mr-1 inline" />Administrator</Badge>
                        : <Badge variant={b.role.startsWith("tekniker") ? "warning" : "muted"}>{rolleNavn(b.role)}</Badge>}
                      {!b.isActive && <Badge variant="muted" className="ml-1.5">Deaktiveret</Badge>}
                      {b.lockedUntil && b.lockedUntil > nu && (
                        <Badge variant="danger" className="ml-1.5"><Lock className="h-3 w-3 mr-1 inline" />Spærret til {b.lockedUntil.toLocaleTimeString("da-DK", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Copenhagen" })}</Badge>
                      )}
                    </td>
                    <td className="px-3 py-1.5 text-xs text-muted-foreground tabular whitespace-nowrap hidden sm:table-cell">{b.lastLoginAt ? datoKort(b.lastLoginAt) : "aldrig"}</td>
                    <td className="px-5 py-1">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link href={`/indstillinger/brugere?rediger=${b.id}`}>
                          <Button size="sm" variant="ghost" type="button" className="text-xs px-2">Rediger</Button>
                        </Link>
                        {b.lockedUntil && b.lockedUntil > nu && (
                          <form action={ophaevSpaerring.bind(null, b.id)}>
                            <BekraeftHandling titel={`Ophæv spærringen af ${b.initials}?`} tekst="Brugeren kan logge ind med det samme igen." jaTekst="Ja, ophæv" title="Ophæv spærring" className="p-1 rounded text-muted-foreground hover:text-foreground">
                              <Unlock className="h-4 w-4" /><span className="sr-only">Ophæv spærring</span>
                            </BekraeftHandling>
                          </form>
                        )}
                        <form action={logUdAlleSteder.bind(null, b.id)}>
                          <BekraeftHandling
                            titel={`Log ${b.initials} ud på alle enheder?`}
                            tekst={b.id === mig?.id ? "Du bliver selv logget ud her og skal logge ind igen." : "Brugeren skal logge ind igen på computer, telefon og tablet — fx efter en mistet telefon."}
                            jaTekst="Ja, log ud"
                            title="Log ud på alle enheder"
                            className="p-1 rounded text-muted-foreground hover:text-foreground"
                          >
                            <LogOut className="h-4 w-4" /><span className="sr-only">Log ud på alle enheder</span>
                          </BekraeftHandling>
                        </form>
                        <form action={async () => { "use server"; await sletBruger(b.id); }}>
                          <BekraeftSlet hvad={`brugeren ${b.initials}${b.name ? ` (${b.name})` : ""}`} className="p-1 rounded text-muted-foreground hover:text-danger" />
                        </form>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardBody>
      </Card>

      {under ? (
        <>
          <Card>
            <CardHeader title={`Rediger ${under.initials}`} description="Initialerne kan ikke ændres — de er brugerens identitet i systemet." />
            <CardBody>
              <form key={under.id} action={gemBruger.bind(null, under.id)} className="grid sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2"><Label htmlFor="name">Navn</Label><Input id="name" name="name" defaultValue={under.name} required /></div>
                <div><Label htmlFor="email">Mail</Label><Input id="email" name="email" type="email" defaultValue={under.email ?? ""} /></div>
                <div><Label htmlFor="phone">Tlf. direkte</Label><Input id="phone" name="phone" defaultValue={under.phone ?? ""} /></div>
                <div><Label htmlFor="mobile">Tlf. mobil</Label><Input id="mobile" name="mobile" defaultValue={under.mobile ?? ""} /></div>
                <div><Label htmlFor="title">Stilling</Label><Input id="title" name="title" defaultValue={under.title ?? ""} /></div>
                <AfdelingValg id="afd" valgt={under.senderProfileId} />
                <div>
                  <Label htmlFor="role">Rolle</Label>
                  <Select id="role" name="role" defaultValue={normaliserRolle(under.role)}>
                    {ROLLER.map((r) => <option key={r.key} value={r.key}>{r.label} — {r.beskrivelse}</option>)}
                  </Select>
                </div>
                <label className="sm:col-span-2 flex items-center gap-2 text-sm">
                  <input type="checkbox" name="isActive" defaultChecked={under.isActive} className="h-4 w-4 rounded border-input accent-[hsl(var(--primary))]" />
                  Aktiv — kan logge ind
                </label>
                <div className="sm:col-span-2 flex flex-wrap items-center justify-end gap-x-3 gap-y-2">
                  <GemtAf af={under.updatedBy} tid={under.updatedAt} className="mr-auto" />
                  <Link href="/indstillinger/brugere"><Button variant="secondary" type="button">Fortryd</Button></Link>
                  <Button type="submit">Gem bruger</Button>
                </div>
              </form>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Nulstil PIN" description="Du kan ikke se den gamle PIN — kun sætte en ny." />
            <CardBody>
              <form action={nulstilPin.bind(null, under.id)} className="flex items-end gap-3">
                <div className="w-48">
                  <Label htmlFor="npin">Ny PIN (4–8 cifre)</Label>
                  <Input id="npin" name="pin" type="password" inputMode="numeric" required placeholder="4–8 cifre" />
                </div>
                <Button variant="secondary" type="submit"><KeyRound className="h-3.5 w-3.5" /> Sæt ny PIN</Button>
              </form>
            </CardBody>
          </Card>
        </>
      ) : null}

      <Card>
        <CardHeader title="Sikkerhedslog" description="De seneste 40 hændelser: login, spærringer, ændringer af brugere og udtræk af data." />
        <CardBody className="p-0">
          {log.length === 0 ? (
            <p className="px-5 py-4 text-sm text-muted-foreground">Ingen hændelser endnu.</p>
          ) : (
            <ul className="divide-y divide-border text-sm max-h-[420px] overflow-y-auto">
              {log.map((h) => {
                const rod = ["login-fejl", "login-spaerret", "ip-spaerret"].includes(h.type);
                return (
                  <li key={h.id} className="px-5 py-1.5 flex items-center gap-3 stribe">
                    <span className="text-xs text-muted-foreground tabular w-28 shrink-0">
                      {h.createdAt.toLocaleString("da-DK", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Copenhagen" })}
                    </span>
                    <Badge variant={rod ? "danger" : "muted"} className="shrink-0">{HAENDELSE_TEKST[h.type] ?? h.type}</Badge>
                    <span className="font-medium tracking-wider w-14 shrink-0">{h.initials ?? "–"}</span>
                    <span className="text-xs text-muted-foreground truncate flex-1 min-w-0">{h.detail ?? ""}</span>
                    <span className="text-xs text-muted-foreground tabular shrink-0 hidden sm:inline">{h.ip ?? ""}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </CardBody>
      </Card>

      <p className="text-xs text-muted-foreground max-w-prose">
        PIN'en gemmes som en scrypt-hash med eget salt — hverken du eller nogen anden kan læse den ud af databasen.
        Fem forkerte forsøg i træk spærrer brugeren i 15 minutter, og hver ny spærring varer dobbelt så længe (højst 24 timer).
        20 forkerte forsøg fra samme netværk på 15 minutter spærrer netværket. PIN-koder som 1111, 1234 og 1212 kan ikke vælges.
        Ny PIN, ny rolle eller deaktivering logger brugeren ud på alle enheder med det samme.
      </p>
    </div>
  );
}
