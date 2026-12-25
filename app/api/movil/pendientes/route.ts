import { movilJson, withActor } from "@/lib/movil/http";
import { listPending } from "@/lib/movil/pendientes";

export async function GET(request: Request) {
  return withActor(request, async ({ user }) => movilJson(await listPending(user)));
}
