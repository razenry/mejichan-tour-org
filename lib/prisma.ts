import { PrismaClient } from "@prisma/client";

const TRANSIENT_PRISMA_CODES = new Set(["P1001", "P1002", "P1017", "P2024"]);

function isTransientConnectionError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const code = (err as { code?: string }).code;
  if (code && TRANSIENT_PRISMA_CODES.has(code)) return true;
  const msg = (err as { message?: string }).message || "";
  return (
    msg.includes("Can't reach database server") ||
    msg.includes("Server has closed the connection") ||
    msg.includes("Connection terminated unexpectedly") ||
    msg.includes("ECONNRESET") ||
    msg.includes("ETIMEDOUT")
  );
}

function createPrismaClient() {
  const base = new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

  // Automatically retry transient Neon serverless cold-start / pooler connection drops
  return base.$extends({
    query: {
      $allModels: {
        async $allOperations({ args, query }) {
          const delays = [450, 900];
          let lastError: unknown;
          for (let attempt = 0; attempt <= delays.length; attempt++) {
            try {
              return await query(args);
            } catch (err) {
              lastError = err;
              if (attempt < delays.length && isTransientConnectionError(err)) {
                await new Promise((r) => setTimeout(r, delays[attempt]));
                continue;
              }
              throw err;
            }
          }
          throw lastError;
        },
      },
    },
  });
}

type ExtendedPrismaClient = ReturnType<typeof createPrismaClient>;

const globalForPrisma = globalThis as unknown as {
  prisma: ExtendedPrismaClient | undefined;
};

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
