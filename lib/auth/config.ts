import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { loginSchema } from "@/lib/validation/auth";

class TooManyLoginAttempts extends CredentialsSignin {
  code = "rate_limited";
}

export const { handlers, signIn, signOut, auth } = NextAuth({
  providers: [
    Credentials({
      name: "credentials",
      credentials: {
        username: { label: "Usuario / Email", type: "text" },
        password: { label: "Contraseña", type: "password" },
      },
      async authorize(credentials, request) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const { username, password } = parsed.data;

        let limited = false;
        try {
          const [{ verifyUserCredentials }, { prisma }, rateLimit] = await Promise.all([
            import("@/lib/auth/credentials"),
            import("@/lib/db/prisma"),
            import("@/lib/security/rate-limit"),
          ]);
          const { RATE_LIMITS, clientIpFrom, reserveRateLimitedAttempt } = rateLimit;
          const ip = clientIpFrom(request?.headers);

          // Cada intento se reserva como fallo; si las credenciales son
          // correctas se libera, así solo cuentan los intentos fallidos.
          const attempt = await reserveRateLimitedAttempt(prisma, RATE_LIMITS.loginFailure, username, ip);
          if (!attempt.allowed) {
            limited = true;
          } else {
            const user = await verifyUserCredentials(username, password);
            if (user) {
              await attempt.release();
              return user;
            }
            return null;
          }
        } catch (err) {
          console.warn("[auth] Error al verificar credenciales en DB", err);
          return null;
        }
        if (limited) throw new TooManyLoginAttempts();
        return null;
      },
    }),
  ],
  pages: {
    signIn: "/login",
    error: "/login",
  },
  session: {
    strategy: "jwt",
    // Sesión persistente: evita expulsar al usuario durante la jornada y
    // permite que Auth.js renueve el JWT mientras siga usando la aplicación.
    maxAge: 30 * 24 * 60 * 60, // 30 días
    updateAge: 24 * 60 * 60, // renovar como máximo una vez al día
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.email = user.email;
        token.name = user.name;
      }
      return token;
    },
    async session({ session, token }) {
      if (token && session.user) {
        session.user.id = token.id as string;
        session.user.email = token.email as string;
        session.user.name = token.name as string;
      }
      return session;
    },
  },
  trustHost: true,
});
