import { z } from "zod";
import { movilJson, readJson, withActor } from "@/lib/movil/http";
import { closeMobileSession } from "@/lib/movil/session";

const schema = z.object({ widgetToken: z.string().max(300).optional(), pushToken: z.string().max(4096).optional() });

export async function POST(request: Request) {
  return withActor(request, async ({ user, sessionId }) => {
    const parsed = schema.safeParse((await readJson(request)) ?? {});
    const data = parsed.success ? parsed.data : {};
    await closeMobileSession(sessionId, user.id, data.widgetToken, data.pushToken);
    return movilJson({ ok: true });
  });
}
