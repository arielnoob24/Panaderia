// ---- Una tanda descuenta exactamente su receta (verificación del 7-dic-2026) ----
// Solo contra Supabase LOCAL, con datos de prueba (nunca producción). Antes:
//   npm run levantar-funciones   (la base y la función)
//   npm run probar               (deja la base como producción + 20261201)
//   npm run funciones            (en otra consola: sirve la API)
//   npm run probar-produccion    (si falta la migración de inventario, la aplica)
//
// Compra insumos propios (la harina dos veces: $0,90 y $0,95 el kilo), les
// pone receta a tres panes y registra tandas por la API, como el panel. En
// cada tanda comprueba, leyendo el kárdex y el inventario antes y después:
//   - bajan exactamente los insumos de la receta, receta × unidades (también
//     fracciones, como 0,05 huevos por pan) y ningún otro insumo se mueve;
//   - las salidas van por capas en su orden (FIFO: la compra más vieja
//     primero) y una tanda grande pasa de la capa vieja a la nueva;
//   - el costo del lote es la suma de lo que salió de cada capa;
//   - la existencia del pan sube esas unidades.
// Y el caso negativo: si un insumo no alcanza, 400 con lo que falta y no se
// descuenta nada.
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { AQUI, CT_DB, FN, crearCuenta, http, marca, prueba, psql, resultados } from './fase3/comun.mjs';

if (psql("SELECT to_regclass('public.ordenes_pago') IS NOT NULL") !== 't') {
  execFileSync('docker', ['exec', '-i', CT_DB, 'psql', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-q', '-1'],
    { input: readFileSync(AQUI + '../migrations/20261207120000_inventario_compras_pagos_kardex.sql'), encoding: 'utf8' });
  console.log('(apliqué la migración 20261207120000 de inventario)');
}

const CLAVE = 'Produccion-prueba-1';
const admin = await crearCuenta('prod', CLAVE, { rol: 'Administrador' });
psql(`UPDATE usuarios SET emp_codigo = (SELECT emp_codigo FROM empleados WHERE emp_activo ORDER BY emp_codigo LIMIT 1) WHERE usu_codigo = '${admin.codigo}';`);
const login = await http('POST', FN + '/auth/login', {}, { correo: admin.correo, clave: CLAVE });
if (login.estado !== 200) throw new Error(`login: ${login.estado} ${login.texto}`);
const pedir = (metodo, ruta, cuerpo) => http(metodo, FN + ruta, { Authorization: `Bearer ${login.json.token}` }, cuerpo);
const leer = async (ruta) => { const r = await pedir('GET', ruta); if (r.estado !== 200) throw new Error(`${ruta}: ${r.estado} ${r.texto}`); return r.json; };
const n = (x) => Number(x);
const r3 = (x) => Math.round(x * 1000) / 1000;
const masDias = (d) => new Date(Date.now() - 5 * 3600e3 + d * 86400e3).toISOString().slice(0, 10);

// ---- Insumos, proveedor y compras ------------------------------------------------
console.log('== Compras');
const cat = await leer('/admin/materiales');
const unidad = (abrev) => cat.unidades.find((u) => u.abreviatura === abrev).codigo;
const tipo = (nombre) => cat.tipos.find((t) => t.nombre === nombre)?.codigo ?? cat.tipos[0].codigo;
const iva0 = cat.tarifas.find((t) => n(t.porcentaje) === 0).codigo;
async function material(nombre, compra, produccion, metodo, tipoNombre, perecible = false) {
  const r = await pedir('POST', '/admin/materiales', {
    nombre: `${nombre} ${marca}`, tipo: tipo(tipoNombre), metodo, iva: iva0, unidadCompra: unidad(compra),
    unidadProduccion: unidad(produccion), perecible, ...(perecible ? { diasVida: '30' } : {}), minimo: '0',
  });
  if (r.estado !== 201) throw new Error(`material ${nombre}: ${r.estado} ${r.texto}`);
  return r.json;
}
const harina = await material('Harina RP', 'qq', 'g', 'FIFO', 'Harinas');
const levadura = await material('Levadura RP', 'kg', 'g', 'FEFO', 'Levaduras y condimentos', true);
const huevos = await material('Huevos RP', 'cubeta', 'u', 'FIFO', 'Lácteos y huevos');
const mantequilla = await material('Mantequilla RP', 'kg', 'g', 'FIFO', 'Lácteos y huevos');
const sal = await material('Sal RP', 'kg', 'g', 'FIFO', 'Levaduras y condimentos');
const testigo = await material('Testigo RP', 'kg', 'g', 'FIFO', 'Harinas');   // ninguna receta lo usa

const canton = psql('SELECT can_codigo FROM cantones ORDER BY can_codigo LIMIT 1');
const prov = await pedir('POST', '/admin/proveedores', {
  tipo: '04', identificacion: `179${String(Date.now()).slice(-7)}001`, razonSocial: `Molinos RP ${marca}`,
  correo: `molinos-rp-${marca}@ejemplo.com`, celular: '0991234567', direccion: 'Av. Principal', canton, diasCredito: 30,
});
if (prov.estado !== 201) throw new Error(`proveedor: ${prov.estado} ${prov.texto}`);
async function comprar(lineas) {
  const o = await pedir('POST', '/admin/ordenes', { proveedor: prov.json.codigo, entrega: masDias(1), lineas });
  const a = await pedir('PUT', `/admin/ordenes/${o.json?.codigo}`, { estado: 'Aprobada' });
  const r = await pedir('POST', `/admin/recepciones/${a.json?.pendiente}`, { lineas: lineas.map(({ material, cantidad }) => ({ material, cantidad })) });
  if (o.estado !== 201 || a.estado !== 200 || r.estado !== 200) throw new Error(`compra: ${o.estado}/${a.estado}/${r.estado} ${o.texto} ${a.texto} ${r.texto}`);
  return o.json.codigo;
}
// $0,90/kg y $0,95/kg por quintal (45,3592 kg): 40,8233 y 43,0912.
await comprar([
  { material: harina.codigo, cantidad: '1', precio: '40.8233' }, { material: levadura.codigo, cantidad: '2', precio: '5' },
  { material: huevos.codigo, cantidad: '1', precio: '4.50' }, { material: mantequilla.codigo, cantidad: '1', precio: '8.50' },
  { material: sal.codigo, cantidad: '2', precio: '0.60' }, { material: testigo.codigo, cantidad: '1', precio: '1' },
]);
await comprar([{ material: harina.codigo, cantidad: '1', precio: '43.0912' }]);
const capasHarina = (await leer(`/admin/kardex?material=${harina.codigo}`)).capas.sort((a, b) => a.orden - b.orden);
prueba('R1', 'La harina tiene dos capas: primero la de $0,0009/g y después la de $0,00095/g',
  capasHarina.length === 2 && Math.abs(n(capasHarina[0].costoUnitario) - 0.0009) < 1e-7 && Math.abs(n(capasHarina[1].costoUnitario) - 0.00095) < 1e-7,
  capasHarina.map((c) => `${c.lote}:${c.saldo}@${c.costoUnitario}#${c.orden}`).join(' '));

// ---- Recetas ---------------------------------------------------------------------------
const recetas = (await leer('/admin/recetas')).productos;
const pan = (nombre) => recetas.find((p) => p.nombre === nombre && p.categoria === 'Panes')
  ?? (() => { throw new Error(`no está el pan ${nombre}`); })();
const PANES = [
  { ...pan('Pan redondo'), receta: { [harina.codigo]: 60, [levadura.codigo]: 2, [huevos.codigo]: 0.05, [mantequilla.codigo]: 4, [sal.codigo]: 1.2 } },
  { ...pan('Palanqueta'), receta: { [harina.codigo]: 90, [levadura.codigo]: 2.5, [sal.codigo]: 1.8 } },
  { ...pan('Empanada de queso'), receta: { [harina.codigo]: 50, [huevos.codigo]: 0.1, [mantequilla.codigo]: 12 } },
];
for (const p of PANES) {
  const g = await pedir('PUT', `/admin/recetas/${p.producto}/${p.tamano}`, {
    lineas: Object.entries(p.receta).map(([material, cantidad]) => ({ material, cantidad: String(cantidad) })),
  });
  if (g.estado !== 200) throw new Error(`receta de ${p.nombre}: ${g.estado} ${g.texto}`);
}

// ---- Tandas ------------------------------------------------------------------------------
const foto = async () => {
  const [kardex, inv] = await Promise.all([leer('/admin/kardex'), leer('/admin/inventario')]);
  return { kardex, inv, ordenes: n(psql('SELECT count(*) FROM ordenes_produccion')) };
};
const existenciaPan = (f, p) => {
  const filas = f.inv.productos.filter((x) => x.nombre === p.nombre);
  if (filas.length > 1) throw new Error(`${p.nombre} sale ${filas.length} veces en el inventario`);
  return n(filas[0]?.existencia ?? 0);
};

async function tanda(id, p, unidades, { cruzaCapas = false } = {}) {
  const antes = await foto();
  const r = await pedir('POST', '/admin/produccion', { producto: p.producto, tamano: p.tamano, cantidad: unidades });
  const despues = await foto();
  const ORP = r.json?.codigo;
  const malos = [];
  if (r.estado !== 201) malos.push(`estado ${r.estado} ${r.texto}`);

  // Bajan exactamente los insumos de la receta, y ningún otro.
  const exAntes = Object.fromEntries(antes.inv.materiales.map((m) => [m.codigo, n(m.existencia)]));
  for (const m of despues.inv.materiales) {
    const baja = r3(exAntes[m.codigo] - n(m.existencia));
    const espera = r3((p.receta[m.codigo] ?? 0) * unidades);
    if (Math.abs(baja - espera) > 1e-6) malos.push(`${m.nombre} bajó ${baja}, se esperaba ${espera}`);
  }
  // Salidas por capas en su orden y costo = suma de las capas.
  const salidas = despues.kardex.movimientos.filter((m) => m.documento === ORP);
  let costo = 0, cruzo = false;
  for (const [mat, porPan] of Object.entries(p.receta)) {
    const capas = antes.kardex.capas.filter((c) => c.material === mat).sort((a, b) => a.orden - b.orden);
    let falta = porPan * unidades; const plan = [];
    for (const c of capas) {
      if (falta <= 1e-9) break;
      const toma = Math.min(falta, n(c.saldo));
      plan.push([c.lote, r3(toma)]); costo += toma * n(c.costoUnitario); falta -= toma;
    }
    const real = salidas.filter((m) => m.material === mat).map((m) => [m.lote, r3(-n(m.cantidad))]);
    const igual = plan.length === real.length && plan.every(([l, q]) => real.some(([l2, q2]) => l === l2 && Math.abs(q - q2) < 1e-6));
    if (!igual) malos.push(`${mat}: capas esperadas ${JSON.stringify(plan)}, salieron ${JSON.stringify(real)}`);
    if (plan.length > 1) cruzo = true;
  }
  if (salidas.some((m) => !p.receta[m.material])) malos.push('hay salidas de insumos que no están en la receta');
  if (salidas.some((m) => m.tipo !== 'Producción')) malos.push('alguna salida no es de tipo Producción');
  const exacto = n(psql(`SELECT coalesce(sum(cpr_cantidad * cpr_costounitario), 0) FROM consumos_produccion WHERE orp_codigo = '${ORP}'`));
  if (Math.abs(exacto - costo) > 1e-4) malos.push(`consumos de la base ${exacto.toFixed(6)} ≠ capas ${costo.toFixed(6)}`);
  if (Math.abs(n(r.json?.costoTotal) - Math.round(costo * 100) / 100) > 0.005) malos.push(`costoTotal ${r.json?.costoTotal} ≠ ${costo.toFixed(4)}`);
  if (cruzaCapas && !cruzo) malos.push('se esperaba que la harina saliera de las dos capas');
  // La existencia del pan sube esas unidades.
  const sube = existenciaPan(despues, p) - existenciaPan(antes, p);
  if (sube !== unidades) malos.push(`la existencia de ${p.nombre} subió ${sube}`);
  if (despues.ordenes - antes.ordenes !== 1) malos.push(`órdenes de producción nuevas: ${despues.ordenes - antes.ordenes}`);

  prueba(id, `${p.nombre} × ${unidades}: descuenta su receta, por capas en orden, costo $${costo.toFixed(4)}${cruzaCapas ? ' (la harina pasa a la capa nueva)' : ''}`,
    malos.length === 0, malos.length ? malos.join(' | ') : `${ORP} costo=${r.json?.costoTotal}`);
  return despues;
}

console.log('\n== Tandas');
const [redondo, palanqueta, empanada] = PANES;
await tanda('T1', redondo, 10);          // huevos 0,5: una fracción
await tanda('T2', palanqueta, 10);
await tanda('T3', empanada, 10);         // huevos 1
await tanda('T4', redondo, 7);           // huevos 0,35
// Quedan 45 359,2 − 600 − 900 − 500 − 420 = 42 939,2 g en la capa vieja: 500 palanquetas (45 000 g) cruzan a la nueva.
const fin = await tanda('T5', palanqueta, 500, { cruzaCapas: true });
const capasFin = fin.kardex.capas.filter((c) => c.material === harina.codigo);
prueba('T6', 'La capa vieja de la harina se acabó y la nueva sigue con su costo de $0,00095/g',
  capasFin.length === 1 && Math.abs(n(capasFin[0].costoUnitario) - 0.00095) < 1e-7 && Math.abs(n(capasFin[0].saldo) - (2 * 45359.2 - 47420)) < 1e-6,
  capasFin.map((c) => `${c.lote}:${c.saldo}@${c.costoUnitario}`).join(' '));
const testigoFin = fin.inv.materiales.find((m) => m.codigo === testigo.codigo);
prueba('T7', 'El insumo que ninguna receta usa sigue con lo que se compró (1000 g)', n(testigoFin.existencia) === 1000, testigoFin.existencia);

// ---- Caso negativo ---------------------------------------------------------------------
console.log('\n== No alcanza');
const antes = await foto();
const mucho = await pedir('POST', '/admin/produccion', { producto: empanada.producto, tamano: empanada.tamano, cantidad: 5000 });
const despues = await foto();
const error = mucho.json?.error ?? '';
prueba('N1', 'Si un insumo no alcanza: 400 y dice cuál falta', mucho.estado === 400 && error.includes(harina.nombre), `${mucho.estado}: ${error}`);
const cambios = despues.inv.materiales.filter((m) => n(m.existencia) !== n(antes.inv.materiales.find((x) => x.codigo === m.codigo)?.existencia));
prueba('N2', 'Y no se descuenta nada: ni existencias, ni kárdex, ni orden de producción, ni el pan',
  cambios.length === 0 && despues.kardex.movimientos.length === antes.kardex.movimientos.length
    && despues.ordenes === antes.ordenes && existenciaPan(despues, empanada) === existenciaPan(antes, empanada),
  `insumos cambiados=${cambios.map((m) => m.nombre).join(',') || 0} movimientos ${antes.kardex.movimientos.length}→${despues.kardex.movimientos.length}`);

const fallas = resultados.filter((r) => !r.ok).length;
console.log(`\n== ${resultados.length - fallas} de ${resultados.length} pruebas bien`);
process.exit(fallas ? 1 : 0);
