import { z } from "zod";
import { POST as register } from "@/app/api/mobile/push-token/route";
import { prisma } from "@/lib/db/prisma";
import { movilJson, readJson, withActor } from "@/lib/movil/http";

export async function POST(request: Request) {
  return withActor(request, () => register(request));
}

const schema = z.object({ token: z.string().min(20).max(4096) });

export async function DELETE(request: Request) {
  return withActor(request, async ({ user }) => {
    const parsed = schema.safeParse(await readJson(request));
    if (!parsed.success) return movilJson({ error: "Token inválido." }, 400);
    await prisma.pushDevice.deleteMany({ where: { userId: user.id, token: parsed.data.token } });
    return movilJson({ ok: true });
  });
}
