import { GET as qc } from "@/app/api/mobile/qc/route";
import { withActor } from "@/lib/movil/http";

export async function GET(request: Request) {
  return withActor(request, () => qc(request));
}
