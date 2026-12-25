import { GET as workspace } from "@/app/api/mobile/workspace/route";
import { withActor } from "@/lib/movil/http";

export async function GET(request: Request) {
  return withActor(request, () => workspace(request));
}
