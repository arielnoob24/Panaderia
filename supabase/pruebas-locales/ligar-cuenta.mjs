// ---- Ligar la cuenta propia a su ficha de empleado (20261207180000) ----
// Solo contra Supabase LOCAL, con la API servida (npm run funciones) y la base
// de npm run probar + npm run probar-inventario. Prueba que sin la migración
// la base niega ligarse, que con ella un Administrador se liga a su ficha con
// el mismo rol (cambiarse el rol o quitarse el acceso sigue sin poderse), que
// la reversa lo deja como antes y que se puede aplicar otra vez.
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { API, cuentaNueva, psql, ok } from '../../angular/pruebas/comun.mjs';
const correr = (f) => execFileSync('docker', ['exec', '-i', 'supabase_db_et_pruebas_locales', 'psql', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-q'], { input: readFileSync(f), encoding: 'utf8' });
const MIG = fileURLToPath(new URL('../migrations/20261207180000_ligar_la_cuenta_propia.sql', import.meta.url));
const REV = fileURLToPath(new URL('../reversas/20261207180000_ligar_la_cuenta_propia.sql', import.meta.url));
// Se empieza sin la migración (la reversa deja la función como en producción antes).
correr(REV);
const CLAVE = 'Prueba123';
const admin = await cuentaNueva('ligar', CLAVE);
psql(`UPDATE usuarios SET rol_codigo = (SELECT rol_codigo FROM roles WHERE rol_nombre = 'Administrador'), emp_codigo = NULL WHERE usu_correo = '${admin}';`);
const tok = (await (await fetch(`${API}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ correo: admin, clave: CLAVE }) })).json()).token;
const h = { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}` };
const emp = psql(`SELECT emp_codigo FROM empleados WHERE emp_activo AND emp_codigo NOT IN (SELECT emp_codigo FROM usuarios WHERE emp_codigo IS NOT NULL) ORDER BY emp_codigo LIMIT 1;`) || psql(`SELECT emp_codigo FROM empleados WHERE emp_activo ORDER BY emp_codigo DESC LIMIT 1;`);
const ligar = (rol) => fetch(`${API}/admin/equipo/${emp}/cuenta`, { method: 'PUT', headers: h, body: JSON.stringify({ correo: admin, rol }) });
let r = await ligar('Administrador'); ok(r.status === 400, `antes de la migración, ligarse da 400 (${r.status})`);
correr(MIG);
r = await ligar('Empleado'); const t = await r.text(); ok(r.status === 400 && t.includes('rol de tu propia cuenta'), `con la migración, cambiarse el rol sigue sin poderse (${r.status})`);
r = await ligar('Administrador'); ok(r.status === 200, `con la migración, se liga a su ficha con el mismo rol (${r.status})`);
ok(psql(`SELECT emp_codigo || '/' || r.rol_nombre FROM usuarios u JOIN roles r USING (rol_codigo) WHERE usu_correo = '${admin}';`) === `${emp}/Administrador`, 'la cuenta quedó ligada y sigue de Administrador');
r = await fetch(`${API}/admin/equipo/${emp}/cuenta/quitar`, { method: 'POST', headers: h, body: JSON.stringify({ correo: admin }) }); ok(r.status === 400, `quitarse el acceso sigue sin poderse (${r.status})`);
correr(REV);
psql(`UPDATE usuarios SET emp_codigo = NULL WHERE usu_correo = '${admin}';`);
r = await ligar('Administrador'); ok(r.status === 400, `con la reversa vuelve a negarse (${r.status})`);
correr(MIG);
r = await ligar('Administrador'); ok(r.status === 200, `aplicada otra vez, funciona (${r.status})`);
console.log('== fin de la prueba de ligar la cuenta propia');
