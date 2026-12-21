function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable: ${name}`);
  return value;
}

export const config = {
  port: Number(process.env["PORT"] ?? 3000),
  isProduction: process.env["NODE_ENV"] === "production",
  appOrigin: process.env["APP_ORIGIN"] ?? "http://localhost:5173",
  databaseUrl: () => required("DATABASE_URL"),
  /** Set in the container image: the built web app, served from the same origin. */
  webDist: process.env["WEB_DIST"] || undefined,
};
