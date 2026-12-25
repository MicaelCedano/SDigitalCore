import { AsyncLocalStorage } from "node:async_hooks";

/**
 * Actor de la solicitud cuando la identidad no viene de la cookie de Auth.js
 * (la app móvil usa token Bearer). Vive solo durante esa solicitud; en la web
 * el almacén está vacío y todo sigue igual.
 */
export type RequestActor = { id: string; email: string; name: string | null };

export const requestActor = new AsyncLocalStorage<RequestActor>();
