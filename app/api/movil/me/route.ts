import { can } from "@/lib/auth/helpers";
import { movilJson, withActor } from "@/lib/movil/http";
import { WORKSPACE_PERMISSIONS } from "@/lib/mobile/workspace-data";
import { WORKSPACE_MODULES } from "@/lib/mobile/workspace-contract";

export async function GET(request: Request) {
  return withActor(request, async ({ user }) => {
    const grants = await Promise.all(WORKSPACE_MODULES.map((module) => can(WORKSPACE_PERMISSIONS[module.key])));
    return movilJson({ user, modules: WORKSPACE_MODULES.filter((_, index) => grants[index]) });
  });
}
