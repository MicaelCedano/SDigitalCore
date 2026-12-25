import { movilJson, withActor } from "@/lib/movil/http";
import { readHome } from "@/lib/movil/inicio";

export async function GET(request: Request) {
  return withActor(request, async ({ user }) => movilJson(await readHome(user)));
}
