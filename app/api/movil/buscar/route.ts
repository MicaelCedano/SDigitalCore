import { GET as search } from "@/app/api/search/imei/route";
import { withActor } from "@/lib/movil/http";

export async function GET(request: Request) {
  return withActor(request, () => search(request));
}
