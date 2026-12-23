import { BekraeftSlet } from "@/components/ui/bekraeft-slet";
import { OpretDialog } from "@/components/ui/opret-dialog";
import { kanSkrive } from "@/lib/roller";
import { kraevBruger, kraevSkriv, kraevAdmin } from "@/lib/auth";
import Link from "next/link";
import { CalendarClock, Check, Undo2 } from "lucide-react";
import { Card, CardBody, CardHeader, EmptyState, StatCard } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { db } from "@/lib/db";
import { datoKort, dato, tal } from "@/lib/format";
import { AKTIVITETSTYPER, label } from "@/lib/labels";
import { opretAktivitet, skiftAktivitet, sletAktivitet } from "@/app/actions/salg";
import { BekraeftHandling } from "@/components/ui/bekraeft-handling";

import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AktiviteterSide() {
  const mig = await kraevBruger();
  const skriv = kanSkrive(mig.ret.salg);
  const [aktiviteter, kunder] = await Promise.all([
    db.activity.findMany({
      include: { company: { select: { id: true, name: true } } },
      orderBy: [{ completedAt: "asc" }, { dueDate: "asc" }, { createdAt: "desc" }],
      take: 200,
    }),
    db.company.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);

  const nu = new Date();
  const aabne = aktiviteter.filter((a) => !a.completedAt);
  const forfaldne = aabne.filter((a) => a.dueDate && a.dueDate < nu);
  const faerdige = aktiviteter.filter((a) => a.completedAt);

  return (
    <div className="max-w-[1100px] flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Åbne" value={tal(aabne.length)} sub="ikke afsluttet" />
        <StatCard label="Forfaldne" value={tal(forfaldne.length)} sub="forfald overskredet" highlight={forfaldne.length > 0} />
        <StatCard label="Afsluttede" value={tal(faerdige.length)} />
      </div>

      {skriv && (
      <OpretDialog id="ny-aktivitet" knap="Ny aktivitet" titel="Ny aktivitet">
          <form action={opretAktivitet} className="grid sm:grid-cols-2 gap-4 items-end">
            <div>
              <Label htmlFor="t">Type</Label>
              <Select id="t" name="type" defaultValue="opgave">
                {AKTIVITETSTYPER.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}
              </Select>
            </div>
            <div className=""><Label htmlFor="s">Emne</Label><Input id="s" name="subject" required placeholder="fx Ring om ledige pladser" /></div>
            <div>
              <Label htmlFor="c">Kunde</Label>
              <Select id="c" name="companyId" defaultValue="">
                <option value="">Ingen</option>
                {kunder.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
              </Select>
            </div>
            <div><Label htmlFor="d">Forfald</Label><Input id="d" name="dueDate" type="date" /></div>
            <div className="sm:col-span-2 "><Textarea name="description" placeholder="Beskrivelse (valgfri)" className="min-h-[38px]" /></div>
            <div className="sm:col-span-2 flex justify-end"><Button type="submit">Tilføj</Button></div>
          </form>
        </OpretDialog>
      )}

      <Card>
        <CardHeader title={`Åbne aktiviteter (${aabne.length})`} />
        <CardBody className="p-0">
          {aabne.length === 0 ? (
            <EmptyState title="Intet udestående" icon={CalendarClock} description="Alt er lukket af." />
          ) : (
            <ul className="divide-y divide-border/60">
              {aabne.map((a) => {
                const forfalden = a.dueDate && a.dueDate < nu;
                return (
                  <li data-href={a.company ? `/kunder/${a.company.id}` : undefined} key={a.id} className="px-5 py-2 flex items-center gap-3 text-sm stribe" title={a.description ?? undefined}>
                    {mig.ret.opgaver && (
                    <form action={async () => { "use server"; await skiftAktivitet(a.id, true); }}>
                      <BekraeftHandling
                        titel="Markér som udført?"
                        tekst={<><span className="font-medium text-foreground">{a.subject}</span>{a.company ? ` · ${a.company.name}` : ""}<br />Den flyttes til Afsluttet og kan genåbnes derfra.</>}
                        jaTekst="Ja, udført"
                        title="Markér som udført"
                        className="group h-6 w-6 shrink-0 rounded-full border-2 border-foreground/55 bg-background/40 grid place-items-center text-foreground/0 hover:border-primary hover:bg-primary/20 hover:text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <Check className="h-3.5 w-3.5" strokeWidth={3} />
                        <span className="sr-only">Markér som udført</span>
                      </BekraeftHandling>
                    </form>
                    )}
                    <Badge variant="muted">{label(AKTIVITETSTYPER, a.type)}</Badge>
                    <span className="font-medium truncate min-w-0 flex-1">
                      {a.subject}
                      {a.description && <span className="font-normal text-xs text-muted-foreground"> · {a.description}</span>}
                    </span>
                    {a.company && (
                      <Link href={`/kunder/${a.company.id}`} className="text-xs text-muted-foreground hover:text-primary whitespace-nowrap truncate max-w-[14rem]">
                        {a.company.name}
                      </Link>
                    )}
                    <span className={cn("text-xs tabular whitespace-nowrap w-20 text-right", forfalden ? "text-danger font-medium" : "text-muted-foreground")}>
                      {a.dueDate ? datoKort(a.dueDate) : "–"}
                    </span>
                    {skriv && (
                    <form action={async () => { "use server"; await sletAktivitet(a.id); }}>
                      <BekraeftSlet hvad={`opgaven "${a.subject}"`} className="text-xs text-muted-foreground hover:text-danger px-2 h-7">Slet</BekraeftSlet>
                    </form>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </CardBody>
      </Card>

      {faerdige.length > 0 && (
        <Card>
          <CardHeader title={`Afsluttet (${faerdige.length})`} />
          <CardBody className="p-0">
            <ul className="divide-y divide-border/60">
              {faerdige.slice(0, 40).map((a) => (
                <li data-href={a.company ? `/kunder/${a.company.id}` : undefined} key={a.id} className="px-5 py-2 flex items-center gap-3 text-sm stribe">
                  <div className="min-w-0 flex-1 truncate">
                    <span className="line-through text-muted-foreground">{a.subject}</span>
                    {a.company && <span className="text-xs text-muted-foreground"> · {a.company.name}</span>}
                  </div>
                  <span className="text-xs text-muted-foreground tabular shrink-0">{dato(a.completedAt)}</span>
                  {mig.ret.opgaver && (
                  <form action={async () => { "use server"; await skiftAktivitet(a.id, false); }}>
                    <button type="submit" aria-label="Genåbn" className="text-muted-foreground hover:text-foreground p-1 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      <Undo2 className="h-3.5 w-3.5" />
                    </button>
                  </form>
                  )}
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      )}
    </div>
  );
}
