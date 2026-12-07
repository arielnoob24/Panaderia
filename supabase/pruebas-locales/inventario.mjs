// ---- Inventario por insumos, compras, pagos y kárdex (SRS del 7-dic-2026) ----
// Solo contra Supabase LOCAL. Antes:
//   npm run levantar-funciones   (la base y la función)
//   npm run probar               (deja la base como producción + 20261201)
//   npm run funciones            (en otra consola: sirve la API)
//   npm run probar-inventario
//
// 1. Aplica la migración 20261207120000, prueba que su reversa deja el
//    esquema public idéntico (pg_dump) y la vuelve a aplicar.
// 2. El Paso 4 del SRS por la API, con sus montos: proveedor "Molinos
//    Industriales S.A." a 30 días, OC-001 de $125,00 (materiales con IVA 0 %),
//    la recepción crea la orden de pago de $125,00 Pendiente y 3 entradas de
//    kárdex; un lote de "Pan Base" (4 kg de harina, 500 g de levadura, 500 ml
//    de agua) cuesta $6,15 por FIFO y la harina queda en 96 kg.
// 3. Lo demás: abonos (Parcial, Pagado, no se paga de más), FIFO contra LIFO,
//    validaciones (precio 0 o negativo, LIFO en un perecible, receta fuera de
//    Panes, falta de material) y los filtros del kárdex.
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { AQUI, CT_DB, FN, crearCuenta, http, marca, prueba, psql, resultados } from './fase3/comun.mjs';

const MIG = AQUI + '../migrations/20261207120000_inventario_compras_pagos_kardex.sql';
const REV = AQUI + '../reversas/20261207120000_inventario_compras_pagos_kardex.sql';
const correr = (archivo, unaTransaccion) => execFileSync('docker',
  ['exec', '-i', CT_DB, 'psql', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-q', ...(unaTransaccion ? ['-1'] : [])],
  { input: readFileSync(archivo), encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
const esquema = () => execFileSync('docker', ['exec', CT_DB, 'pg_dump', '-U', 'postgres', '-d', 'postgres', '--schema-only', '--schema=public'],
  { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).split('\n').filter((l) => !/^\\(un)?restrict /.test(l)).join('\n');

// ---- 1. Migración y reversa --------------------------------------------------
console.log('== Migración y reversa');
if (psql("SELECT to_regclass('public.ordenes_pago') IS NOT NULL") === 't') {
  console.log('La migración ya está aplicada: corre antes "npm run probar" para empezar de la base de producción.');
  process.exit(1);
}
const antes = esquema();
correr(MIG, true);
const con = esquema();
correr(REV, false);
const despues = esquema();
if (antes !== despues) { const { writeFileSync } = await import('node:fs'); writeFileSync(process.env.TEMP + '/inv-antes.sql', antes); writeFileSync(process.env.TEMP + '/inv-despues.sql', despues); }
prueba('M1', 'La reversa deja el esquema public idéntico al de antes (pg_dump --schema-only)', antes === despues && con !== antes,
  `iguales=${antes === despues}`);
correr(MIG, true);
prueba('M2', 'La migración se vuelve a aplicar después de la reversa', psql("SELECT to_regclass('public.ordenes_pago') IS NOT NULL") === 't');

// ---- Cuenta de Administrador ligada a un empleado ------------------------------
const CLAVE = 'Inventario-prueba-1';
const admin = await crearCuenta('inv', CLAVE, { rol: 'Administrador' });
psql(`UPDATE usuarios SET emp_codigo = (SELECT emp_codigo FROM empleados WHERE emp_activo ORDER BY emp_codigo LIMIT 1) WHERE usu_codigo = '${admin.codigo}';`);
const login = await http('POST', FN + '/auth/login', {}, { correo: admin.correo, clave: CLAVE });
if (login.estado !== 200) throw new Error(`login: ${login.estado} ${login.texto}`);
const TOKEN = login.json.token;
const pedir = (metodo, ruta, cuerpo) => http(metodo, FN + ruta, { Authorization: `Bearer ${TOKEN}` }, cuerpo);
const n = (x) => Number(x);
const hoy = () => new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10);   // Ecuador, UTC-5
const masDias = (d) => new Date(Date.parse(hoy()) + d * 86400e3).toISOString().slice(0, 10);

// ---- 2. El flujo del SRS ----------------------------------------------------------
console.log('\n== Paso 4 del SRS');
const cat = (await pedir('GET', '/admin/materiales')).json;
const unidad = (abrev) => cat.unidades.find((u) => u.abreviatura === abrev).codigo;
const tipo = (nombre) => cat.tipos.find((t) => t.nombre === nombre)?.codigo ?? cat.tipos[0].codigo;
const iva0 = cat.tarifas.find((t) => n(t.porcentaje) === 0).codigo;
async function material(nombre, compra, produccion, { tipo: tipoNombre = 'Harinas', ...extra } = {}) {
  const r = await pedir('POST', '/admin/materiales', {
    nombre: `${nombre} ${marca}`, tipo: tipo(tipoNombre), metodo: 'FIFO', iva: iva0,
    unidadCompra: unidad(compra), unidadProduccion: unidad(produccion), perecible: false, minimo: '0', ...extra,
  });
  if (r.estado !== 201) throw new Error(`material ${nombre}: ${r.estado} ${r.texto}`);
  return r.json;
}
const harina = await material('Harina SRS', 'saco', 'g', { minimo: '97000' });
const levadura = await material('Levadura SRS', 'paq500', 'g', { tipo: 'Levaduras y condimentos', perecible: true, diasVida: '30' });
const agua = await material('Agua SRS', 'bot20', 'ml');
prueba('S1', 'Factores de conversión que salen de las unidades: saco 50000 g, paquete 500 g, botellón 20000 ml',
  n(harina.factor) === 50000 && n(levadura.factor) === 500 && n(agua.factor) === 20000,
  `harina=${harina.factor} levadura=${levadura.factor} agua=${agua.factor}`);

const canton = psql("SELECT can_codigo FROM cantones WHERE can_nombre ILIKE 'Quito' LIMIT 1") || psql('SELECT can_codigo FROM cantones LIMIT 1');
const ruc = `179${String(Date.now()).slice(-7)}001`;
const prov = await pedir('POST', '/admin/proveedores', {
  tipo: '04', identificacion: ruc, razonSocial: 'Molinos Industriales S.A.', correo: `molinos-${marca}@ejemplo.com`,
  celular: '0991234567', direccion: 'Av. Principal y Secundaria', canton, diasCredito: 30,
});
prueba('S2', 'Proveedor "Molinos Industriales S.A." con crédito a 30 días', prov.estado === 201 && prov.json.diasCredito === 30,
  `estado=${prov.estado} dias=${prov.json?.diasCredito} ${prov.estado !== 201 ? prov.texto : ''}`);
const PVD = prov.json.codigo;

const oc = await pedir('POST', '/admin/ordenes', {
  proveedor: PVD, entrega: masDias(2), lineas: [
    { material: harina.codigo, cantidad: '2', precio: '45' },
    { material: levadura.codigo, cantidad: '10', precio: '2.50' },
    { material: agua.codigo, cantidad: '5', precio: '2' },
  ],
});
const OCO = oc.json?.codigo;
prueba('S3', 'OC-001 en Borrador por $125,00 (subtotal 125, IVA 0), con los materiales que el proveedor aún no vendía',
  oc.estado === 201 && oc.json.estadoCompra === 'Borrador' && n(oc.json.total) === 125 && n(oc.json.iva) === 0,
  `estado=${oc.estado} ${oc.json?.estadoCompra} total=${oc.json?.total} ${oc.estado !== 201 ? oc.texto : ''}`);

const apr = await pedir('PUT', `/admin/ordenes/${OCO}`, { estado: 'Aprobada' });
const asientoAlAprobar = psql(`SELECT count(*) FROM asientos WHERE asi_referencia = '${OCO}'`);
prueba('S4', 'Aprobada: queda Emitida, con su recepción pendiente y sin asiento todavía',
  apr.estado === 200 && apr.json.estadoCompra === 'Emitida' && apr.json.pendiente && asientoAlAprobar === '0',
  `estado=${apr.estado} ${apr.json?.estadoCompra} pendiente=${apr.json?.pendiente} asientos=${asientoAlAprobar}`);
const RCP = apr.json.pendiente;

const rec = await pedir('POST', `/admin/recepciones/${RCP}`, { lineas: [
  { material: harina.codigo, cantidad: '2' }, { material: levadura.codigo, cantidad: '10' }, { material: agua.codigo, cantidad: '5' },
] });
const OPA = rec.json?.ordenPago;
const pagos = (await pedir('GET', '/admin/pagos')).json;
const op = pagos?.ordenes?.find((o) => o.codigo === OPA);
prueba('S5', 'Al recibir todo se crea OP-001 por $125,00, Pendiente, que vence a los 30 días',
  rec.estado === 200 && op && n(op.total) === 125 && op.estado === 'Pendiente' && op.vence === masDias(30) && n(op.saldo) === 125,
  `recepcion=${rec.estado} op=${OPA} total=${op?.total} estado=${op?.estado} vence=${op?.vence} ${rec.estado !== 200 ? rec.texto : ''}`);
const asiento = psql(`SELECT string_agg(c.cue_numero || ':' || l.das_debe || '/' || l.das_haber, ' ' ORDER BY c.cue_numero)
  FROM asientos a JOIN detalles_asiento l USING (asi_codigo) JOIN cuentas_contables c USING (cue_codigo)
 WHERE a.asi_origen = 'COM' AND a.asi_referencia = '${RCP}'`);
prueba('S6', 'El asiento de la compra se hace al recibir: inventario 125 al DEBE, proveedores 125 al HABER', /1\.1\.03\.01:125\.00\/0\.00/.test(asiento) && /2\.1\.01\.01:0\.00\/125\.00/.test(asiento), asiento);

const ordenDespues = (await pedir('GET', '/admin/ordenes')).json.ordenes.find((o) => o.codigo === OCO);
prueba('S7', 'La orden queda "Recibida totalmente"', ordenDespues?.estadoCompra === 'Recibida totalmente', ordenDespues?.estadoCompra);

const kx = (await pedir('GET', `/admin/kardex?proveedor=${PVD}&tipo=Compra`)).json;
const entradas = kx.movimientos.filter((m) => m.documento === OCO);
const ent = (mat) => entradas.find((m) => m.material === mat);
prueba('S8', 'Tres entradas de kárdex con la OC como documento, cantidad en la unidad de producción, costo unitario y saldo',
  entradas.length === 3 && n(ent(harina.codigo).cantidad) === 100000 && n(ent(harina.codigo).costoUnitario) === 0.0009
    && n(ent(harina.codigo).valor) === 90 && n(ent(levadura.codigo).valor) === 25 && n(ent(agua.codigo).valor) === 10
    && n(ent(agua.codigo).saldoValor) === 10 && ent(harina.codigo).proveedor === 'Molinos Industriales S.A.',
  entradas.map((m) => `${m.unidad}:${m.cantidad}x${m.costoUnitario}=${m.valor}`).join(' '));

// Receta "Pan Base": un lote del SRS, en "Pan integral" (Panes y sin receta).
const recetas = (await pedir('GET', '/admin/recetas')).json;
const pan = recetas.productos.find((p) => p.nombre.startsWith('Pan integral')) ?? recetas.productos.find((p) => p.lineas.length === 0);
const guardar = await pedir('PUT', `/admin/recetas/${pan.producto}/${pan.tamano}`, { lineas: [
  { material: harina.codigo, cantidad: '4000' }, { material: levadura.codigo, cantidad: '500' }, { material: agua.codigo, cantidad: '500' },
] });
prueba('S9', `Receta del lote "Pan Base" en ${pan.nombre}: 4000 g de harina, 500 g de levadura, 500 ml de agua`,
  guardar.estado === 200 && guardar.json.lineas.length === 3, `estado=${guardar.estado} ${guardar.estado !== 200 ? guardar.texto : ''}`);

const tanda = await pedir('POST', '/admin/produccion', { producto: pan.producto, tamano: pan.tamano, cantidad: 1 });
const consumo = psql(`SELECT string_agg(l.mat_codigo || ':' || c.cpr_cantidad || ':' || round(c.cpr_cantidad * c.cpr_costounitario, 2), ' ' ORDER BY l.mat_codigo)
  FROM consumos_produccion c JOIN lotes_material l USING (lma_codigo) WHERE c.orp_codigo = '${tanda.json?.codigo}'`);
prueba('S10', 'Producir 1 lote cuesta $6,15 por FIFO (harina 3,60 + levadura 2,50 + agua 0,05)',
  tanda.estado === 201 && n(tanda.json.costoTotal) === 6.15, `estado=${tanda.estado} costo=${tanda.json?.costoTotal} consumo=${consumo} ${tanda.estado !== 201 ? tanda.texto : ''}`);
const kh = (await pedir('GET', `/admin/kardex?material=${harina.codigo}`)).json;
const salida = kh.movimientos.find((m) => m.tipo === 'Producción');
prueba('S11', 'Kárdex de la harina: salida de 4000 g por $3,60 y saldo de 96000 g (96 kg) por $86,40',
  salida && n(salida.cantidad) === -4000 && n(salida.valor) === -3.6 && n(salida.saldo) === 96000 && n(salida.saldoValor) === 86.4,
  `cantidad=${salida?.cantidad} valor=${salida?.valor} saldo=${salida?.saldo} saldoValor=${salida?.saldoValor}`);
prueba('S12', 'Aviso de stock mínimo: la harina quedó bajo su mínimo (97000 g) y la respuesta lo dice',
  tanda.json?.bajoMinimo?.some((b) => b.nombre === harina.nombre), JSON.stringify(tanda.json?.bajoMinimo));

// ---- 3. Lo demás ----------------------------------------------------------------
console.log('\n== Pagos');
const cuentas = pagos.cuentas;
const caja = cuentas.find((c) => c.numero === '1.1.01.01')?.codigo;
const a1 = await pedir('POST', `/admin/pagos/${OPA}`, { monto: '50', cuenta: caja });
prueba('P1', 'Un abono de $50 deja la orden de pago Parcial con saldo $75', a1.estado === 201 && a1.json.estado === 'Parcial' && n(a1.json.saldo) === 75,
  `estado=${a1.estado} ${a1.json?.estado} saldo=${a1.json?.saldo} ${a1.estado !== 201 ? a1.texto : ''}`);
const demas = await pedir('POST', `/admin/pagos/${OPA}`, { monto: '80', cuenta: caja });
prueba('P2', 'No se paga más de lo que falta', demas.estado === 400, `estado=${demas.estado} ${demas.json?.error}`);
const cero = await pedir('POST', `/admin/pagos/${OPA}`, { monto: '0', cuenta: caja });
prueba('P3', 'Un abono de 0 no entra', cero.estado === 400, `estado=${cero.estado}`);
const a2 = await pedir('POST', `/admin/pagos/${OPA}`, { monto: '75', cuenta: caja, referencia: 'Transferencia 123' });
prueba('P4', 'El resto la deja Pagado con saldo 0', a2.estado === 201 && a2.json.estado === 'Pagado' && n(a2.json.saldo) === 0,
  `estado=${a2.estado} ${a2.json?.estado}`);
const asPag = psql(`SELECT count(*) FROM asientos WHERE asi_origen = 'PAG' AND asi_referencia IN (SELECT abo_codigo FROM abonos WHERE opa_codigo = '${OPA}')`);
prueba('P5', 'Cada abono tiene su asiento (proveedores al DEBE, caja al HABER)', asPag === '2', `asientos=${asPag}`);
let fijo;
try { psql(`UPDATE ordenes_pago SET opa_fechavencimiento = opa_fechavencimiento + 1 WHERE opa_codigo = '${OPA}'`); fijo = false; } catch { fijo = true; }
prueba('P6', 'Una orden de pago no se cambia después de creada', fijo);

console.log('\n== FIFO y LIFO');
// Segunda compra de harina, más cara (2 sacos a $60): FIFO sigue sacando de la vieja.
async function comprar(mat, cantidad, precio) {
  const o = await pedir('POST', '/admin/ordenes', { proveedor: PVD, entrega: masDias(1), lineas: [{ material: mat, cantidad, precio }] });
  const a = await pedir('PUT', `/admin/ordenes/${o.json.codigo}`, { estado: 'Aprobada' });
  await pedir('POST', `/admin/recepciones/${a.json.pendiente}`, { lineas: [{ material: mat, cantidad }] });
  return o.json.codigo;
}
await comprar(harina.codigo, '2', '60');
await comprar(levadura.codigo, '2', '3');
await comprar(agua.codigo, '1', '2');
const fifo = await pedir('POST', '/admin/produccion', { producto: pan.producto, tamano: pan.tamano, cantidad: 1 });
prueba('C1', 'FIFO: con una compra nueva más cara, el lote sigue costando $6,15 (sale lo más viejo)', n(fifo.json?.costoTotal) === 6.15, `costo=${fifo.json?.costoTotal}`);
const datosHarina = (m, metodo) => ({ nombre: m.nombre, tipo: m.tipo, metodo, iva: m.iva, unidadCompra: m.unidadCompra,
  unidadProduccion: m.unidadProduccion, perecible: m.perecible, diasVida: m.diasVida ?? '', minimo: String(m.minimo), activo: true });
const aLifo = await pedir('PUT', `/admin/materiales/${harina.codigo}`, datosHarina(harina, 'LIFO'));
const lifo = await pedir('POST', '/admin/produccion', { producto: pan.producto, tamano: pan.tamano, cantidad: 1 });
// Harina LIFO: 4000 g a 60/50000 = 4,80; levadura y agua FIFO: 2,50 + 0,05.
prueba('C2', 'LIFO en la harina: el lote sale de la compra nueva ($4,80 de harina, $7,35 en total)',
  aLifo.estado === 200 && n(lifo.json?.costoTotal) === 7.35, `metodo=${aLifo.estado} costo=${lifo.json?.costoTotal}`);
const capas = (await pedir('GET', `/admin/kardex?material=${harina.codigo}`)).json.capas;
prueba('C3', 'Capas de costo vigentes de la harina, con el orden en que salen por LIFO (primero la de $0,0012/g)',
  capas.length === 2 && n(capas.find((c) => c.orden === 1)?.costoUnitario) === 0.0012,
  capas.map((c) => `${c.lote}:${c.saldo}@${c.costoUnitario}#${c.orden}`).join(' '));

console.log('\n== Validaciones');
const lev = await pedir('PUT', `/admin/materiales/${levadura.codigo}`, datosHarina(levadura, 'LIFO'));
prueba('V1', 'Un perecible no puede salir por LIFO', lev.estado === 400, `estado=${lev.estado} ${lev.json?.error}`);
const precioCero = await pedir('POST', '/admin/ordenes', { proveedor: PVD, entrega: masDias(1), lineas: [{ material: harina.codigo, cantidad: '1', precio: '0' }] });
const precioNeg = await pedir('POST', '/admin/ordenes', { proveedor: PVD, entrega: masDias(1), lineas: [{ material: harina.codigo, cantidad: '1', precio: '-5' }] });
const cantCero = await pedir('POST', '/admin/ordenes', { proveedor: PVD, entrega: masDias(1), lineas: [{ material: harina.codigo, cantidad: '0', precio: '5' }] });
prueba('V2', 'Precio 0, precio negativo o cantidad 0 en una orden de compra: 400', [precioCero, precioNeg, cantCero].every((r) => r.estado === 400),
  [precioCero, precioNeg, cantCero].map((r) => r.estado).join(','));
const malFactor = await pedir('POST', '/admin/materiales', { nombre: `Huevos SRS ${marca}`, tipo: tipo('Harinas'), metodo: 'FIFO', iva: iva0,
  unidadCompra: unidad('cubeta'), unidadProduccion: unidad('g'), perecible: false, minimo: '0' });
const prodNoBase = await pedir('POST', '/admin/materiales', { nombre: `Azúcar SRS ${marca}`, tipo: tipo('Harinas'), metodo: 'FIFO', iva: iva0,
  unidadCompra: unidad('qq'), unidadProduccion: unidad('kg'), perecible: false, minimo: '0' });
prueba('V3', 'Unidades: si no se convierten solas, pide el factor; la unidad de producción es g, ml o u', malFactor.estado === 400 && prodNoBase.estado === 400,
  `${malFactor.json?.error} | ${prodNoBase.json?.error}`);
const duplicado = await pedir('POST', '/admin/materiales', { nombre: harina.nombre.toUpperCase(), tipo: harina.tipo, metodo: 'FIFO', iva: iva0,
  unidadCompra: harina.unidadCompra, unidadProduccion: harina.unidadProduccion, perecible: false, minimo: '0' });
prueba('V4', 'No hay dos materiales con el mismo nombre (sin importar mayúsculas)', duplicado.estado === 400, duplicado.json?.error);
const dulce = psql(`SELECT pt.pro_codigo || '/' || pt.tam_codigo FROM productos_tamanos pt JOIN productos p USING (pro_codigo)
  JOIN categorias c USING (cat_codigo) WHERE NOT c.cat_conreceta LIMIT 1`);
const fueraR = await pedir('PUT', `/admin/recetas/${dulce}`, { lineas: [{ material: harina.codigo, cantidad: '10' }] });
prueba('V5', 'La receta de un producto fuera de Panes no se edita aquí', fueraR.estado === 400, `${dulce}: ${fueraR.json?.error}`);
const mucho = await pedir('POST', '/admin/produccion', { producto: pan.producto, tamano: pan.tamano, cantidad: 500 });
prueba('V6', 'Producir más de lo que alcanza: 400 y dice qué falta', mucho.estado === 400 && /Harina SRS/.test(mucho.json?.error ?? ''), mucho.json?.error);
const recetaCero = await pedir('PUT', `/admin/recetas/${pan.producto}/${pan.tamano}`, { lineas: [{ material: harina.codigo, cantidad: '0' }] });
prueba('V7', 'Una receta con cantidad 0 no se guarda', recetaCero.estado === 400, recetaCero.json?.error);

console.log('\n== Recepción parcial y kárdex');
const parcial = await pedir('POST', '/admin/ordenes', { proveedor: PVD, entrega: masDias(1), lineas: [{ material: agua.codigo, cantidad: '4' }] });
const aprP = await pedir('PUT', `/admin/ordenes/${parcial.json.codigo}`, { estado: 'Aprobada' });
const r1 = await pedir('POST', `/admin/recepciones/${aprP.json.pendiente}`, { lineas: [{ material: agua.codigo, cantidad: '1' }], esperarResto: true });
const oP = (await pedir('GET', '/admin/ordenes')).json.ordenes.find((o) => o.codigo === parcial.json.codigo);
prueba('R1', 'Llega 1 de 4 y se espera el resto: "Recibida parcialmente", otra recepción pendiente y una orden de pago por lo que llegó ($2)',
  r1.estado === 200 && oP.estadoCompra === 'Recibida parcialmente' && r1.json.pendiente && oP.pagos.length === 1 && n(oP.pagos[0].total) === 2,
  `${oP?.estadoCompra} pendiente=${r1.json?.pendiente} pagos=${JSON.stringify(oP?.pagos?.map((p) => p.total))}`);
const canc = await pedir('POST', `/admin/recepciones/${r1.json.pendiente}/cancelar`, { motivo: 'El proveedor ya no tiene' });
prueba('R2', 'Cancelar lo que falta: la orden sigue "Recibida parcialmente" y no hay otra orden de pago',
  canc.estado === 200 && canc.json.estadoCompra === 'Recibida parcialmente' && canc.json.pagos.length === 1, `${canc.estado} ${canc.json?.estadoCompra}`);

const filtroT = (await pedir('GET', `/admin/kardex?material=${harina.codigo}&tipo=Producción`)).json;
const filtroM = (await pedir('GET', '/admin/kardex?metodo=LIFO')).json;
const filtroF = (await pedir('GET', `/admin/kardex?desde=${masDias(1)}`)).json;
const malaFecha = await pedir('GET', '/admin/kardex?desde=ayer');
prueba('K1', 'Filtros del kárdex: tipo, método, fecha y una fecha mala da 400',
  filtroT.movimientos.length === 3 && filtroT.movimientos.every((m) => m.tipo === 'Producción')
    && filtroM.movimientos.every((m) => m.metodo === 'LIFO') && filtroM.movimientos.length > 0
    && filtroF.movimientos.length === 0 && malaFecha.estado === 400,
  `tipo=${filtroT.movimientos.length} lifo=${filtroM.movimientos.length} mañana=${filtroF.movimientos.length} mala=${malaFecha.estado}`);
const sinPermiso = await crearCuenta('invcli', CLAVE);
const tCli = (await http('POST', FN + '/auth/login', {}, { correo: sinPermiso.correo, clave: CLAVE })).json.token;
const prohibidas = await Promise.all(['/admin/pagos', '/admin/kardex', '/admin/recetas', '/admin/materiales']
  .map((r) => http('GET', FN + r, { Authorization: `Bearer ${tCli}` })));
prueba('K2', 'Un cliente no ve pagos, kárdex, recetas ni materiales', prohibidas.every((r) => r.estado === 403), prohibidas.map((r) => r.estado).join(','));
const anon = psql(`SELECT has_table_privilege('anon', 'ordenes_pago', 'SELECT') OR has_table_privilege('authenticated', 'abonos', 'SELECT')
  OR has_function_privilege('anon', 'fn_admin_pagos(uuid)', 'EXECUTE')`);
prueba('K3', 'anon y authenticated no tocan las tablas ni las funciones nuevas', anon === 'f', anon);

const fallas = resultados.filter((r) => !r.ok).length;
console.log(`\n== ${resultados.length - fallas} de ${resultados.length} pruebas bien`);
process.exit(fallas ? 1 : 0);
