import Link from "next/link";
import { ArrowRight, BellRing } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { kroner } from "@/lib/format";
import { dagTekst } from "@/lib/perioder";
import { PAAMINDELSE_DAGE, sagsstatus, varighedTekst, type KommendeUdloeb } from "@/lib/fornyelser";
import { cn } from "@/lib/utils";

/** Påmindelse: aftaler der udløber inden for 1½ måned og stadig venter på kunden. */
export function FornyelsesPaamindelser({ sager }: { sager: KommendeUdloeb[] }) {
  if (sager.length === 0) return null;
  return (
    <Card className="border-warning/40">
      <CardHeader
        title={`Fornyelser · ${sager.length} ${sager.length === 1 ? "aftale udløber" : "aftaler udløber"} inden for 1½ måned`}
        description={`Vises ${PAAMINDELSE_DAGE} dage før udløb og indtil kunden har svaret.`}
        action={
          <Link href="/fornyelser?vis=45" className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
            Kommende udløb <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        }
      />
      <CardBody className="p-0">
        <ul className="divide-y divide-border">
          {sager.map((s) => {
            const st = sagsstatus(s.status);
            return (
              <li key={s.id}>
                <Link href={`/fornyelser/${s.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-2.5 text-sm hover:bg-secondary/60">
                  <BellRing className={cn("h-4 w-4 shrink-0", s.dageTil < 0 ? "text-danger" : "text-warning")} />
                  <span className="font-medium min-w-[10rem] flex-1">{s.kunde.name}</span>
                  <span className="text-muted-foreground flex-1 min-w-[10rem]">{s.produkt} · {s.sub}</span>
                  <span className="tabular w-24">{dagTekst(s.udloeb)}</span>
                  <span className={cn("tabular text-xs w-28", s.dageTil < 0 ? "text-danger" : "text-muted-foreground")}>
                    {s.dageTil < 0 ? `udløbet for ${-s.dageTil} dage siden` : s.dageTil === 0 ? "i dag" : `om ${s.dageTil} dage`}
                  </span>
                  <span className="tabular w-28 text-right">{s.aarspris == null ? "–" : kroner(s.aarspris)}</span>
                  <span className="tabular w-12 text-right text-muted-foreground">{varighedTekst(s.termMdr)}</span>
                  <Badge variant={st.variant}>{st.label}</Badge>
                </Link>
              </li>
            );
          })}
        </ul>
      </CardBody>
    </Card>
  );
}
