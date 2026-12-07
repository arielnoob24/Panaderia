// ---- Venta con existencia, factura al pagar y lo demás de 20261208120000 ----
// Solo contra Supabase LOCAL, con datos de prueba. Antes:
//   npm run levantar-funciones, npm run probar, npm run funciones (en otra
//   consola) y npm run probar-inventario. Esta prueba aplica 20261207180000
//   (ligar la cuenta) si hace falta, y después 20261208120000 con su reversa.
//
//   M. La reversa deja el esquema public idéntico (pg_dump) y la migración se
//      vuelve a aplicar.
//   E. Venta con existencia: un pedido que no alcanza se rechaza entero, con
//      lo que falta; dos pedidos a la vez no venden el mismo pan; los
//      negativos de antes quedaron en 0 con su ajuste.
//   F. Factura al pagar: en efectivo no hay factura hasta Pagado (o
//      Entregado); con tarjeta, al momento; el asiento cuadra; cancelar anula
//      con su motivo; las facturas de pedidos sin pagar quedaron anuladas.
//   C. Cantones de Pichincha, cantón al editar empleado y proveedor.
//   R. Recetas de Dulces; una bebida de reventa solo es su botella.
//   G. La canasta, la predeterminada y los favoritos de la cuenta.
//   A. /auth: entrar sin verificar, /auth/reenviar, recuperar en dos pasos y
//      los casos borde de una cuenta de Auth sin fila en USUARIOS.
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { AQUI, API, CT_DB, FN, adm, codigoDe, correos, crearCuenta, http, marca, prueba, psql, resultados } from './fase3/comun.mjs';

const correr = (archivo) => execFileSync('docker',
  ['exec', '-i', CT_DB, 'psql', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-q', '-1'],
  { input: readFileSync(archivo), encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
const esquema = () => execFileSync('docker', ['exec', CT_DB, 'pg_dump', '-U', 'postgres', '-d', 'postgres', '--schema-only', '--schema=public'],
  { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).split('\n').filter((l) => !/^\\(un)?restrict /.test(l)).join('\n')
  // Sin \r: Git saca algunas migraciones con CRLF y la base local guarda el \r
  // dentro de los cuerpos (en producción no está). No cambia lo que hace la
  // función, así que no cuenta como diferencia; los GRANT y lo demás, sí.
  .replaceAll('\r', '')
  // Dos diferencias que no cambian nada: los comentarios dentro de un cuerpo
  // (FN_PEDIDOS_REGISTRAR de producción, que es la que pone la reversa, no los
  // tiene; la del repo sí), y el alias que Postgres añade al recrear VW_KARDEX
  // en las ramas del UNION que no son la primera (sus nombres no cuentan).
  .split('\n').filter((l) => !/^\s*--/.test(l)).join('\n')
  .replace(/::text AS text,/g, '::text,');
const MIG = AQUI + '../migrations/20261208120000_venta_con_existencia_y_factura_al_pagar.sql';
const REV = AQUI + '../reversas/20261208120000_venta_con_existencia_y_factura_al_pagar.sql';
const n = Number;

// ---- M. Migración y reversa ----------------------------------------------------
console.log('== Migración y reversa');
if (psql("SELECT to_regclass('public.ordenes_pago') IS NOT NULL") !== 't') {
  console.log('Falta la migración de inventario: corre antes "npm run probar-inventario".');
  process.exit(1);
}
if (psql("SELECT to_regclass('public.ajustes_productos') IS NOT NULL") === 't') {
  console.log('20261208120000 ya está aplicada: empieza de nuevo con "npm run probar" y "npm run probar-inventario".');
  process.exit(1);
}
correr(AQUI + '../migrations/20261207180000_ligar_la_cuenta_propia.sql');   // como en producción
// Un pedido de antes sin pagar, con su factura (como los que hay en producción).
const negativosAntes = n(psql('SELECT count(*) FROM vw_existencias_productos WHERE pta_existencia < 0'));
const sinPagarConFactura = n(psql(`SELECT count(*) FROM facturas f JOIN pedidos p USING (ped_codigo) JOIN estados_pedido e USING (epe_codigo)
  WHERE f.fac_fechaanulacion IS NULL AND e.epe_nombre = 'Pendiente de pago'`));
const antes = esquema();
correr(MIG);
const con = esquema();
correr(REV);
const despues = esquema();
prueba('M1', 'La reversa deja el esquema public idéntico al de antes (pg_dump --schema-only)', antes === despues && con !== antes, `iguales=${antes === despues}`);
if (antes !== despues) {
  // Lo que la reversa no deja igual, línea por línea (sin contar el orden).
  const la = antes.split('\n'), ld = despues.split('\n');
  for (const l of la) if (!ld.includes(l)) console.log('   - solo antes:', l.slice(0, 200));
  for (const l of ld) if (!la.includes(l)) console.log('   + solo después:', l.slice(0, 200));
}
correr(MIG);
prueba('M2', 'La migración se vuelve a aplicar después de la reversa', psql("SELECT to_regclass('public.ajustes_productos') IS NOT NULL") === 't');

// ---- Cuentas -----------------------------------------------------------------------
const CLAVE = 'Venta-prueba-1';
const entrar = async (correo) => {
  const r = await http('POST', FN + '/auth/login', {}, { correo, clave: CLAVE });
  if (r.estado !== 200) throw new Error(`login ${correo}: ${r.estado} ${r.texto}`);
  return (metodo, ruta, cuerpo) => http(metodo, FN + ruta, { Authorization: `Bearer ${r.json.token}` }, cuerpo);
};
const admin = await crearCuenta('vfadm', CLAVE, { rol: 'Administrador' });
// Un empleado libre; si todos tienen cuenta (corridas anteriores), cualquiera activo.
psql(`UPDATE usuarios SET emp_codigo = COALESCE(
  (SELECT emp_codigo FROM empleados WHERE emp_activo AND emp_codigo NOT IN
     (SELECT emp_codigo FROM usuarios WHERE emp_codigo IS NOT NULL) ORDER BY emp_codigo LIMIT 1),
  (SELECT emp_codigo FROM empleados WHERE emp_activo ORDER BY emp_codigo LIMIT 1)) WHERE usu_codigo = '${admin.codigo}';`);
const panel = await entrar(admin.correo);
const cliente = await crearCuenta('vfcli', CLAVE);
const tienda = await entrar(cliente.correo);

// ---- E. Venta con existencia -------------------------------------------------------
console.log('\n== Venta con existencia');
prueba('E1', `Los negativos de antes quedaron en 0, cada uno con su ajuste y motivo (${negativosAntes} productos)`,
  psql('SELECT count(*) FROM vw_existencias_productos WHERE pta_existencia < 0') === '0'
    && n(psql("SELECT count(*) FROM ajustes_productos WHERE apr_motivo LIKE 'Ventas anteriores%'")) >= negativosAntes);
const PAN = 'Pan redondo';
const existencia = () => n(psql(`SELECT pta_existencia FROM vw_existencias_productos WHERE pro_nombre = '${PAN}'`));
const dejarEn = (cuanto) => {
  const hay = existencia();
  if (hay !== cuanto) psql(`INSERT INTO ajustes_productos (pro_codigo, tam_codigo, apr_cantidad, apr_motivo)
    SELECT pro_codigo, tam_codigo, ${cuanto - hay}, 'Prueba local' FROM vw_existencias_productos WHERE pro_nombre = '${PAN}'`);
};
const pedido = (cantidad, extra = {}) => tienda('POST', '/pedidos', {
  modo: 'retiro', metodo: 'efectivo', lineas: [{ nombre: PAN, cantidad }], factura: { aOtro: false }, clave: randomUUID(), ...extra,
});
dejarEn(3);
const catalogo = await http('GET', FN + '/productos');
const enTienda = catalogo.json?.productos?.find((p) => p.nombre === PAN);
prueba('E2', 'La tienda recibe cuánto queda de cada producto', enTienda?.existencia === 3, `existencia=${enTienda?.existencia}`);
const pedidosAntes = psql('SELECT count(*) FROM pedidos');
const mucho = await pedido(5);
prueba('E3', 'Pedir 5 cuando quedan 3: 400, dice cuántos quedan y no se guarda nada (ni pedido, ni pago)',
  mucho.estado === 400 && /No alcanza.*Pan redondo \(quedan 3\)/.test(mucho.json?.error ?? '') && psql('SELECT count(*) FROM pedidos') === pedidosAntes && existencia() === 3,
  `${mucho.estado} ${mucho.json?.error}`);
const [a, b] = await Promise.all([pedido(2), pedido(2)]);
const estados = [a.estado, b.estado].sort().join(',');
prueba('E4', 'Dos pedidos de 2 a la vez cuando quedan 3: entra uno solo y queda 1', estados === '201,400' && existencia() === 1,
  `${estados} quedan=${existencia()} ${[a, b].find((r) => r.estado === 400)?.json?.error ?? ''}`);
dejarEn(0);
const nada = await pedido(1);
prueba('E5', 'Sin existencia: "ya no queda"', nada.estado === 400 && /ya no queda/.test(nada.json?.error ?? ''), nada.json?.error);
const ajusteMal = await panel('POST', `/admin/productos/${psql(`SELECT pro_codigo || '/' || tam_codigo FROM productos_tamanos JOIN productos USING (pro_codigo) WHERE pro_nombre = '${PAN}'`)}/ajuste`,
  { cantidad: -1, motivo: 'Se cayó' });
const ajusteBien = await panel('POST', `/admin/productos/${psql(`SELECT pro_codigo || '/' || tam_codigo FROM productos_tamanos JOIN productos USING (pro_codigo) WHERE pro_nombre = '${PAN}'`)}/ajuste`,
  { cantidad: 20, motivo: 'Conteo de la mañana' });
prueba('E6', 'Un ajuste de producto no deja la existencia bajo 0, y sube con su motivo', ajusteMal.estado === 400 && ajusteBien.estado === 201 && existencia() === 20,
  `${ajusteMal.estado} ${ajusteMal.json?.error} | ${ajusteBien.estado} quedan=${existencia()}`);

// ---- F. Factura al pagar -------------------------------------------------------------
console.log('\n== Factura al pagar');
prueba('F1', `Las facturas de pedidos sin pagar quedaron anuladas con su motivo (${sinPagarConFactura} había)`,
  psql(`SELECT count(*) FROM facturas f JOIN pedidos p USING (ped_codigo) JOIN estados_pedido e USING (epe_codigo)
    WHERE f.fac_fechaanulacion IS NULL AND e.epe_nombre IN ('Pendiente de pago', 'Cancelado')`) === '0'
    && n(psql("SELECT count(*) FROM facturas WHERE fac_motivoanulacion LIKE 'Emitida antes del pago%'")) === sinPagarConFactura);
const facturasDe = (numero) => psql(`SELECT count(*) FILTER (WHERE fac_fechaanulacion IS NULL) || '/' || count(*) FROM facturas JOIN pedidos USING (ped_codigo) WHERE ped_numero = '${numero}'`);
const cuadra = (numero) => psql(`SELECT bool_and(d = h) FROM (SELECT a.asi_codigo, sum(l.das_debe) d, sum(l.das_haber) h FROM asientos a
  JOIN detalles_asiento l USING (asi_codigo) JOIN facturas f ON f.fac_codigo = a.asi_referencia JOIN pedidos p USING (ped_codigo)
  WHERE p.ped_numero = '${numero}' GROUP BY a.asi_codigo) x`);
const efectivo = await pedido(2, { factura: { aOtro: true, nombre: 'Ana Prueba', ident: '1710034065', correo: 'ana@prueba.ec' } });
const E = efectivo.json?.numero;
prueba('F2', 'En efectivo, el pedido queda "Pendiente de pago" y sin factura', efectivo.estado === 201 && efectivo.json.estado === 'Pendiente de pago'
  && efectivo.json.factura === null && facturasDe(E) === '0/0', `${efectivo.estado} ${efectivo.json?.estado} factura=${efectivo.json?.factura}`);
const pagado = await panel('PUT', `/admin/pedidos/${E}`, { estado: 'Pagado' });
const cliFactura = psql(`SELECT c.cli_razonsocial FROM facturas f JOIN clientes c USING (cli_codigo) JOIN pedidos p USING (ped_codigo) WHERE p.ped_numero = '${E}'`);
prueba('F3', 'Al marcarlo Pagado se emite la factura, a nombre de quien se eligió, con el pago aprobado y el asiento cuadrado',
  pagado.estado === 200 && facturasDe(E) === '1/1' && cliFactura === 'Ana Prueba' && pagado.json.factura
    && psql(`SELECT bool_and(pag_aprobado) FROM pagos JOIN pedidos USING (ped_codigo) WHERE ped_numero = '${E}'`) === 't' && cuadra(E) === 't',
  `${pagado.estado} facturas=${facturasDe(E)} cliente=${cliFactura} cuadra=${cuadra(E)}`);
await panel('PUT', `/admin/pedidos/${E}`, { estado: 'En preparación' });
prueba('F4', 'Cambiar después a otro estado no emite otra', facturasDe(E) === '1/1');
const cancelado = await panel('PUT', `/admin/pedidos/${E}`, { estado: 'Cancelado' });
prueba('F5', 'Cancelarlo anula su factura con el motivo "Pedido cancelado", y el asiento contrario la deja en 0',
  cancelado.estado === 200 && facturasDe(E) === '0/1'
    && psql(`SELECT fac_motivoanulacion FROM facturas JOIN pedidos USING (ped_codigo) WHERE ped_numero = '${E}'`) === 'Pedido cancelado' && cuadra(E) === 't',
  facturasDe(E));
const entregado = await pedido(1);
await panel('PUT', `/admin/pedidos/${entregado.json.numero}`, { estado: 'Listo para retirar' });
const sinFacturaListo = facturasDe(entregado.json.numero);
await panel('PUT', `/admin/pedidos/${entregado.json.numero}`, { estado: 'Entregado' });
prueba('F6', 'En efectivo sin pasar por Pagado: listo para retirar todavía sin factura; al entregarlo (se cobró) sale la factura',
  sinFacturaListo === '0/0' && facturasDe(entregado.json.numero) === '1/1', `${sinFacturaListo} -> ${facturasDe(entregado.json.numero)}`);
const tarjeta = await pedido(1, { metodo: 'tarjeta', ultimos: '4242' });
prueba('F7', 'Con tarjeta ya está pagado: la factura sale al registrar el pedido', tarjeta.estado === 201 && tarjeta.json.estado === 'Pagado'
  && /^001-001-\d{9}$/.test(tarjeta.json.factura ?? '') && facturasDe(tarjeta.json.numero) === '1/1', `${tarjeta.estado} ${tarjeta.json?.factura}`);
const fac = psql(`SELECT fac_codigo FROM facturas JOIN pedidos USING (ped_codigo) WHERE ped_numero = '${tarjeta.json.numero}'`);
const sinMotivo = await panel('POST', `/admin/facturas/${fac}/anular`, { motivo: '   ' });
const conMotivo = await panel('POST', `/admin/facturas/${fac}/anular`, { motivo: 'Datos del cliente mal escritos' });
prueba('F8', 'Anular una factura desde el panel Angular pide el motivo escrito y lo guarda', sinMotivo.estado === 400 && conMotivo.estado === 200 && conMotivo.json.motivo === 'Datos del cliente mal escritos',
  `${sinMotivo.estado} ${sinMotivo.json?.error} | ${conMotivo.estado}`);
// El panel React no cambia su interfaz y anula sin mandar "motivo": la API pone uno fijo.
const otraTarjeta = await pedido(1, { metodo: 'tarjeta', ultimos: '4242' });
const facReact = psql(`SELECT fac_codigo FROM facturas JOIN pedidos USING (ped_codigo) WHERE ped_numero = '${otraTarjeta.json.numero}'`);
const desdeReact = await panel('POST', `/admin/facturas/${facReact}/anular`, {});
prueba('F10', 'El panel React (sin campo de motivo) sigue anulando, con un motivo fijo', desdeReact.estado === 200 && /panel anterior/.test(desdeReact.json?.motivo ?? ''),
  `${desdeReact.estado} ${desdeReact.json?.motivo ?? desdeReact.json?.error}`);
const correoMal = await pedido(1, { factura: { aOtro: true, nombre: 'Ana Prueba', ident: '1710034065', correo: 'ana@prueba' } });
prueba('F9', 'Un correo de factura mal escrito se rechaza (antes se perdía en silencio)', correoMal.estado === 400 && /correo/.test(correoMal.json?.error ?? ''), correoMal.json?.error);

// ---- C. Cantones -------------------------------------------------------------------
console.log('\n== Cantones');
const equipo = (await panel('GET', '/admin/equipo')).json;
const quito = equipo.cantones?.find?.((c) => (c.nombre ?? c.CAN_Nombre) === 'Quito');
const emp = equipo.empleados[0];
const aQuito = await panel('PUT', `/admin/equipo/${emp.codigo}`, { canton: '1701' });
prueba('C1', 'Pichincha tiene sus cantones y un empleado pasa a Quito al editarlo', !!quito && aQuito.estado === 200 && aQuito.json.canton === 'Quito',
  `${aQuito.estado} ${aQuito.json?.canton ?? aQuito.json?.error} cantones=${equipo.cantones?.length}`);
const prov = (await panel('GET', '/admin/proveedores')).json.proveedores[0];
const provQuito = await panel('PUT', `/admin/proveedores/${prov.codigo}`, { canton: '1701', direccion: 'Av. 10 de Agosto y Colón, Quito' });
const provMal = await panel('PUT', `/admin/proveedores/${prov.codigo}`, { canton: '9999' });
prueba('C2', 'Un proveedor cambia de cantón y dirección; un cantón que no existe no entra', provQuito.estado === 200 && provQuito.json.cantonCodigo === '1701' && provMal.estado === 400,
  `${provQuito.estado} ${provQuito.json?.canton ?? provQuito.json?.error} | ${provMal.estado}`);

// ---- R. Recetas ------------------------------------------------------------------------
console.log('\n== Recetas');
const recetas = (await panel('GET', '/admin/recetas')).json;
const dulce = recetas.productos.find((p) => p.categoria === 'Dulces');
const avena = recetas.productos.find((p) => p.nombre.startsWith('Avena polaca'));
const reventa = recetas.productos.find((p) => p.reventa);
const harina = recetas.materiales.find((m) => m.nombre === 'Harina de trigo') ?? recetas.materiales[0];
const botella = psql(`SELECT m.mat_codigo FROM materiales m JOIN tipos_material t USING (tma_codigo) WHERE t.tma_nombre = 'Bebidas para reventa' ORDER BY 1 LIMIT 1`);
const rDulce = await panel('PUT', `/admin/recetas/${dulce.producto}/${dulce.tamano}`, { lineas: [{ material: harina.codigo, cantidad: '40' }] });
const rDos = await panel('PUT', `/admin/recetas/${reventa.producto}/${reventa.tamano}`, { lineas: [{ material: botella, cantidad: '1' }, { material: harina.codigo, cantidad: '1' }] });
const rHarina = await panel('PUT', `/admin/recetas/${reventa.producto}/${reventa.tamano}`, { lineas: [{ material: harina.codigo, cantidad: '1' }] });
const rBotella = await panel('PUT', `/admin/recetas/${reventa.producto}/${reventa.tamano}`, { lineas: [{ material: botella, cantidad: '7' }] });
prueba('R1', 'Se editan las recetas de Dulces y de la Avena polaca (no es reventa)', rDulce.estado === 200 && avena && !avena.reventa, `${rDulce.estado} ${rDulce.json?.error ?? ''}`);
prueba('R2', 'Una bebida de reventa solo es su botella: 1 u de un material de reventa', rDos.estado === 400 && rHarina.estado === 400 && rBotella.estado === 200
  && n(rBotella.json.lineas[0].cantidad) === 1, `${rDos.estado} ${rHarina.estado} ${rBotella.estado} cant=${rBotella.json?.lineas?.[0]?.cantidad}`);
prueba('R3', 'Existe el tipo de insumo "Carnes y embutidos"', psql("SELECT count(*) FROM tipos_material WHERE tma_nombre = 'Carnes y embutidos'") === '1');

// Una bebida de reventa gana existencia al recibir la compra de su botella:
// la recepción registra sola la tanda 1:1, sin pasar por Producción.
const catMat = (await panel('GET', '/admin/materiales')).json;
const uni = (abrev) => catMat.unidades.find((u) => u.abreviatura === abrev).codigo;
const tipoReventa = catMat.tipos.find((t) => t.nombre === 'Bebidas para reventa').codigo;
const iva15 = catMat.tarifas.find((t) => n(t.porcentaje) > 0)?.codigo ?? catMat.tarifas[0].codigo;
const botellaNueva = await panel('POST', '/admin/materiales', {
  nombre: `Botella de prueba ${marca}`, tipo: tipoReventa, metodo: 'FIFO', iva: iva15, unidadCompra: uni('paca12'), unidadProduccion: uni('u'),
  perecible: false, minimo: '0',
});
const bebida = recetas.productos.find((p) => p.reventa && p.producto !== reventa.producto) ?? reventa;
const recetaBebida = await panel('PUT', `/admin/recetas/${bebida.producto}/${bebida.tamano}`, { lineas: [{ material: botellaNueva.json?.codigo, cantidad: '1' }] });
const cantonP = psql('SELECT can_codigo FROM cantones ORDER BY can_codigo LIMIT 1');
const provB = await panel('POST', '/admin/proveedores', {
  tipo: '04', identificacion: `179${String(Date.now()).slice(-7)}001`, razonSocial: `Bebidas VF ${marca}`,
  correo: `bebidas-vf-${marca}@ejemplo.com`, celular: '0991234567', direccion: 'Av. Principal', canton: cantonP, diasCredito: 15,
});
const quedaBebida = () => n(psql(`SELECT pta_existencia FROM vw_existencias_productos WHERE pro_codigo = '${bebida.producto}' AND tam_codigo = '${bebida.tamano}'`));
const ordenesAntes = n(psql('SELECT count(*) FROM ordenes_produccion'));
const bebidaAntes = quedaBebida();
const manana = new Date(Date.now() - 5 * 3600e3 + 86400e3).toISOString().slice(0, 10);
const ocB = await panel('POST', '/admin/ordenes', { proveedor: provB.json?.codigo, entrega: manana,
  lineas: [{ material: botellaNueva.json?.codigo, cantidad: '1', precio: '6.00' }] });
const apB = await panel('PUT', `/admin/ordenes/${ocB.json?.codigo}`, { estado: 'Aprobada' });
const reB = await panel('POST', `/admin/recepciones/${apB.json?.pendiente}`, { lineas: [{ material: botellaNueva.json?.codigo, cantidad: '1' }] });
const costoTanda = psql(`SELECT orp_costototal FROM vw_costo_produccion WHERE pro_codigo = '${bebida.producto}' AND tam_codigo = '${bebida.tamano}' ORDER BY orp_codigo DESC LIMIT 1`);
const enBodega = psql(`SELECT mat_existencia FROM vw_existencias_materiales WHERE mat_codigo = '${botellaNueva.json?.codigo}'`);
prueba('R4', 'Recibir una paca de 12 de la botella de una bebida de reventa la pone a la venta: +12, una tanda de $6.00 y la bodega en 0',
  botellaNueva.estado === 201 && recetaBebida.estado === 200 && reB.estado === 200 && quedaBebida() === bebidaAntes + 12
    && n(psql('SELECT count(*) FROM ordenes_produccion')) === ordenesAntes + 1 && n(costoTanda) === 6 && n(enBodega) === 0,
  `${provB.estado} ${ocB.estado} ${ocB.json?.error ?? ""} ${apB.estado} ${apB.json?.error ?? ""} ${botellaNueva.estado}/${recetaBebida.estado}/${reB.estado} ${bebidaAntes}->${quedaBebida()} costo=${costoTanda} bodega=${enBodega} ${reB.json?.error ?? ''}`);

// ---- G. Lo guardado de la cuenta -----------------------------------------------------
console.log('\n== Canasta y favoritos en la cuenta');
const vacio = await tienda('GET', '/cuenta/guardado');
const guardar = await tienda('PUT', '/cuenta/guardado', {
  canasta: [{ id: 'pan-redondo', nombre: PAN, precio: 0.25, cantidad: 4 }, { id: 'malo', nombre: 'X', cantidad: 500 }],
  favoritos: ['Cacho', 'Cacho', ' ', 'Injerto'],
});
const leido = await tienda('GET', '/cuenta/guardado');
const sinSesion = await http('GET', FN + '/cuenta/guardado');
prueba('G1', 'Sin nada guardado, todo vacío; se guarda revisado (sin líneas malas ni favoritos repetidos) y se lee igual en otra petición',
  vacio.estado === 200 && vacio.json.canasta.length === 0 && guardar.estado === 200 && leido.json.canasta.length === 1
    && leido.json.canasta[0].cantidad === 4 && JSON.stringify(leido.json.favoritos) === '["Cacho","Injerto"]' && leido.json.predeterminada.length === 0,
  JSON.stringify(leido.json));
prueba('G2', 'Sin sesión: 401', sinSesion.estado === 401);

// ---- A. /auth --------------------------------------------------------------------------
console.log('\n== Cuenta: verificar, reenviar y recuperar');
const nuevo = `f3vfnuevo-${marca}@prueba.ec`;
const reg = await http('POST', FN + '/auth/registro', {}, { correo: nuevo, clave: CLAVE, nombres: 'Rosa', apellidos: 'Prueba', celular: '0991234567' });
const primero = await codigoDe(nuevo, 0);
const sinVerificar = await http('POST', FN + '/auth/login', {}, { correo: nuevo, clave: CLAVE });
const otraClave = await http('POST', FN + '/auth/login', {}, { correo: nuevo, clave: 'Otra-clave-99' });
prueba('A1', 'Entrar sin verificar lo dice (403, sinVerificar); con la clave mal sigue el 401 de siempre',
  reg.estado === 202 && sinVerificar.estado === 403 && sinVerificar.json?.sinVerificar === true && otraClave.estado === 401,
  `${reg.estado} ${sinVerificar.estado} ${sinVerificar.json?.error} | ${otraClave.estado}`);
const yaHabia = (await correos(nuevo)).length;
// Auth no manda dos correos al mismo usuario en menos de max_frequency (1 s aquí, con margen; 60 s en producción): 429.
await new Promise((r) => setTimeout(r, 3000));
const reenvio = await http('POST', FN + '/auth/reenviar', {}, { correo: nuevo });
const segundo = await codigoDe(nuevo, yaHabia);
const nadie = await http('POST', FN + '/auth/reenviar', {}, { correo: `nadie-${marca}@prueba.ec` });
const verif = await http('POST', FN + '/auth/verificar', {}, { correo: nuevo, codigo: segundo.codigo });
prueba('A2', '/auth/reenviar manda otro código sin la contraseña (y responde igual si no hay cuenta); con ese código se verifica',
  reenvio.estado === 202 && nadie.estado === 202 && segundo.total > yaHabia && !!segundo.codigo && primero.codigo !== undefined && verif.estado === 201,
  `${reenvio.estado} ${nadie.estado} correos=${segundo.total} verificar=${verif.estado} ${verif.json?.error ?? ''}`);

const habiaR = (await correos(nuevo)).length;
await new Promise((r) => setTimeout(r, 3000));   // otra vez max_frequency
await http('POST', FN + '/auth/recuperar', {}, { correo: nuevo });
const rec = await codigoDe(nuevo, habiaR);
const malo = await http('POST', FN + '/auth/recuperar/comprobar', {}, { correo: nuevo, codigo: rec.codigo === '000000' ? '111111' : '000000' });
const bueno = await http('POST', FN + '/auth/recuperar/comprobar', {}, { correo: nuevo, codigo: rec.codigo });
const comoSesion = await http('GET', FN + '/cuenta', { Authorization: `Bearer ${bueno.json?.permiso}` });
const otroCorreo = await http('POST', FN + '/auth/recuperar/verificar', {}, { correo: cliente.correo, permiso: bueno.json?.permiso, claveNueva: 'Clave-nueva-123' });
const cambio = await http('POST', FN + '/auth/recuperar/verificar', {}, { correo: nuevo, permiso: bueno.json?.permiso, claveNueva: 'Clave-nueva-123' });
const conNueva = await http('POST', FN + '/auth/login', {}, { correo: nuevo, clave: 'Clave-nueva-123' });
prueba('A3', 'Recuperar en dos pasos: un código malo se dice al comprobarlo; el bueno da un permiso que no sirve de sesión ni para otro correo, y con él se pone la clave nueva',
  malo.estado === 400 && bueno.estado === 200 && comoSesion.estado === 401 && otroCorreo.estado === 400 && cambio.estado === 200 && conNueva.estado === 200,
  `${malo.estado} ${bueno.estado} sesion=${comoSesion.estado} otro=${otroCorreo.estado} cambio=${cambio.estado} entrar=${conNueva.estado}`);

// Casos borde: una cuenta de Auth verificada sin fila en USUARIOS.
const huerfana = async (nombre) => {
  const correo = `f3vf${nombre}-${marca}@prueba.ec`;
  const c = await http('POST', API + '/auth/v1/admin/users', adm, { email: correo, password: CLAVE, email_confirm: true,
    user_metadata: { nombre: 'Luis Prueba Borde', telefono: '991234567', nombres: 'Luis', apellidos: 'Prueba Borde' } });
  if (c.estado !== 200) throw new Error(`${correo}: ${c.estado} ${c.texto}`);
  return correo;
};
const h1 = await huerfana('borde1');
const sinFila = psql(`SELECT count(*) FROM usuarios WHERE usu_correo = '${h1}'`);
const entra = await http('POST', FN + '/auth/login', {}, { correo: h1, clave: CLAVE });
prueba('A4', 'Cuenta de Auth sin fila en USUARIOS: al entrar con la clave bien se completa y entra',
  sinFila === '0' && entra.estado === 200 && psql(`SELECT usu_nombres || ' ' || usu_apellidos FROM usuarios WHERE usu_correo = '${h1}'`) === 'Luis Prueba Borde',
  `${entra.estado} ${entra.json?.error ?? ''}`);
const h2 = await huerfana('borde2');
const habia2 = (await correos(h2)).length;
await http('POST', FN + '/auth/recuperar', {}, { correo: h2 });
const rec2 = await codigoDe(h2, habia2);
const perm2 = await http('POST', FN + '/auth/recuperar/comprobar', {}, { correo: h2, codigo: rec2.codigo });
const cambio2 = await http('POST', FN + '/auth/recuperar/verificar', {}, { correo: h2, permiso: perm2.json?.permiso, claveNueva: 'Clave-nueva-456' });
prueba('A5', 'La misma cuenta sin fila puede recuperar la clave: se completa en vez de dar 500 y gastar el código',
  cambio2.estado === 200 && psql(`SELECT count(*) FROM usuarios WHERE usu_correo = '${h2}'`) === '1', `${perm2.estado} ${cambio2.estado} ${cambio2.json?.error ?? ''}`);

// Para las pruebas en Chrome (recorrido y panel), que piden productos: 60 de
// cada uno en la base local, con un ajuste de prueba.
psql(`INSERT INTO ajustes_productos (pro_codigo, tam_codigo, apr_cantidad, apr_motivo)
  SELECT pro_codigo, tam_codigo, 60 - pta_existencia, 'Prueba local: existencia para las pruebas en Chrome'
    FROM vw_existencias_productos WHERE pta_existencia <> 60`);

const fallas = resultados.filter((r) => !r.ok).length;
console.log(`\n== ${resultados.length - fallas} de ${resultados.length} pruebas bien`);
process.exit(fallas ? 1 : 0);
