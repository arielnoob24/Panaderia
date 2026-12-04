// C. POST /auth/registro y /auth/verificar: Supabase Auth manda el codigo de
// 6 cifras (se lee de mailpit); con el bueno, FN_USUARIOS_GUARDAR crea la
// fila (rol Cliente, credencial AUT) y se devuelve el token propio.
import {
  ANON, API, api, codigoDe, contenido, correos, entrar, http, marca, pausa, pedir, prueba, psql,
} from './comun.mjs';

const CODIGO_MAL = 'Ese código no es el que enviamos o ya caducó. Míralo otra vez o pide otro.';
// Los dos textos del sitio React (frontend/src/estado/SesionProvider.jsx, crear).
const YA_HAY_CUENTA = 'Ya hay una cuenta con este correo. Inicia sesión con el enlace de abajo.';
const YA_HAY_VERIFICADA = 'Ya hay una cuenta con este correo. Inicia sesión con el enlace de abajo, o recupera la contraseña.';

export async function correr() {
  const CLAVE = 'F3-registro-Clave1';
  const datos = (correo, extra = {}) => ({ correo, clave: CLAVE, nombres: 'María José', apellidos: 'Pérez López', celular: '0987654321', ...extra });
  const filas = (correo) => psql(`SELECT count(*) FROM usuarios WHERE usu_correo = '${correo}'`);

  const correo = `f3c-${marca}@prueba.ec`;
  const r1 = await pedir('POST', '/auth/registro', datos(correo.toUpperCase()));
  const c1 = await codigoDe(correo);
  prueba('C1', 'Registro → 202; llega a mailpit el correo con el código de 6 cifras', r1.estado === 202 && /^\d{6}$/.test(c1.codigo || ''),
    `registro=${r1.estado} asunto="${c1.asunto}" código=${c1.codigo ? '6 cifras' : 'no llegó'}`);

  const r2 = await pedir('POST', '/auth/verificar', { correo, codigo: c1.codigo === '000000' ? '111111' : '000000' });
  const r2b = await pedir('POST', '/auth/verificar', { correo, codigo: '12345' });
  prueba('C2', 'Código malo → 400 con el texto del sitio; 5 cifras → 400; no crea fila',
    r2.estado === 400 && r2.json?.error === CODIGO_MAL && r2b.estado === 400 && filas(correo) === '0', `malo=${r2.estado} cinco=${r2b.estado} filas=${filas(correo)}`);

  const r3 = await pedir('POST', '/auth/verificar', { correo: ` ${correo.toUpperCase()}`, codigo: c1.codigo });
  const [codigo, nombres, apellidos, celular, activo] = psql(`SELECT usu_codigo || '|' || usu_nombres || '|' || usu_apellidos || '|' || usu_celular || '|' || usu_activo
    FROM usuarios WHERE usu_correo = '${correo}'`).split('|');
  prueba('C3', 'Código bueno → 201 y fila en USUARIOS con los datos enviados',
    r3.estado === 201 && nombres === 'María José' && apellidos === 'Pérez López' && celular === '0987654321' && activo === 'true',
    `verificar=${r3.estado} ${codigo} ${nombres} / ${apellidos} / ${celular} activo=${activo}`);
  const roles = psql(`SELECT string_agg(r.rol_nombre, ',') FROM usuarios_roles ur JOIN roles r USING (rol_codigo) WHERE ur.usu_codigo = '${codigo}'`);
  const principal = psql(`SELECT r.rol_nombre FROM usuarios u JOIN roles r USING (rol_codigo) WHERE u.usu_codigo = '${codigo}'`);
  prueba('C4', 'Rol Cliente en USUARIOS_ROLES (y como rol principal)', roles === 'Cliente' && principal === 'Cliente', `usuarios_roles=${roles} principal=${principal}`);
  const cred = psql(`SELECT count(*) || '|' || bool_and(c.cre_origen = 'AUT') || '|' || bool_and(c.cre_hash = a.encrypted_password)
    FROM credenciales c JOIN usuarios u USING (usu_codigo) JOIN auth.users a ON a.id = u.usu_codigoauth WHERE c.usu_codigo = '${codigo}' AND c.cre_vigente`);
  prueba('C5', 'Credencial vigente AUT, igual al hash de auth.users', cred === '1|true|true', `vigentes|AUT|igual=${cred}`);
  const t = r3.json?.token, p = t ? contenido(t) : {};
  const cta = t ? await api('/cuenta', t) : {};
  const authId = psql(`SELECT usu_codigoauth FROM usuarios WHERE usu_codigo = '${codigo}'`);
  prueba('C6', 'Token válido: iss/aud propios, sub = Auth, usu, roles ["Cliente"]; sirve en /cuenta',
    cta.estado === 200 && p.iss === 'el-tradicional-api' && p.aud === 'el-tradicional' && p.sub === authId && p.usu === codigo
    && JSON.stringify(p.roles) === '["Cliente"]' && cta.json?.correo === correo, `cuenta=${cta.estado} roles=${JSON.stringify(p.roles)}`);
  const r7 = await entrar(correo, CLAVE);
  prueba('C7', '/auth/login con la clave del registro → 200', r7.estado === 200, `login=${r7.estado}`);
  const r8 = await pedir('POST', '/auth/verificar', { correo, codigo: c1.codigo });
  prueba('C8', 'El mismo código otra vez → 400; no duplica la fila', r8.estado === 400 && filas(correo) === '1', `verificar=${r8.estado}`);

  // Correo ya registrado y verificado: el texto que daria el sitio React con
  // lo que responde GoTrue. En la respuesta cruda "code" es el numero (422)
  // y el nombre va en "error_code" (supabase-js lo pasa a error.code).
  const crudo = await http('POST', API + '/auth/v1/signup', { apikey: ANON }, { email: correo, password: CLAVE });
  await pausa(1500);
  const habia = (await correos(correo)).length;
  const esperado = (crudo.json?.error_code ?? crudo.json?.code) === 'user_already_exists' ? YA_HAY_CUENTA
    : (crudo.json?.identities ?? crudo.json?.user?.identities)?.length === 0 ? YA_HAY_VERIFICADA : '(GoTrue no dijo que existe)';
  const r9 = await pedir('POST', '/auth/registro', datos(correo));
  await pausa(1500);
  prueba('C9', 'Correo ya verificado → 409 con el texto que daría el sitio React con la respuesta de GoTrue, sin correo nuevo',
    r9.estado === 409 && r9.json?.error === esperado && (await correos(correo)).length === habia,
    `GoTrue=${crudo.estado} ${crudo.json?.error_code ?? 'sin identidades'} registro=${r9.estado} "${r9.json?.error}"`);

  const pend = `f3cpend-${marca}@prueba.ec`;
  await pedir('POST', '/auth/registro', datos(pend));
  const p1 = await codigoDe(pend);
  await pausa(1500); // max_frequency local: 1 s
  const r10 = await pedir('POST', '/auth/registro', datos(pend));
  const p2 = await codigoDe(pend, p1.total);
  const r10b = p2.codigo ? await pedir('POST', '/auth/verificar', { correo: pend, codigo: p2.codigo }) : {};
  prueba('C10', 'Correo registrado sin verificar → 202 y llega un código nuevo, que sirve', r10.estado === 202 && p2.total === 2 && r10b.estado === 201,
    `registro=${r10.estado} correos=${p2.total} verificar con el nuevo=${r10b.estado}`);

  const casos = [
    ['clave de 7', { clave: 'Abcde1x' }], ['clave de 73 bytes', { clave: 'Aa1' + 'x'.repeat(70) }],
    ['clave de 74 bytes (ñ)', { clave: 'A1' + 'ñ'.repeat(36) }], ['sin mayúscula', { clave: 'abcdefg1' }],
    ['sin número', { clave: 'Abcdefgh' }], ['celular malo', { celular: '0812345678' }],
    ['correo malo', { correo: 'no-es-correo' }], ['sin apellidos', { apellidos: '  ' }],
  ];
  const res = [];
  for (const [nombre, extra] of casos) res.push(`${nombre}=${(await pedir('POST', '/auth/registro', datos(`f3cval-${marca}@prueba.ec`, extra))).estado}`);
  const enAuth = psql(`SELECT count(*) FROM auth.users WHERE email = 'f3cval-${marca}@prueba.ec'`);
  prueba('C11', 'Clave de 7, 73 o 74 bytes, sin mayúscula o número, celular, correo o apellidos malos → 400, sin cuenta en Auth',
    res.every((s) => s.endsWith('=400')) && enAuth === '0', `${res.join(' ')} en Auth=${enAuth}`);

  const r12a = await pedir('POST', '/auth/registro', datos(`f3cocho-${marca}@prueba.ec`, { clave: 'Abcdef1x' }));
  const r12b = await pedir('POST', '/auth/registro', datos(`f3clarga-${marca}@prueba.ec`, { clave: 'Aa1' + 'x'.repeat(69) }));
  prueba('C12', 'Clave de 8 caracteres y de 72 bytes → 202', r12a.estado === 202 && r12b.estado === 202, `ocho=${r12a.estado} setenta y dos=${r12b.estado}`);

  const r13 = await pedir('POST', '/auth/verificar', {}), r13b = await pedir('POST', '/auth/registro');
  prueba('C13', 'Verificar sin correo y registro sin cuerpo → 400', r13.estado === 400 && r13b.estado === 400, `verificar=${r13.estado} registro=${r13b.estado}`);
}
