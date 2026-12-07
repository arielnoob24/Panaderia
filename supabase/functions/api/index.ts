import { createClient } from "npm:@supabase/supabase-js@2";
import { decodeJwt, jwtVerify, SignJWT } from "jose";
import bcrypt from "bcryptjs";
import { catalogoConOrm } from "./orm.ts";

// 1. Conexion a la base. Supabase pone estas dos variables solo,
//    en su servidor: la clave secreta nunca esta en tu pagina.
const base = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

// 2. Quien puede llamar a la API (CORS): la pagina publicada (GitHub Pages y
//    Netlify, con las vistas previas de rama de Netlify, como
//    efra--el-tradicional-panaderia.netlify.app), el sitio Angular en Netlify
//    (el-tradicional-angular.netlify.app) y la de tu computador en
//    cualquier puerto (npm run dev, npm run preview, ng serve, las pruebas).
const PUBLICADA = "https://arielnoob24.github.io";
const NETLIFY = /^https:\/\/([a-z0-9-]+--)?el-tradicional-(panaderia|angular)\.netlify\.app$/;
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

function cabeceras(req: Request) {
  const origen = req.headers.get("Origin") ?? "";
  const permitido = origen === PUBLICADA || NETLIFY.test(origen) || LOCAL.test(origen);
  return {
    "Access-Control-Allow-Origin": permitido ? origen : PUBLICADA,
    "Vary": "Origin",
    "Access-Control-Allow-Headers": "authorization, content-type",
    "Access-Control-Allow-Methods": "GET, POST, PUT, OPTIONS",
    "Content-Type": "application/json",
  };
}

// Una respuesta en JSON con su codigo (200 bien, 400 datos mal, 401 sin
// sesion, 404 no existe, 500 fallo de la base).
const responder = (h: HeadersInit, estado: number, cuerpo: unknown) =>
  new Response(JSON.stringify(cuerpo), { status: estado, headers: h });

// Una fila de la base pasa a un producto como los de data/productos.json.
// Un producto de un solo tamano ("Único") no lleva lista de tamanos: su
// precio es ese. Con varios, el precio que se ve es el del primero.
// deno-lint-ignore no-explicit-any
function aProducto(f: any, quedan: Map<string, number>) {
  const tamanos = [...f.productos_tamanos]
    .sort((a, b) => a.pta_orden - b.pta_orden)
    .map((t) => ({
      valor: t.tamanos.tam_descripcion, precio: Number(t.pta_precio),
      existencia: quedan.get(`${f.pro_nombre}|${t.tamanos.tam_descripcion}`) ?? null,
    }));
  const unico = tamanos.length === 1 && tamanos[0].valor === "Único";
  return {
    nombre: f.pro_nombre,
    categoria: f.categorias.cat_slug,
    precio: tamanos[0].precio,
    // Cuánto queda hoy (producido - vendido + ajustes); 0 es "Agotado por hoy".
    // null: no se pudo saber (la página no lo da por agotado; la base mira igual).
    existencia: unico ? tamanos[0].existencia
      : tamanos.some((t) => t.existencia === null) ? null : tamanos.reduce((n, t) => n + (t.existencia ?? 0), 0),
    destacado: f.pro_destacado,
    foto: f.pro_foto,
    alt: f.pro_textoalternativo,
    disponible: f.pro_disponible,
    ...(f.etiquetas ? { etiqueta: { color: f.etiquetas.eti_color, texto: f.etiquetas.eti_texto } } : {}),
    ...(unico ? {} : { tamanos }),
  };
}

// ---- La cuenta ---------------------------------------------------------
// Quien llama: la pagina manda el token de su sesion de Supabase Auth en
// "Authorization: Bearer ...". Se le pregunta a Auth de quien es; si no vale
// (caduco, inventado), no hay usuario. Solo cuentas con el correo verificado.
//
// Hay dos clases de token, y el claim "iss" elige el camino (se lee sin
// verificar, solo para elegir):
// - iss = el-tradicional-api: el token propio. Se verifica aqui con
//   JWT_SECRET_API, solo HS256, con su emisor y su audiencia, y despues con
//   FN_SESION_VALIDA (cuenta activa y clave sin cambiar desde que se emitio).
//   Si algo falla no hay usuario (401): NUNCA pasa al camino de Supabase.
// - Cualquier otro: el de Supabase Auth (el sitio React), igual que siempre.
const EMISOR = "el-tradicional-api";
const AUDIENCIA = "el-tradicional";
const SECRETO_API = new TextEncoder().encode(Deno.env.get("JWT_SECRET_API") ?? "");

function emisorDe(token: string) {
  try {
    return decodeJwt(token).iss;
  } catch {
    return undefined;
  }
}

async function quienLlamaPropio(token: string) {
  // Sin secreto configurado, ningun token propio vale.
  if (SECRETO_API.length === 0) return null;
  let sub: string, iat: number;
  try {
    const { payload } = await jwtVerify(token, SECRETO_API, {
      algorithms: ["HS256"],
      issuer: EMISOR,
      audience: AUDIENCIA,
      requiredClaims: ["sub", "iat", "exp"],
    });
    sub = payload.sub!;
    iat = payload.iat!;
  } catch {
    return null;
  }
  const { data: valida, error } = await base.rpc("fn_sesion_valida", {
    p_auth: sub, p_emitido: new Date(iat * 1000).toISOString(),
  });
  if (error || valida !== true) return null;
  // El resto de la API usa la cuenta de Auth (id, correo y user_metadata):
  // se busca por su id, con la clave de servicio. El token ya esta verificado.
  const { data, error: fallaAuth } = await base.auth.admin.getUserById(sub);
  if (fallaAuth || !data.user?.email_confirmed_at) return null;
  return data.user;
}

async function quienLlama(req: Request) {
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  if (emisorDe(token) === EMISOR) return await quienLlamaPropio(token);
  const { data, error } = await base.auth.getUser(token);
  if (error || !data.user?.email_confirmed_at) return null;
  return data.user;
}

// ---- Entrar con la cuenta propia (POST /auth/login) ---------------------
// Largo de la contrasena en bytes (bcrypt solo mira los 72 primeros):
// - al entrar, de 6 a 72: Supabase Auth admite claves de 6, y puede haber
//   cuentas viejas de 6 o 7 caracteres; no se les cierra la puerta.
// - al crear o cambiar la clave (registro, /auth/clave, recuperar), de 8 a
//   72, como pide el sitio.
const bytesDe = (clave: string) => new TextEncoder().encode(clave).length;
const CLAVE_MIN_ENTRAR = 6, CLAVE_MIN_NUEVA = 8, CLAVE_MAX = 72;

// Los mismos textos que el sitio React (frontend/src/estado/SesionProvider.jsx).
const YA_HAY_CUENTA = "Ya hay una cuenta con este correo. Inicia sesión con el enlace de abajo.";
const YA_HAY_VERIFICADA = "Ya hay una cuenta con este correo. Inicia sesión con el enlace de abajo, o recupera la contraseña.";
const CODIGO_MAL = "Ese código no es el que enviamos o ya caducó. Míralo otra vez o pide otro.";
const FALLO = "Algo falló en el servidor. Inténtalo otra vez en un momento.";

// Clave mala, correo que no existe y clave de largo imposible dan esto mismo,
// para no decir que cuentas existen. Es el texto del sitio React.
const SIN_VERIFICAR = "Tu cuenta todavía no está verificada. Escribe el código que te enviamos por correo, o pide otro.";
const NO_ENTRA = "El correo o la contraseña no son correctos. Revisa mayúsculas y minúsculas, o pulsa Mostrar para ver lo que escribiste.";
// Un hash de algo al azar, solo para gastar lo mismo cuando no hay cuenta.
const HASH_DE_RELLENO = "$2b$10$XZfZZGsXf9gFgVUjbkUaHeVYeWm9MEuRAau6glA9/dj8JaJ3.uygO";

// bcrypt, sincrono: es solo CPU, y asi el tiempo medido es el de CPU.
function compararClave(clave: string, hash: string) {
  const inicio = performance.now();
  const bien = bcrypt.compareSync(clave, hash);
  console.log(`auth bcrypt ${Math.round(performance.now() - inicio)} ms`);
  return bien;
}

// El token propio: 1 hora. sub es el uuid de Auth, para que las fn_admin_*
// sigan igual; usu es el codigo de USUARIOS.
async function emitirToken(codigoAuth: string, codigo: string, roles: string[]) {
  const ahora = Math.floor(Date.now() / 1000);
  const token = await new SignJWT({ usu: codigo, roles })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuer(EMISOR).setAudience(AUDIENCIA).setSubject(codigoAuth)
    .setIssuedAt(ahora).setExpirationTime(ahora + 3600)
    .sign(SECRETO_API);
  return { token, expira: ahora + 3600, roles };
}

// Anota el intento en ACCESOS y devuelve lo que quedo: TG_ACCESOS_BLOQUEO
// cambia un acceso bueno a BLO si la cuenta lleva 5 fallos en 15 minutos.
async function anotarAcceso(codigo: string, motivo: "CLA" | "NVE" | "INA" | null) {
  const { data, error } = await base.from("accesos")
    .insert({ usu_codigo: codigo, acc_exitoso: motivo === null, acc_motivo: motivo })
    .select("acc_exitoso, acc_motivo").single();
  if (error) throw error;
  return data as { acc_exitoso: boolean; acc_motivo: string | null };
}

// deno-lint-ignore no-explicit-any
async function entrar(h: HeadersInit, cuerpo: any) {
  // USUARIOS guarda el correo en minusculas (CK_USUARIOS_Correo) y
  // FN_CREDENCIAL_DE tambien lo baja; aqui se normaliza igual.
  const correo = typeof cuerpo?.correo === "string" ? cuerpo.correo.trim().toLowerCase() : "";
  const clave = typeof cuerpo?.clave === "string" ? cuerpo.clave : "";
  if (!correo || correo.length > 254 || !clave) return responder(h, 400, { error: "Escribe tu correo y tu contraseña." });
  if (SECRETO_API.length === 0) return responder(h, 500, { error: "Algo falló en el servidor." });

  const { data: fila, error } = await base.rpc("fn_credencial_de", { p_correo: correo }).maybeSingle();
  if (error) return responder(h, 500, { error: "Algo falló en el servidor." });
  // deno-lint-ignore no-explicit-any
  const f = fila as any;
  // Siempre se corre bcrypt una vez, haya cuenta o no, para tardar lo mismo.
  const n = bytesDe(clave);
  const largoBien = n >= CLAVE_MIN_ENTRAR && n <= CLAVE_MAX;
  const bien = compararClave(largoBien ? clave : "x", f && largoBien ? f.hash : HASH_DE_RELLENO) && !!f && largoBien;
  // Sin fila propia puede ser una cuenta que todavía no se verificó, o una
  // que se verificó pero no alcanzó a guardarse en USUARIOS. Lo decide Auth
  // con la clave: sin la clave bien, se responde lo mismo que siempre.
  if (!f && largoBien) {
    const { data: s, error: e } = await authPublica().auth.signInWithPassword({ email: correo, password: clave });
    if (e?.code === "email_not_confirmed") return responder(h, 403, { error: SIN_VERIFICAR, sinVerificar: true });
    if (s?.user?.email_confirmed_at) {
      const c = await completarCuenta(s.user);
      if (!c) return responder(h, 500, { error: FALLO });
      try { await anotarAcceso(c.codigo, null); } catch { return responder(h, 500, { error: FALLO }); }
      return responder(h, 200, await emitirToken(c.codigo_auth, c.codigo, c.roles));
    }
  }
  try {
    if (!bien) {
      if (f) await anotarAcceso(f.codigo, "CLA");
      return responder(h, 401, { error: NO_ENTRA });
    }
    // Con la clave bien ya se puede decir lo demas.
    if (!f.activo) {
      await anotarAcceso(f.codigo, "INA");
      return responder(h, 403, { error: "Esta cuenta está desactivada." });
    }
    const { data: auth } = await base.auth.admin.getUserById(f.codigo_auth);
    if (!auth.user?.email_confirmed_at) {
      await anotarAcceso(f.codigo, "NVE");
      return responder(h, 403, { error: SIN_VERIFICAR, sinVerificar: true });
    }
    const acceso = await anotarAcceso(f.codigo, null);
    if (acceso.acc_motivo === "BLO") {
      return responder(h, 429, { error: "Demasiados intentos. Espera 15 minutos y vuelve a probar." });
    }
  } catch {
    return responder(h, 500, { error: "Algo falló en el servidor." });
  }
  return responder(h, 200, await emitirToken(f.codigo_auth, f.codigo, f.roles));
}

// ---- Crear la cuenta (POST /auth/registro y /auth/verificar) -------------
// Lo que dice un fallo de Supabase Auth, como textoDe() en el sitio React.
// deno-lint-ignore no-explicit-any
function fallaAuth(h: HeadersInit, error: any) {
  switch (error?.code) {
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return responder(h, 429, { error: "Pediste demasiados códigos seguidos. Espera un minuto e inténtalo otra vez." });
    case "weak_password":
      return responder(h, 400, { error: "Esa contraseña es demasiado fácil de adivinar. Prueba con otra." });
    case "same_password":
      return responder(h, 400, { error: "La contraseña nueva tiene que ser distinta de la anterior." });
    default:
      return responder(h, 500, { error: FALLO });
  }
}

// signUp y verifyOtp abren una sesion en el cliente que los llama. Si fuera
// "base", las consultas siguientes saldrian con el token de esa persona y
// no con la clave de servicio: por eso cada peticion usa un cliente nuevo,
// con la clave publica (la misma que usa el sitio React) y sin guardar nada.
const authPublica = () => createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});

// Reglas de una clave nueva (registro, /auth/clave y recuperar): las del
// formulario del sitio, de 8 a 72 bytes. '' si vale.
function fallaClaveNueva(clave: string) {
  if (bytesDe(clave) < CLAVE_MIN_NUEVA) return "La contraseña tiene que tener al menos 8 caracteres.";
  if (bytesDe(clave) > CLAVE_MAX) return "La contraseña es demasiado larga.";
  if (!/[a-zñáéíóúü]/.test(clave) || !/[A-ZÑÁÉÍÓÚÜ]/.test(clave) || !/[0-9]/.test(clave)) {
    return "La contraseña lleva una minúscula, una mayúscula y un número.";
  }
  return "";
}

// Las mismas reglas que el formulario de crear cuenta (servicios/cuenta.js):
// la API no se fia de lo que le llega. La clave nueva va de 8 a 72 bytes.
// deno-lint-ignore no-explicit-any
function fallosRegistro(d: any) {
  const limpio = (v: unknown) => String(v ?? "").trim().replace(/\s+/g, " ");
  const correo = String(d?.correo ?? "").trim().toLowerCase();
  const clave = typeof d?.clave === "string" ? d.clave : "";
  const nombres = limpio(d?.nombres), apellidos = limpio(d?.apellidos);
  const celular = String(d?.celular ?? "").trim();
  if (correo.length > 254 || !/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(correo)) return { error: "Revisa el correo." };
  const fallaClave = fallaClaveNueva(clave);
  if (fallaClave) return { error: fallaClave };
  if (!nombres || nombres.length > 60 || !apellidos || apellidos.length > 60) return { error: "Escribe tus nombres y apellidos." };
  if (!/^09\d{8}$/.test(celular)) return { error: "El celular son 10 números y empieza por 09." };
  return { correo, clave, nombres, apellidos, celular };
}

// POST /auth/registro: Supabase Auth crea la cuenta y manda el codigo de 6
// cifras, como hoy. Los datos esperan en user_metadata hasta /auth/verificar,
// con las claves que usa el sitio React (nombre, telefono, direccion) para
// que la cuenta sirva en los dos sitios.
// deno-lint-ignore no-explicit-any
async function registrar(h: HeadersInit, cuerpo: any) {
  const d = fallosRegistro(cuerpo);
  if ("error" in d) return responder(h, 400, d);
  const { data, error } = await authPublica().auth.signUp({
    email: d.correo, password: d.clave,
    options: { data: {
      nombre: `${d.nombres} ${d.apellidos}`, telefono: d.celular.slice(1), direccion: "",
      nombres: d.nombres, apellidos: d.apellidos,
    } },
  });
  if (error?.code === "user_already_exists") return responder(h, 409, { error: YA_HAY_CUENTA });
  if (error) return fallaAuth(h, error);
  // Con el correo ya verificado, Supabase no da error pero devuelve la
  // cuenta sin identidades (lo mismo que mira el sitio React).
  if (data.user && data.user.identities?.length === 0) return responder(h, 409, { error: YA_HAY_VERIFICADA });
  return responder(h, 202, { correo: d.correo });
}

// La fila en USUARIOS de una cuenta de Auth ya verificada, con los datos que
// esperan en user_metadata (FN_USUARIOS_GUARDAR no repite si ya existe). Sirve
// para el registro y para el caso borde de una cuenta que se verificó pero no
// alcanzó a guardarse: al entrar o al recuperar la clave se completa.
// deno-lint-ignore no-explicit-any
async function completarCuenta(user: any) {
  const m = user.user_metadata ?? {};
  const partes = partirNombre(String(m.nombre ?? "").trim().replace(/\s+/g, " "));
  const { error } = await base.rpc("fn_usuarios_guardar", {
    p_auth: user.id, p_correo: user.email!,
    p_nombres: m.nombres ?? partes.nombres, p_apellidos: m.apellidos ?? partes.apellidos,
    p_celular: `0${m.telefono ?? ""}`,
  });
  if (error) return null;
  const { data, error: falla } = await base.rpc("fn_credencial_de", { p_correo: user.email!.toLowerCase() }).maybeSingle();
  // deno-lint-ignore no-explicit-any
  return falla ? null : (data as any);
}

// POST /auth/reenviar { correo }: otro código para verificar la cuenta, sin
// la contraseña. Siempre 202 y el mismo texto, exista o no la cuenta.
// deno-lint-ignore no-explicit-any
async function reenviar(h: HeadersInit, cuerpo: any) {
  const correo = typeof cuerpo?.correo === "string" ? cuerpo.correo.trim().toLowerCase() : "";
  if (correo.length > 254 || !/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(correo)) return responder(h, 400, { error: "Revisa el correo." });
  const { error } = await authPublica().auth.resend({ type: "signup", email: correo });
  if (error?.code === "over_email_send_rate_limit" || error?.code === "over_request_rate_limit") return fallaAuth(h, error);
  if (error) console.error(`auth: reenviar no envio: ${error.code ?? error.status}`);
  return responder(h, 202, { mensaje: "Si el correo tiene una cuenta sin verificar, te enviamos otro código de 6 cifras." });
}

// POST /auth/verificar: el codigo bueno confirma el correo en Auth; despues
// FN_USUARIOS_GUARDAR crea la fila (el trigger pone Cliente y copia el hash
// AUT) y se devuelve el token propio.
// deno-lint-ignore no-explicit-any
async function verificarRegistro(h: HeadersInit, cuerpo: any) {
  const correo = typeof cuerpo?.correo === "string" ? cuerpo.correo.trim().toLowerCase() : "";
  const codigo = typeof cuerpo?.codigo === "string" ? cuerpo.codigo.trim() : "";
  if (!correo) return responder(h, 400, { error: "Escribe tu correo." });
  if (!/^\d{6}$/.test(codigo)) return responder(h, 400, { error: "El código tiene 6 cifras." });
  if (SECRETO_API.length === 0) return responder(h, 500, { error: FALLO });

  const { data, error } = await authPublica().auth.verifyOtp({ email: correo, token: codigo, type: "signup" });
  if (error || !data.user) return error?.status && error.status < 500 ? responder(h, 400, { error: CODIGO_MAL }) : fallaAuth(h, error);

  // Si la cuenta se creo en el sitio React, solo trae "nombre" y "telefono".
  // Si guardar falla aqui, la cuenta ya esta verificada: se completa al entrar.
  const c = await completarCuenta(data.user);
  if (!c) return responder(h, 500, { error: FALLO });
  return responder(h, 201, await emitirToken(c.codigo_auth, c.codigo, c.roles));
}

// ---- Cambiar y recuperar la clave ------------------------------------------
const MISMA_CLAVE = "La contraseña nueva tiene que ser distinta de la anterior.";
const RECUPERAR_ENVIADO = "Si el correo tiene una cuenta, te enviamos un código de 6 cifras.";

// Pasos 4 a 6 de 10.4, en este orden:
// 1. Supabase Auth (updateUserById). El trigger de auth.users copia el hash
//    nuevo como vigente AUT, y GoTrue cierra las sesiones del sitio React.
// 2. Nuestro hash (FN_CREDENCIALES_GUARDAR, 'API'). Si falla, no se corta:
//    la vigente ya es la AUT con la clave nueva, nadie se queda fuera.
// 3. Un token nuevo. Los propios de antes dejan de valer (FN_SESION_VALIDA).
// deno-lint-ignore no-explicit-any
async function cambiarClave(h: HeadersInit, f: any, claveNueva: string) {
  const { error } = await base.auth.admin.updateUserById(f.codigo_auth, { password: claveNueva });
  if (error) return fallaAuth(h, error);
  const inicio = performance.now();
  const hash = bcrypt.hashSync(claveNueva, 10);
  console.log(`auth bcrypt-hash ${Math.round(performance.now() - inicio)} ms`);
  const { error: fallaGuardar } = await base.rpc("fn_credenciales_guardar", { p_usuario: f.codigo, p_hash: hash, p_origen: "API" });
  if (fallaGuardar) console.error(`auth: la credencial API no se guardo (queda la AUT): ${fallaGuardar.code}`);
  return responder(h, 200, await emitirToken(f.codigo_auth, f.codigo, f.roles));
}

// PUT /auth/clave { claveActual, claveNueva }: solo con token propio.
// deno-lint-ignore no-explicit-any
async function cambiarMiClave(h: HeadersInit, req: Request, cuerpo: any) {
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const usuario = token && emisorDe(token) === EMISOR ? await quienLlamaPropio(token) : null;
  if (!usuario) return responder(h, 401, { error: "Inicia sesión otra vez." });
  const actual = typeof cuerpo?.claveActual === "string" ? cuerpo.claveActual : "";
  const nueva = typeof cuerpo?.claveNueva === "string" ? cuerpo.claveNueva : "";
  const fallaNueva = fallaClaveNueva(nueva);
  if (fallaNueva) return responder(h, 400, { error: fallaNueva });
  if (nueva === actual) return responder(h, 400, { error: MISMA_CLAVE });

  const { data: fila, error } = await base.rpc("fn_credencial_de", { p_correo: usuario.email! }).maybeSingle();
  // deno-lint-ignore no-explicit-any
  const f = fila as any;
  if (error || !f) return responder(h, 500, { error: FALLO });
  const n = bytesDe(actual);
  if (n < CLAVE_MIN_ENTRAR || n > CLAVE_MAX || !compararClave(actual, f.hash)) {
    try { await anotarAcceso(f.codigo, "CLA"); } catch { /* el 400 sale igual */ }
    return responder(h, 400, { error: "La contraseña actual no es correcta." });
  }
  return cambiarClave(h, f, nueva);
}

// POST /auth/recuperar { correo }: Supabase manda el codigo de 6 cifras (si
// hay cuenta). Siempre 202 y el mismo texto. El envio sigue despues de
// responder (EdgeRuntime.waitUntil), asi tampoco el tiempo dice si existe.
// deno-lint-ignore no-explicit-any
async function pedirRecuperar(h: HeadersInit, cuerpo: any) {
  const correo = typeof cuerpo?.correo === "string" ? cuerpo.correo.trim().toLowerCase() : "";
  if (correo.length > 254 || !/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(correo)) return responder(h, 400, { error: "Revisa el correo." });
  const envio = authPublica().auth.resetPasswordForEmail(correo)
    .then(({ error }) => { if (error) console.error(`auth: recuperar no envio: ${error.code ?? error.status}`); });
  // deno-lint-ignore no-explicit-any
  const er = (globalThis as any).EdgeRuntime;
  if (er?.waitUntil) er.waitUntil(envio); else await envio;
  return responder(h, 202, { mensaje: RECUPERAR_ENVIADO });
}

// El permiso para poner la clave nueva: HS256 con el mismo secreto, pero con
// otra audiencia, así que no sirve como sesión (quienLlamaPropio exige
// AUDIENCIA) ni dura más de 10 minutos.
const AUDIENCIA_RECUPERAR = "el-tradicional-recuperar";
async function permisoRecuperar(id: string, correo: string) {
  const ahora = Math.floor(Date.now() / 1000);
  return await new SignJWT({ correo })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuer(EMISOR).setAudience(AUDIENCIA_RECUPERAR).setSubject(id)
    .setIssuedAt(ahora).setExpirationTime(ahora + 600)
    .sign(SECRETO_API);
}

// POST /auth/recuperar/comprobar { correo, codigo } -> { permiso }: el código
// se comprueba antes de pedir la clave nueva.
// deno-lint-ignore no-explicit-any
async function comprobarRecuperar(h: HeadersInit, cuerpo: any) {
  const correo = typeof cuerpo?.correo === "string" ? cuerpo.correo.trim().toLowerCase() : "";
  const codigo = typeof cuerpo?.codigo === "string" ? cuerpo.codigo.trim() : "";
  if (!correo) return responder(h, 400, { error: "Escribe tu correo." });
  if (!/^\d{6}$/.test(codigo)) return responder(h, 400, { error: "El código tiene 6 cifras." });
  if (SECRETO_API.length === 0) return responder(h, 500, { error: FALLO });
  const { data, error } = await authPublica().auth.verifyOtp({ email: correo, token: codigo, type: "recovery" });
  if (error || !data.user) return error?.status && error.status < 500 ? responder(h, 400, { error: CODIGO_MAL }) : fallaAuth(h, error);
  return responder(h, 200, { permiso: await permisoRecuperar(data.user.id, correo) });
}

// POST /auth/recuperar/verificar { correo, permiso, claveNueva } (o, como
// antes, { correo, codigo, claveNueva } en un solo paso)
// deno-lint-ignore no-explicit-any
async function recuperar(h: HeadersInit, cuerpo: any) {
  const correo = typeof cuerpo?.correo === "string" ? cuerpo.correo.trim().toLowerCase() : "";
  const codigo = typeof cuerpo?.codigo === "string" ? cuerpo.codigo.trim() : "";
  const permiso = typeof cuerpo?.permiso === "string" ? cuerpo.permiso : "";
  const nueva = typeof cuerpo?.claveNueva === "string" ? cuerpo.claveNueva : "";
  if (!correo) return responder(h, 400, { error: "Escribe tu correo." });
  if (!permiso && !/^\d{6}$/.test(codigo)) return responder(h, 400, { error: "El código tiene 6 cifras." });
  const fallaNueva = fallaClaveNueva(nueva);
  if (fallaNueva) return responder(h, 400, { error: fallaNueva });
  if (SECRETO_API.length === 0) return responder(h, 500, { error: FALLO });

  // deno-lint-ignore no-explicit-any
  let usuarioAuth: any;
  if (permiso) {
    try {
      const { payload } = await jwtVerify(permiso, SECRETO_API, {
        algorithms: ["HS256"], issuer: EMISOR, audience: AUDIENCIA_RECUPERAR, requiredClaims: ["sub", "exp"],
      });
      if (payload.correo !== correo) throw new Error("otro correo");
      const { data: u, error: e } = await base.auth.admin.getUserById(payload.sub!);
      if (e || !u.user) throw new Error("sin cuenta");
      usuarioAuth = u.user;
    } catch {
      return responder(h, 400, { error: "Pasaron más de 10 minutos desde el código. Pide otro." });
    }
  } else {
    const { data, error } = await authPublica().auth.verifyOtp({ email: correo, token: codigo, type: "recovery" });
    if (error || !data.user) return error?.status && error.status < 500 ? responder(h, 400, { error: CODIGO_MAL }) : fallaAuth(h, error);
    usuarioAuth = data.user;
  }

  const { data: fila, error: fallaFila } = await base.rpc("fn_credencial_de", { p_correo: correo }).maybeSingle();
  // deno-lint-ignore no-explicit-any
  let f = fila as any;
  if (fallaFila) return responder(h, 500, { error: FALLO });
  // Caso borde: la cuenta está en Auth pero no en USUARIOS. Se completa
  // antes de cambiar la clave, y el código no se pierde.
  if (!f) f = await completarCuenta(usuarioAuth);
  if (!f) return responder(h, 500, { error: FALLO });
  if (!f.activo) return responder(h, 403, { error: "Esta cuenta está desactivada." });
  // Solo despues del codigo bueno se compara con la actual: antes diria a
  // cualquiera si una clave es la de una cuenta.
  if (compararClave(nueva, f.hash)) return responder(h, 400, { error: MISMA_CLAVE });
  return cambiarClave(h, f, nueva);
}

// Las mismas reglas que la pagina (servicios/cuenta.js): la API no se fia de
// lo que le llega. El telefono llega con los 9 digitos tras el +593.
// deno-lint-ignore no-explicit-any
function fallosCuenta(d: any) {
  const nombre = String(d?.nombre ?? "").trim().replace(/\s+/g, " ");
  const telefono = String(d?.telefono ?? "");
  const direccion = String(d?.direccion ?? "").trim();
  const metodo = d?.metodo === "tarjeta" ? "tarjeta" : "efectivo";
  if (nombre.length < 3 || nombre.length > 120 || !nombre.includes(" ")) return { error: "El nombre lleva nombre y apellido." };
  if (!/^9\d{8}$/.test(telefono)) return { error: "El teléfono son 9 números después del +593, empezando por 9." };
  if (direccion.length > 80) return { error: "La dirección es demasiado larga." };
  return { nombre, telefono, direccion, metodo };
}

// "Ana María Pérez López" -> nombres "Ana María", apellidos "Pérez López":
// la primera mitad de las palabras (redondeando hacia arriba) son nombres.
function partirNombre(nombre: string) {
  const p = nombre.split(" ");
  const n = Math.ceil(p.length / 2);
  return { nombres: p.slice(0, n).join(" "), apellidos: p.slice(n).join(" ") };
}

// Lo que la pagina ve de la cuenta. Nombre y telefono son de USUARIOS; la
// direccion de entrega y la forma de pago preferidas, de la cuenta de Auth
// (no son parte del modelo: DIRECCIONES pide canton y calles por separado).
// deno-lint-ignore no-explicit-any
const aCuenta = (fila: any, usuario: any) => ({
  nombre: `${fila.usu_nombres} ${fila.usu_apellidos}`,
  correo: fila.usu_correo,
  telefono: String(fila.usu_celular).slice(1),
  direccion: usuario.user_metadata?.direccion ?? "",
  metodo: usuario.user_metadata?.metodo === "tarjeta" ? "tarjeta" : "efectivo",
});

const COLUMNAS = "usu_codigo, usu_nombres, usu_apellidos, usu_correo, usu_celular";

// 3. La API: cada peticion entra por aqui.
Deno.serve(async (req) => {
  const h = cabeceras(req);

  // El navegador pregunta antes si puede llamar: se le dice que si.
  if (req.method === "OPTIONS") return new Response("ok", { headers: h });

  // Que ruta pidieron: lo que va despues de /api
  const ruta = new URL(req.url).pathname.replace(/^.*\/api/, "");

  // RUTA: GET /productos -> el catalogo
  if (req.method === "GET" && ruta === "/productos") {
    // El catalogo sale del ORM (orm.ts): modelos y relaciones, no SQL a mano.
    let data;
    const quedan = new Map<string, number>();
    try {
      const [filas, existencias] = await Promise.all([catalogoConOrm(), base.rpc("fn_tienda_existencias")]);
      data = filas;
      // Sin la existencia el catálogo sale igual: no se cae la tienda por eso.
      if (existencias.error) console.error(`productos: sin existencia: ${existencias.error.code}`);
      for (const e of (existencias.data ?? []) as { producto: string; tamano: string; existencia: number }[]) {
        quedan.set(`${e.producto}|${e.tamano}`, Number(e.existencia));
      }
    } catch (e) {
      return responder(h, 500, { error: (e as Error).message });
    }

    // Se responde con la misma forma que data/productos.json, para que la
    // pagina no tenga que saber como se llaman las columnas de la base.
    const productos = data.map((f) => aProducto(f, quedan));
    return new Response(JSON.stringify({ productos }), {
      status: 200,
      // Con la existencia adentro, el navegador la reusa solo 20 s. Si en
      // ese rato se agota, la base rechaza el pedido igual.
      headers: { ...h, "Cache-Control": "public, max-age=20" },
    });
  }

  // RUTA: POST /auth/login -> el token propio
  if (req.method === "POST" && ruta === "/auth/login") {
    return entrar(h, await req.json().catch(() => null));
  }
  if (req.method === "POST" && ruta === "/auth/registro") {
    return registrar(h, await req.json().catch(() => null));
  }
  if (req.method === "POST" && ruta === "/auth/verificar") {
    return verificarRegistro(h, await req.json().catch(() => null));
  }
  if (req.method === "PUT" && ruta === "/auth/clave") {
    return cambiarMiClave(h, req, await req.json().catch(() => null));
  }
  if (req.method === "POST" && ruta === "/auth/recuperar") {
    return pedirRecuperar(h, await req.json().catch(() => null));
  }
  if (req.method === "POST" && ruta === "/auth/reenviar") {
    return reenviar(h, await req.json().catch(() => null));
  }
  if (req.method === "POST" && ruta === "/auth/recuperar/comprobar") {
    return comprobarRecuperar(h, await req.json().catch(() => null));
  }
  if (req.method === "POST" && ruta === "/auth/recuperar/verificar") {
    return recuperar(h, await req.json().catch(() => null));
  }

  // RUTAS de /cuenta: todas piden sesion.
  if (ruta === "/cuenta") {
    const usuario = await quienLlama(req);
    if (!usuario) return responder(h, 401, { error: "Inicia sesión otra vez." });
    const { data: fila, error } = await base.from("usuarios")
      .select(COLUMNAS).eq("usu_codigoauth", usuario.id).maybeSingle();
    if (error) return responder(h, 500, { error: error.message });

    // GET /cuenta -> los datos de quien llama (404 si aun no tiene fila).
    if (req.method === "GET") {
      if (!fila) return responder(h, 404, { error: "Esta cuenta todavía no tiene datos." });
      return responder(h, 200, aCuenta(fila, usuario));
    }

    const datos = fallosCuenta(await req.json().catch(() => null));
    if ("error" in datos) return responder(h, 400, datos);
    const { nombres, apellidos } = partirNombre(datos.nombre);
    const celular = `0${datos.telefono}`;

    // Direccion y forma de pago, en la cuenta de Auth.
    const { data: auth, error: fallaAuth } = await base.auth.admin.updateUserById(usuario.id, {
      user_metadata: { ...usuario.user_metadata, direccion: datos.direccion, metodo: datos.metodo },
    });
    if (fallaAuth) return responder(h, 500, { error: fallaAuth.message });

    // POST /cuenta -> la fila en USUARIOS, al verificar el correo. Si ya
    // existe (se verifico en otra pestana), se devuelve la que hay.
    // PUT /cuenta -> cambiar nombre, telefono, direccion y forma de pago.
    // El correo no se cambia aqui. Las dos escriben con FN_USUARIOS_GUARDAR,
    // que deja en AUDITORIAS que el cambio lo hizo la propia cuenta.
    if (req.method === "POST" && fila) return responder(h, 200, aCuenta(fila, auth.user));
    if (req.method === "PUT" && !fila) return responder(h, 404, { error: "Esta cuenta todavía no tiene datos." });
    if (req.method === "POST" || req.method === "PUT") {
      const { data: guardada, error: fallaGuardar } = await base.rpc("fn_usuarios_guardar", {
        p_auth: usuario.id, p_correo: usuario.email!, p_nombres: nombres, p_apellidos: apellidos, p_celular: celular,
      });
      if (fallaGuardar) return responder(h, 500, { error: fallaGuardar.message });
      return responder(h, req.method === "POST" ? 201 : 200, aCuenta(guardada, auth.user));
    }
  }

  // GET /cuenta/guardado -> { canasta, predeterminada, favoritos }
  // PUT /cuenta/guardado { canasta?, predeterminada?, favoritos? } -> lo guarda
  // (la base revisa cada línea). Así la cuenta los tiene en cualquier equipo.
  if (ruta === "/cuenta/guardado") {
    const usuario = await quienLlama(req);
    if (!usuario) return responder(h, 401, { error: "Inicia sesión otra vez." });
    if (req.method === "GET") {
      const { data, error } = await base.rpc("fn_cuenta_guardado", { p_auth: usuario.id });
      if (error) return responder(h, 500, { error: FALLO });
      return responder(h, 200, data ?? { canasta: [], predeterminada: [], favoritos: [] });
    }
    if (req.method === "PUT") {
      const c = await req.json().catch(() => null);
      if (!c || typeof c !== "object" || Array.isArray(c)) return responder(h, 400, { error: "No se entendió lo que había que guardar." });
      const { data, error } = await base.rpc("fn_cuenta_guardar", { p_auth: usuario.id, p_datos: c });
      if (error) return responder(h, error.code === "22023" ? 400 : error.code === "42501" ? 401 : 500, { error: error.code === "22023" ? error.message : FALLO });
      return responder(h, 200, data);
    }
  }

  // RUTAS de /pedidos: tambien piden sesion. Todo lo hace la base en una
  // sola transaccion (FN_PEDIDOS_REGISTRAR y FN_PEDIDOS_DE, en
  // bd/BD_EL_TRADICIONAL.sql): precios, IVA, total, pago y factura. La API
  // solo dice quien llama; lo que mande la pagina sobre precios no cuenta.
  if (ruta === "/pedidos") {
    const usuario = await quienLlama(req);
    if (!usuario) return responder(h, 401, { error: "Inicia sesión otra vez." });

    // GET /pedidos -> los pedidos de quien llama, el mas nuevo primero.
    if (req.method === "GET") {
      const { data, error } = await base.rpc("fn_pedidos_de", { p_auth: usuario.id });
      if (error) return responder(h, 500, { error: error.message });
      return responder(h, 200, { pedidos: data });
    }

    // POST /pedidos -> registrar uno. 22023 es un error para el cliente
    // ("Ya no tenemos Palanqueta"); cualquier otro, un fallo de la base.
    if (req.method === "POST") {
      const pedido = await req.json().catch(() => null);
      if (!pedido || typeof pedido !== "object") return responder(h, 400, { error: "El pedido no llegó bien." });
      const { data, error } = await base.rpc("fn_pedidos_registrar", { p_auth: usuario.id, p_pedido: pedido });
      if (error) return responder(h, error.code === "22023" ? 400 : 500, { error: error.message });
      return responder(h, 201, data);
    }
  }

  // RUTAS de /admin: el panel de quien atiende el local. Piden sesion, y la
  // base mira ademas que el rol de la cuenta tenga el permiso de cada cosa
  // (FN_ADMIN_*, en bd/BD_EL_TRADICIONAL.sql): 42501 es "no tienes permiso"
  // (403) y 22023 un dato mal (400). Esconder el panel en la pagina no
  // protege nada; esto si.
  if (ruta.startsWith("/admin/")) {
    const usuario = await quienLlama(req);
    if (!usuario) return responder(h, 401, { error: "Inicia sesión otra vez." });

    const llamar = async (funcion: string, args: Record<string, unknown>, exito = 200) => {
      const { data, error } = await base.rpc(funcion, { p_auth: usuario.id, ...args });
      if (error) {
        const estado = error.code === "42501" ? 403 : error.code === "22023" ? 400 : 500;
        return responder(h, estado, { error: estado === 500 ? "Algo falló en el servidor." : error.message });
      }
      return responder(h, exito, data);
    };

    // GET /admin/yo -> el rol y los permisos de quien llama (403 si no tiene
    // fila activa en USUARIOS): lo que la pagina usa para enseñar el panel. Un
    // cliente tambien recibe 200, con los permisos de un cliente.
    if (req.method === "GET" && ruta === "/admin/yo") {
      const { data, error } = await base.rpc("fn_admin_yo", { p_auth: usuario.id });
      if (error) return responder(h, 500, { error: "Algo falló en el servidor." });
      if (!data) return responder(h, 403, { error: "No tienes permiso para esto." });
      return responder(h, 200, data);
    }
    if (req.method === "GET" && ruta === "/admin/pedidos") {
      const r = await llamar("fn_admin_pedidos", {});
      return r.ok ? responder(h, 200, { pedidos: await r.json() }) : r;
    }
    if (req.method === "GET" && ruta === "/admin/productos") {
      const r = await llamar("fn_admin_productos", {});
      return r.ok ? responder(h, 200, { productos: await r.json() }) : r;
    }
    if (req.method === "GET" && ruta === "/admin/resumen") return llamar("fn_admin_resumen", {});

    // GET /admin/inventario -> existencias, lotes por caducar y producto
    // producido contra vendido; los costos solo para quien tiene reportes.ver.
    if (req.method === "GET" && ruta === "/admin/inventario") return llamar("fn_admin_inventario", {});
    // GET /admin/inventario/MAT001 -> los movimientos (kardex) de ese material.
    const kardex = ruta.match(/^\/admin\/inventario\/(MAT\d{3})$/);
    if (req.method === "GET" && kardex) {
      const r = await llamar("fn_admin_kardex", { p_material: kardex[1] });
      return r.ok ? responder(h, 200, { movimientos: await r.json() }) : r;
    }

    // COMPRAS (compras.aprobar, solo el Administrador). Sin DELETE: quitar lo
    // que vende un proveedor es un POST a /quitar.
    // GET /admin/proveedores -> { proveedores, cantones, materiales }
    if (req.method === "GET" && ruta === "/admin/proveedores") return llamar("fn_admin_proveedores", {});
    // POST /admin/proveedores { tipo, identificacion, razonSocial, correo, telefono?, celular?, direccion, canton }
    if (req.method === "POST" && ruta === "/admin/proveedores") {
      const c = await req.json().catch(() => null);
      if (!c || typeof c !== "object" || Array.isArray(c)) return responder(h, 400, { error: "Faltan los datos del proveedor." });
      return llamar("fn_admin_proveedor_crear", { p_datos: c }, 201);
    }
    // PUT /admin/proveedores/PVD0000001 { activo } -> activa o desactiva.
    // PUT /admin/proveedores/PVD0000001 { diasCredito } -> sus condiciones de pago (0 = contado).
    const proveedor = ruta.match(/^\/admin\/proveedores\/(PVD\d{7})$/);
    if (req.method === "PUT" && proveedor) {
      const c = await req.json().catch(() => null);
      // { razonSocial?, correo?, telefono?, celular?, direccion?, canton? } -> sus datos de contacto.
      if (c && typeof c === "object" && ["razonSocial", "correo", "telefono", "celular", "direccion", "canton"].some((k) => k in c)) {
        return llamar("fn_admin_proveedor_editar", { p_proveedor: proveedor[1], p_datos: c });
      }
      if (Number.isInteger(c?.diasCredito) && c?.activo === undefined) {
        return llamar("fn_admin_proveedor_condiciones", { p_proveedor: proveedor[1], p_dias: c.diasCredito });
      }
      if (typeof c?.activo !== "boolean") return responder(h, 400, { error: "Falta si el proveedor está activo." });
      return llamar("fn_admin_proveedor_activo", { p_proveedor: proveedor[1], p_activo: c.activo });
    }
    // PUT /admin/proveedores/PVD0000001/materiales/MAT001 { precio, dias } -> lo que vende.
    const vende = ruta.match(/^\/admin\/proveedores\/(PVD\d{7})\/materiales\/(MAT\d{3})(\/quitar)?$/);
    if (req.method === "PUT" && vende && !vende[3]) {
      const c = await req.json().catch(() => null);
      if (typeof c?.precio !== "number" || !Number.isInteger(c?.dias)) return responder(h, 400, { error: "Faltan el precio y los días de entrega." });
      return llamar("fn_admin_proveedor_material", { p_proveedor: vende[1], p_material: vende[2], p_precio: c.precio, p_dias: c.dias });
    }
    if (req.method === "POST" && vende && vende[3]) {
      return llamar("fn_admin_proveedor_quitar_material", { p_proveedor: vende[1], p_material: vende[2] });
    }

    // GET /admin/ordenes -> { ordenes } las ultimas 100, con sus lineas.
    if (req.method === "GET" && ruta === "/admin/ordenes") {
      const r = await llamar("fn_admin_ordenes", {});
      return r.ok ? responder(h, 200, { ordenes: await r.json() }) : r;
    }
    // POST /admin/ordenes { proveedor, entrega, observacion?, lineas: [{ material, cantidad }] }
    if (req.method === "POST" && ruta === "/admin/ordenes") {
      const c = await req.json().catch(() => null);
      if (!c || typeof c !== "object" || Array.isArray(c)) return responder(h, 400, { error: "Faltan los datos de la orden." });
      return llamar("fn_admin_orden_crear", { p_datos: c }, 201);
    }
    // PUT /admin/ordenes/OCO0000001 { estado: "Aprobada" | "Anulada" }
    const ordenCompra = ruta.match(/^\/admin\/ordenes\/(OCO\d{7})$/);
    if (req.method === "PUT" && ordenCompra) {
      const c = await req.json().catch(() => null);
      if (typeof c?.estado !== "string") return responder(h, 400, { error: "Falta el estado." });
      return llamar("fn_admin_orden_estado", { p_orden: ordenCompra[1], p_estado: c.estado });
    }

    // BODEGA (bodega.recibir: Administrador y Empleado).
    // GET /admin/recepciones -> { pendientes, recibidas }
    if (req.method === "GET" && ruta === "/admin/recepciones") return llamar("fn_admin_recepciones", {});
    // POST /admin/recepciones/RCP0000001 { lineas: [{ material, cantidad, caducidad? }], observacion?, esperarResto? }
    // Al recibir, la base hace el asiento y la orden de pago. Con esperarResto,
    // lo que no llegó queda en otra recepción pendiente.
    const recepcion = ruta.match(/^\/admin\/recepciones\/(RCP\d{7})(\/cancelar)?$/);
    if (req.method === "POST" && recepcion && !recepcion[2]) {
      const c = await req.json().catch(() => null);
      if (!Array.isArray(c?.lineas)) return responder(h, 400, { error: "Faltan las cantidades recibidas." });
      return llamar("fn_admin_recepcion_confirmar", {
        p_recepcion: recepcion[1], p_lineas: c.lineas, p_observacion: typeof c.observacion === "string" ? c.observacion : null,
        p_esperar: c.esperarResto === true,
      });
    }
    // POST /admin/recepciones/RCP0000001/cancelar { motivo } -> lo que falta ya no llega (compras.aprobar).
    if (req.method === "POST" && recepcion && recepcion[2]) {
      const c = await req.json().catch(() => null);
      if (typeof c?.motivo !== "string") return responder(h, 400, { error: "Falta por qué ya no llega." });
      return llamar("fn_admin_recepcion_cancelar", { p_recepcion: recepcion[1], p_motivo: c.motivo });
    }

    // PRODUCCION (produccion.registrar: Administrador y Empleado).
    // GET /admin/produccion -> { costos, ordenes, productos }
    if (req.method === "GET" && ruta === "/admin/produccion") return llamar("fn_admin_produccion", {});
    // POST /admin/produccion { producto, tamano, cantidad } -> registra la tanda ya hecha.
    if (req.method === "POST" && ruta === "/admin/produccion") {
      const c = await req.json().catch(() => null);
      if (typeof c?.producto !== "string" || typeof c?.tamano !== "string" || !Number.isInteger(c?.cantidad)) {
        return responder(h, 400, { error: "Faltan el producto, el tamaño y la cantidad." });
      }
      return llamar("fn_admin_produccion_registrar", { p_producto: c.producto, p_tamano: c.tamano, p_cantidad: c.cantidad }, 201);
    }

    // KARDEX con filtros (inventario.ver): GET /admin/kardex?desde=&hasta=&material=&tipo=&proveedor=&metodo=
    // -> { costos, total, movimientos (los 500 más recientes), capas, materiales, proveedores }
    if (req.method === "GET" && ruta === "/admin/kardex") {
      const q = new URL(req.url).searchParams;
      const filtros: Record<string, string> = {};
      for (const k of ["desde", "hasta", "material", "tipo", "proveedor", "metodo"]) {
        const v = q.get(k);
        if (v) filtros[k] = v.slice(0, 40);
      }
      return llamar("fn_admin_kardex_filtrar", { p_filtros: filtros });
    }

    // RECETAS (recetas.gestionar): GET /admin/recetas -> { productos, categorias, otras, materiales }
    if (req.method === "GET" && ruta === "/admin/recetas") return llamar("fn_admin_recetas", {});
    // PUT /admin/recetas/PRO001/TAM001 { lineas: [{ material, cantidad }] } -> reemplaza la receta.
    const receta = ruta.match(/^\/admin\/recetas\/(PRO\d{3})\/(TAM\d{3})$/);
    if (req.method === "PUT" && receta) {
      const c = await req.json().catch(() => null);
      if (!Array.isArray(c?.lineas)) return responder(h, 400, { error: "Faltan los materiales de la receta." });
      return llamar("fn_admin_receta_guardar", { p_producto: receta[1], p_tamano: receta[2], p_lineas: c.lineas });
    }

    // INSUMOS (materiales.gestionar): GET /admin/materiales -> { materiales, tipos, metodos, tarifas, unidades }
    if (req.method === "GET" && ruta === "/admin/materiales") return llamar("fn_admin_materiales", {});
    // POST /admin/materiales { nombre, tipo, metodo, iva, unidadCompra, unidadProduccion, factor?, perecible, diasVida?, minimo }
    if (req.method === "POST" && ruta === "/admin/materiales") {
      const c = await req.json().catch(() => null);
      if (!c || typeof c !== "object" || Array.isArray(c)) return responder(h, 400, { error: "Faltan los datos del material." });
      return llamar("fn_admin_material_guardar", { p_material: null, p_datos: c }, 201);
    }
    // POST /admin/materiales/metodo { tipo, metodo } -> el método para todo un tipo de material.
    if (req.method === "POST" && ruta === "/admin/materiales/metodo") {
      const c = await req.json().catch(() => null);
      if (typeof c?.tipo !== "string" || typeof c?.metodo !== "string") return responder(h, 400, { error: "Faltan el tipo y el método." });
      return llamar("fn_admin_metodo_por_tipo", { p_tipo: c.tipo, p_metodo: c.metodo });
    }
    // PUT /admin/materiales/MAT001 { ...lo mismo que al crear, activo }
    const material = ruta.match(/^\/admin\/materiales\/(MAT\d{3})$/);
    if (req.method === "PUT" && material) {
      const c = await req.json().catch(() => null);
      if (!c || typeof c !== "object" || Array.isArray(c)) return responder(h, 400, { error: "Faltan los datos del material." });
      return llamar("fn_admin_material_guardar", { p_material: material[1], p_datos: c });
    }
    // POST /admin/unidades { nombre, abreviatura, base: "g" | "ml" | "u", contenido }
    if (req.method === "POST" && ruta === "/admin/unidades") {
      const c = await req.json().catch(() => null);
      if (!c || typeof c !== "object" || Array.isArray(c)) return responder(h, 400, { error: "Faltan los datos de la unidad." });
      return llamar("fn_admin_unidad_crear", { p_datos: c }, 201);
    }

    // PAGOS a proveedores (pagos.registrar): GET /admin/pagos -> { ordenes, porPagar, vencido, cuentas }
    if (req.method === "GET" && ruta === "/admin/pagos") return llamar("fn_admin_pagos", {});
    // POST /admin/pagos/OPA0000001 { monto, cuenta, referencia? } -> un abono; devuelve la orden de pago.
    const ordenPago = ruta.match(/^\/admin\/pagos\/(OPA\d{7})$/);
    if (req.method === "POST" && ordenPago) {
      const c = await req.json().catch(() => null);
      if (!c || typeof c !== "object" || Array.isArray(c)) return responder(h, 400, { error: "Faltan los datos del pago." });
      return llamar("fn_admin_abono_crear", { p_orden: ordenPago[1], p_datos: c }, 201);
    }

    // AJUSTES de inventario (inventario.reportar para reportar; aprobar es de inventario.ajustar).
    // GET /admin/ajustes -> { costos, ajustes, lotes }
    if (req.method === "GET" && ruta === "/admin/ajustes") return llamar("fn_admin_ajustes", {});
    // POST /admin/ajustes { motivo, lineas: [{ lote, cantidad }] } (negativa si falta, positiva si sobra)
    if (req.method === "POST" && ruta === "/admin/ajustes") {
      const c = await req.json().catch(() => null);
      if (!c || typeof c !== "object" || Array.isArray(c)) return responder(h, 400, { error: "Faltan los datos del ajuste." });
      return llamar("fn_admin_ajuste_crear", { p_datos: c }, 201);
    }
    // PUT /admin/ajustes/AJU0000001 { estado: "Aprobado" | "Anulado" }
    const ajuste = ruta.match(/^\/admin\/ajustes\/(AJU\d{7})$/);
    if (req.method === "PUT" && ajuste) {
      const c = await req.json().catch(() => null);
      if (typeof c?.estado !== "string") return responder(h, 400, { error: "Falta el estado." });
      return llamar("fn_admin_ajuste_estado", { p_ajuste: ajuste[1], p_estado: c.estado });
    }

    // EQUIPO (usuarios.gestionar, solo el Administrador).
    // GET /admin/equipo -> { empleados, cargos, cantones }
    if (req.method === "GET" && ruta === "/admin/equipo") return llamar("fn_admin_equipo", {});
    // POST /admin/equipo { cedula, primerNombre, ..., sueldo } -> da de alta a un empleado.
    if (req.method === "POST" && ruta === "/admin/equipo") {
      const c = await req.json().catch(() => null);
      if (!c || typeof c !== "object" || Array.isArray(c)) return responder(h, 400, { error: "Faltan los datos del empleado." });
      return llamar("fn_admin_empleado_crear", { p_datos: c }, 201);
    }
    const equipo = ruta.match(/^\/admin\/equipo\/(EMP\d{7})(\/cuenta(\/quitar)?)?$/);
    if (equipo) {
      const c = await req.json().catch(() => null);
      if (!c || typeof c !== "object" || Array.isArray(c)) return responder(h, 400, { error: "Faltan los datos." });
      // PUT /admin/equipo/EMP0000001 { cargo?, sueldo?, activo? }
      if (req.method === "PUT" && !equipo[2]) return llamar("fn_admin_empleado_editar", { p_empleado: equipo[1], p_datos: c });
      // PUT /admin/equipo/EMP0000001/cuenta { correo, rol } -> da acceso al panel.
      if (req.method === "PUT" && equipo[2] === "/cuenta") {
        if (typeof c.correo !== "string" || typeof c.rol !== "string") return responder(h, 400, { error: "Faltan el correo y el rol." });
        return llamar("fn_admin_empleado_cuenta", { p_empleado: equipo[1], p_correo: c.correo, p_rol: c.rol });
      }
      // POST /admin/equipo/EMP0000001/cuenta/quitar { correo } -> le quita el acceso.
      if (req.method === "POST" && equipo[3]) {
        if (typeof c.correo !== "string") return responder(h, 400, { error: "Falta el correo." });
        return llamar("fn_admin_empleado_quitar_cuenta", { p_empleado: equipo[1], p_correo: c.correo });
      }
    }

    // CONTABILIDAD (contabilidad.aprobar, solo el Administrador).
    // GET /admin/contabilidad -> { asientos, porAprobar, saldos }
    if (req.method === "GET" && ruta === "/admin/contabilidad") return llamar("fn_admin_contabilidad", {});
    // PUT /admin/contabilidad/ASI0000001 { estado: "Aprobado" | "Anulado" }
    const asiento = ruta.match(/^\/admin\/contabilidad\/(ASI\d{7})$/);
    if (req.method === "PUT" && asiento) {
      const c = await req.json().catch(() => null);
      if (typeof c?.estado !== "string") return responder(h, 400, { error: "Falta el estado." });
      return llamar("fn_admin_asiento_estado", { p_asiento: asiento[1], p_estado: c.estado });
    }

    // NOMINA (nomina.aprobar, solo el Administrador).
    // GET /admin/nomina -> { nominas, empleados, conceptos }
    if (req.method === "GET" && ruta === "/admin/nomina") return llamar("fn_admin_nominas", {});
    // POST /admin/nomina { empleado, anio, mes } -> abre el rol de ese empleado en ese mes.
    if (req.method === "POST" && ruta === "/admin/nomina") {
      const c = await req.json().catch(() => null);
      if (typeof c?.empleado !== "string" || !Number.isInteger(c.anio) || !Number.isInteger(c.mes)) return responder(h, 400, { error: "Faltan el empleado y el mes." });
      return llamar("fn_admin_nomina_crear", { p_empleado: c.empleado, p_anio: c.anio, p_mes: c.mes }, 201);
    }
    const nomina = ruta.match(/^\/admin\/nomina\/(NOM\d{7})(\/lineas(\/quitar)?)?$/);
    if (nomina) {
      const c = await req.json().catch(() => null);
      if (!c || typeof c !== "object" || Array.isArray(c)) return responder(h, 400, { error: "Faltan los datos." });
      // PUT /admin/nomina/NOM0000001 { estado: "Aprobado" | "Anulado" }
      if (req.method === "PUT" && !nomina[2]) {
        if (typeof c.estado !== "string") return responder(h, 400, { error: "Falta el estado." });
        return llamar("fn_admin_nomina_estado", { p_nomina: nomina[1], p_estado: c.estado });
      }
      // PUT /admin/nomina/NOM0000001/lineas { concepto, cantidad, valor } -> agrega o cambia una linea.
      if (req.method === "PUT" && nomina[2] === "/lineas") {
        if (typeof c.concepto !== "string" || typeof c.cantidad !== "number" || typeof c.valor !== "number") return responder(h, 400, { error: "Faltan el concepto, la cantidad y el valor." });
        return llamar("fn_admin_nomina_linea", { p_nomina: nomina[1], p_concepto: c.concepto, p_cantidad: c.cantidad, p_valor: c.valor });
      }
      // POST /admin/nomina/NOM0000001/lineas/quitar { concepto }
      if (req.method === "POST" && nomina[3]) {
        if (typeof c.concepto !== "string") return responder(h, 400, { error: "Falta el concepto." });
        return llamar("fn_admin_nomina_quitar_linea", { p_nomina: nomina[1], p_concepto: c.concepto });
      }
    }

    // FACTURAS y CLIENTES (facturas.anular, solo el Administrador).
    // GET /admin/facturas -> { facturas, clientes }
    if (req.method === "GET" && ruta === "/admin/facturas") return llamar("fn_admin_facturas", {});
    // POST /admin/facturas/FAC0000001/anular { motivo } -> anula la factura (crea el asiento contrario).
    const factura = ruta.match(/^\/admin\/facturas\/(FAC\d{7})\/anular$/);
    if (req.method === "POST" && factura) {
      const c = await req.json().catch(() => null);
      // El panel React (sin cambios de interfaz) no manda motivo: sin la clave
      // se guarda uno fijo. Si viene "motivo", tiene que estar escrito.
      const motivo = c && "motivo" in c ? (typeof c.motivo === "string" ? c.motivo : "") : "Anulada desde el panel anterior, sin motivo escrito.";
      return llamar("fn_admin_factura_anular", { p_factura: factura[1], p_motivo: motivo });
    }

    // POST /admin/productos/PRO001/TAM001/ajuste { cantidad, motivo } -> ajusta la existencia
    // (pan dañado, conteo); nunca la deja bajo 0.
    const ajusteProducto = ruta.match(/^\/admin\/productos\/(PRO\d{3})\/(TAM\d{3})\/ajuste$/);
    if (req.method === "POST" && ajusteProducto) {
      const c = await req.json().catch(() => null);
      if (!Number.isInteger(c?.cantidad) || typeof c?.motivo !== "string") return responder(h, 400, { error: "Faltan la cantidad y el motivo." });
      return llamar("fn_admin_producto_ajustar", {
        p_producto: ajusteProducto[1], p_tamano: ajusteProducto[2], p_cantidad: c.cantidad, p_motivo: c.motivo,
      }, 201);
    }

    // PUT /admin/pedidos/ET-XXXX { estado } -> pasa el pedido a ese estado.
    const pedido = ruta.match(/^\/admin\/pedidos\/(ET-[A-Z0-9]{4})$/);
    if (req.method === "PUT" && pedido) {
      const cuerpo = await req.json().catch(() => null);
      if (typeof cuerpo?.estado !== "string") return responder(h, 400, { error: "Falta el estado." });
      return llamar("fn_admin_pedido_estado", { p_numero: pedido[1], p_estado: cuerpo.estado });
    }

    // PUT /admin/productos/PRO001 { disponible, destacado, precios } -> guarda
    // lo que cambio (precios: { TAM001: 1.25 }, solo los que cambiaron).
    const producto = ruta.match(/^\/admin\/productos\/(PRO\d{3})$/);
    if (req.method === "PUT" && producto) {
      const c = await req.json().catch(() => null);
      if (typeof c?.disponible !== "boolean" || typeof c?.destacado !== "boolean") {
        return responder(h, 400, { error: "Faltan los datos del producto." });
      }
      const precios = c.precios && typeof c.precios === "object" && !Array.isArray(c.precios) ? c.precios : {};
      return llamar("fn_admin_producto_guardar", {
        p_codigo: producto[1], p_disponible: c.disponible, p_destacado: c.destacado, p_precios: precios,
      });
    }
  }

  // Cualquier otra ruta: no existe
  return responder(h, 404, { error: "Ruta no encontrada" });
});
