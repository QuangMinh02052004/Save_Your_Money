/** Origin của Capacitor Android (androidScheme = "https"), iOS (capacitor://) và dev Android. */
const NATIVE_ORIGINS = ['https://localhost', 'http://localhost', 'capacitor://localhost']
const DEV_ORIGINS = ['http://localhost:5173', 'http://127.0.0.1:5173']

export function buildAllowedOrigins(appOrigin: string, isProd: boolean): string[] {
  const fromEnv = appOrigin
    .split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean)
  return [...new Set([...fromEnv, ...NATIVE_ORIGINS, ...(isProd ? [] : DEV_ORIGINS)])]
}

export function resolveOrigin(origin: string | undefined, allowed: string[]): string | null {
  if (!origin) return null
  return allowed.includes(origin) ? origin : null
}
