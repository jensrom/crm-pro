import { Pin, PinOff, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, Textarea } from "@/components/ui/input";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { LOGTYPER, label } from "@/lib/labels";
import { dato, datoKort } from "@/lib/format";
import { skiftFastgjort, skrivLog, sletLog } from "@/app/actions/logbog";
import { cn } from "@/lib/utils";
import { BekraeftSlet } from "@/components/ui/bekraeft-slet";

type Post = {
  id: string;
  kind: string;
  content: string;
  pinned: boolean;
  author: string | null;
  createdAt: Date;
};

/**
 * Logbogen sidder øverst i højre spalte, fordi det er den man skal kunne
 * skrive i uden at lede — og det første man vil vide når man åbner en kunde.
 */
export function Logbog({ kundeId, poster, kanSkrive = true }: { kundeId: string; poster: Post[]; kanSkrive?: boolean }) {
  const fastgjorte = poster.filter((p) => p.pinned);
  const oevrige = poster.filter((p) => !p.pinned);

  return (
    <Card>
      <CardHeader title="Logbog" description="Det korte referat. Hvad blev der sagt, aftalt eller bemærket?" />
      <CardBody className="p-0">
        {kanSkrive && <form action={skrivLog.bind(null, kundeId)} className="px-5 py-4 border-b border-border flex flex-col gap-2.5">
          <Textarea name="content" required placeholder="Skriv en linje…" className="min-h-[64px]" />
          <div className="flex items-center gap-2">
            <Select name="kind" defaultValue="note" aria-label="Type" className="w-32 h-8 text-xs">
              {LOGTYPER.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
            </Select>
            <Button size="sm" type="submit" className="ml-auto">Skriv i logbogen</Button>
          </div>
        </form>}

        {poster.length === 0 ? (
          <p className="px-5 py-6 text-sm text-muted-foreground">Tom endnu. Første linje bliver den vigtigste om tre måneder.</p>
        ) : (
          <ul className="divide-y divide-border/60 max-h-[560px] overflow-y-auto">
            {[...fastgjorte, ...oevrige].map((p) => (
              <li key={p.id} className={cn("group px-5 py-2 flex items-center gap-3 text-sm even:bg-muted/45", p.pinned && "!bg-primary/[0.05]")}>
                <span className="text-xs text-muted-foreground tabular whitespace-nowrap w-16 shrink-0" title={dato(p.createdAt)}>{datoKort(p.createdAt)}</span>
                <span className="text-xs text-muted-foreground whitespace-nowrap w-8 shrink-0">{p.author ?? ""}</span>
                <span className="text-xs text-muted-foreground whitespace-nowrap w-20 shrink-0 truncate">{label(LOGTYPER, p.kind)}</span>
                <p className="truncate min-w-0 flex-1" title={p.content}>{p.content}</p>
                {kanSkrive && <div className={cn("flex items-center gap-0.5 shrink-0 self-center", !p.pinned && "opacity-0 group-hover:opacity-100 focus-within:opacity-100")}>
                  <form action={skiftFastgjort.bind(null, p.id, kundeId, !p.pinned)}>
                    <button
                      type="submit"
                      aria-label={p.pinned ? "Frigør" : "Fastgør"}
                      title={p.pinned ? "Frigør" : "Fastgør øverst"}
                      className={cn("p-1 rounded hover:text-primary", p.pinned ? "text-primary" : "text-muted-foreground")}
                    >
                      {p.pinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
                    </button>
                  </form>
                  <form action={sletLog.bind(null, p.id, kundeId)}>
                    <BekraeftSlet kraever="superadmin" hvad="posten i logbogen" className="p-1 rounded text-muted-foreground hover:text-danger" />
                  </form>
                </div>}
              </li>
            ))}
          </ul>
        )}
      </CardBody>
    </Card>
  );
}
