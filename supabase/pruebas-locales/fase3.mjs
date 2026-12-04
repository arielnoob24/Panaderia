// =====================================================================
// Pruebas de la Fase 3: /auth/* y quienLlama en supabase/functions/api,
// contra Supabase LOCAL en Docker. NUNCA contra produccion: fase3/comun.mjs
// se niega a correr si la API o mailpit no son de 127.0.0.1, o si faltan los
// contenedores de esta carpeta.
//
//   cd supabase/pruebas-locales
//   npm ci
//   npm run levantar-funciones   # con Docker Desktop abierto (edge-runtime y mailpit)
//   npm run probar               # Fase 1: deja la base con el esquema y la migracion
//   npm run funciones            # en OTRA terminal; necesita .env con JWT_SECRET_API de prueba
//   npm run probar-fase3
//
// Crea cuentas de prueba nuevas en cada corrida (solo en la base local) y
// no borra nada. Las secciones y su relacion con las 10 pruebas de 10.4
// estan en MIGRACION_ANGULAR.md.
// =====================================================================
import { CT_FN, conHash, hashesEnAuditorias, pausa, prueba, registro, respuestas, resultados } from './fase3/comun.mjs';

const secciones = [
  ['A. quienLlama: token propio o de Supabase', './fase3/quien-llama.mjs'],
  ['B. POST /auth/login', './fase3/login.mjs'],
  ['C. POST /auth/registro y /auth/verificar', './fase3/registro.mjs'],
  ['D. PUT /auth/clave, POST /auth/recuperar y /auth/recuperar/verificar', './fase3/clave.mjs'],
  ['E. CORS desde Angular (localhost:4200) y Pages', './fase3/cors.mjs'],
];

const yaHabia = registro(CT_FN).length;
for (const [titulo, modulo] of secciones) {
  console.log(`\n== ${titulo}`);
  try {
    await (await import(modulo)).correr();
  } catch (e) {
    prueba(titulo.slice(0, 1), `La sección terminó con un error: ${e.message}`, false);
  }
}

// ---- F. Lo que vale para todas las secciones ----
console.log('\n== F. CPU de bcrypt y hashes');
await pausa(1500);
const log = registro(CT_FN).slice(yaHabia);
const comparar = [...log.matchAll(/auth bcrypt (\d+) ms/g)].map((m) => Number(m[1]));
const hashear = [...log.matchAll(/auth bcrypt-hash (\d+) ms/g)].map((m) => Number(m[1]));
const max = (a) => (a.length ? Math.max(...a) : 0);
// Una peticion corre a lo mas una comparacion y un hash (PUT /auth/clave).
prueba('F1', 'CPU de bcrypt por petición < 2000 ms (peor caso: comparar + hashear)', comparar.length > 0 && hashear.length > 0 && max(comparar) + max(hashear) < 2000,
  `comparar: ${comparar.length} veces, máx ${max(comparar)} ms · hashear: ${hashear.length} veces, máx ${max(hashear)} ms · peor suma ${max(comparar) + max(hashear)} ms`);
const conHashes = respuestas.filter(conHash).length, enAuditorias = hashesEnAuditorias();
prueba('F2', 'Ninguna respuesta de /auth/* ni fila de AUDITORIAS lleva un hash', conHashes === 0 && enAuditorias === '0',
  `respuestas revisadas=${respuestas.length} con hash=${conHashes} · AUDITORIAS con hash=${enAuditorias}`);

const fallas = resultados.filter((r) => !r.ok).length;
console.log(`\n== ${resultados.length - fallas} de ${resultados.length} pruebas bien`);
process.exit(fallas ? 1 : 0);
