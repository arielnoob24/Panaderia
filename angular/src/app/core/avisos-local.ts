import { environment } from '../../environments/environment';

// ---- Los avisos del local, desde Firebase Firestore ---------------------------------
// Como frontend/src/servicios/firestore.js: lo que cambia de un día para otro
// y no es del modelo de PostgreSQL ("Hoy cerramos a las 14:00 por el
// feriado"). Quien atiende los cambia en la consola de Firebase. La página
// solo LEE, por la API REST de Firestore (sin el SDK): es una sola consulta.
// El proyecto y la clave son PÚBLICOS por diseño (como en vite.config.js de
// React): lo que protege los datos son las reglas de Firestore.

export interface AvisoLocal { id: string; texto: string; orden: number; }

const ESPERA = 4000;

// Un valor de Firestore viene con su tipo: { stringValue: "..." }, etc.
type Valor = { stringValue?: string; booleanValue?: boolean; integerValue?: string; doubleValue?: number };
const valor = (v: Valor = {}): string | number | boolean | null => {
  if ('stringValue' in v) return v.stringValue ?? null;
  if ('booleanValue' in v) return v.booleanValue ?? null;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue ?? null;
  return null;
};

/** Los avisos activos, por su "orden". [] si Firestore no contesta: son un extra. */
export async function leerAvisos(): Promise<AvisoLocal[]> {
  const { proyecto, clave } = environment.firebase;
  if (!proyecto || !clave) return [];
  const url = `https://firestore.googleapis.com/v1/projects/${proyecto}/databases/(default)/documents:runQuery?key=${clave}`;
  // Los documentos de "avisos" con activo == true (un filtro de un campo no
  // necesita índice compuesto); el orden se pone aquí.
  const consulta = {
    structuredQuery: {
      from: [{ collectionId: 'avisos' }],
      where: { fieldFilter: { field: { fieldPath: 'activo' }, op: 'EQUAL', value: { booleanValue: true } } },
      limit: 5,
    },
  };
  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(consulta),
      signal: AbortSignal.timeout(ESPERA),
    });
    if (!r.ok) return [];
    const filas: unknown = await r.json();
    type Fila = { document?: { name: string; fields?: Record<string, Valor> } };
    return (Array.isArray(filas) ? (filas as Fila[]) : [])
      .filter((f) => f.document?.fields)
      .map((f) => ({
        id: f.document!.name.split('/').pop() ?? '',
        texto: String(valor(f.document!.fields!['texto']) ?? '').trim(),
        orden: Number(valor(f.document!.fields!['orden'])) || 0,
      }))
      .filter((a) => a.texto)
      .sort((a, b) => a.orden - b.orden);
  } catch {
    return [];
  }
}
