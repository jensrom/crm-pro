import { cookies } from "next/headers";
import { kraevSuperAdmin } from "@/lib/auth";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { CoveVisning } from "@/components/indstillinger/CoveVisning";
import { COVE_KIKS, laesCoveValg } from "@/lib/tema";

export const dynamic = "force-dynamic";

/** Indstillinger → Udseende (kun superadministrator). */
export default async function UdseendeSide() {
  await kraevSuperAdmin();
  const kiks = await cookies();
  return (
    <div className="max-w-2xl flex flex-col gap-5">
      <Card>
        <CardHeader title="Udseende" description="Coves visning. Valgene gemmes på denne enhed og slår igennem med det samme." />
        <CardBody className="py-1">
          <CoveVisning start={laesCoveValg(kiks.get(COVE_KIKS)?.value)} />
        </CardBody>
      </Card>
    </div>
  );
}
