// ---- Leer el JWT propio en el navegador -------------------------------------
// Solo se LEE lo que dice el token (cuándo vence y qué roles trae) para la
// interfaz: mostrar u ocultar, y no mandar un token vencido. La firma no se
// comprueba aquí (Angular no tiene el secreto, ni debe): la comprueba la API
// en cada petición, y es ella la que decide qué se puede hacer.

export interface DatosToken {
  sub: string;       // el uuid de la cuenta en Supabase Auth
  usu?: string;      // el código de USUARIOS (USU0000006)
  roles: string[];   // de USUARIOS_ROLES: ["Cliente"], ["Administrador"]...
  exp: number;       // segundos desde 1970
  iss?: string;
}

/** Lo que dice el token, o null si no tiene forma de JWT. */
export function leerToken(token: string | null): DatosToken | null {
  if (!token) return null;
  const partes = token.split('.');
  if (partes.length !== 3) return null;
  try {
    // base64url -> bytes -> texto UTF-8 -> JSON
    const binario = atob(partes[1].replace(/-/g, '+').replace(/_/g, '/'));
    const bytes = Uint8Array.from(binario, (c) => c.charCodeAt(0));
    const datos = JSON.parse(new TextDecoder().decode(bytes)) as Partial<DatosToken>;
    if (typeof datos.exp !== 'number' || typeof datos.sub !== 'string') return null;
    return { ...datos, roles: Array.isArray(datos.roles) ? datos.roles.filter((r) => typeof r === 'string') : [] } as DatosToken;
  } catch {
    return null;
  }
}

/** true si el token tiene forma de JWT y no ha vencido (con 10 s de margen). */
export function tokenVigente(token: string | null, ahora = Date.now()): boolean {
  const datos = leerToken(token);
  return !!datos && datos.exp * 1000 > ahora + 10_000;
}
