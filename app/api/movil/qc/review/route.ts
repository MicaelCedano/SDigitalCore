import { POST as handler } from "@/app/api/mobile/qc/review/route";
import { withActor } from "@/lib/movil/http";

export async function POST(request: Request) {
  return withActor(request, () => handler(request));
}
