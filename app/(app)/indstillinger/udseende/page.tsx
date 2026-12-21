import { redirect } from "next/navigation";

/** Udseende ligger nu i menuen (Cove er eneste udseende). Gamle links sendes videre. */
export default function UdseendeSide() {
  redirect("/indstillinger");
}
