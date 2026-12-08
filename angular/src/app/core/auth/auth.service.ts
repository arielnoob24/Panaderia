import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { NavigationStart, Router } from '@angular/router';
import { filter } from 'rxjs';
import { StorageService } from '../almacenamiento/storage.service';
import { FalloApi, SIN_RED, pedirApi } from '../api';
import {
  CADUCA_RECUPERAR, CADUCO_RECUPERAR, INTENTOS_RECUPERAR, REENVIO, SIN_CORREO_RECUPERAR, partirNombre, soloNueve,
} from '../cuenta/reglas-cuenta';
import { leerToken, tokenVigente } from './jwt';

// ---- La cuenta y la sesión ----------------------------------------------------
// El único que sabe si hay sesión. Habla con /auth/* de la API (login propio
// con JWT, sección 9 de MIGRACION_ANGULAR.md) y con /cuenta para los datos.
// Como frontend/src/estado/SesionProvider.jsx, con los mismos textos; la
// diferencia es que React habla con Supabase Auth y aquí todo pasa por la API.
//
// - El token va CIFRADO en sessionStorage (StorageService, AES-GCM). En
//   memoria vive en una signal, para que el interceptor y los guards lo lean
//   sin esperar.
// - Se carga al arrancar (provideAppInitializer en app.config.ts) y se mira
//   si venció al arrancar y en cada navegación.
// - Una copia de los datos de la última cuenta (sin token ni contraseña) se
//   queda en localStorage, como en React: así la hoja de "Inicia sesión para
//   pagar" ofrece entrar y no crear.
// - Entre pestañas (BroadcastChannel, solo el mismo sitio): una pestaña nueva
//   pregunta si otra tiene la sesión y la toma (la guarda cifrada en la suya);
//   entrar en una abre las demás que estaban fuera, y salir en una cierra
//   todas. Solo pregunta si este navegador ya tuvo una cuenta: quien nunca
//   entró no espera nada.

export interface Cuenta {
  nombre: string;
  correo: string;
  telefono: string;   // los 9 dígitos después del +593
  direccion: string;
  metodo: 'efectivo' | 'tarjeta';
}

// Una cuenta esperando su código, entre crear y verificar.
export interface Pendiente {
  nombre: string;
  correo: string;
  telefono: string;
  direccion: string;
  enviadoEn: number;
  // desde-entrar: se llegó al entrar sin verificar; el código salió al crearla.
  envio: 'enviado' | 'fallo' | 'desde-entrar';
}

// Recuperar la contraseña: el código se comprueba primero
// (/auth/recuperar/comprobar) y la API da un permiso de 10 minutos, que se
// guarda en memoria hasta escribir la clave nueva. listo = el código pasó.
export interface Recuperacion {
  correo: string;
  enviadoEn: number;
  intentos: number;
  listo: boolean;
  enCurso: boolean;
}

interface RespuestaToken { token: string; expira: number; roles: string[]; }

export type Entrada = { hecho: 'dentro'; nombre: string; direccion: string } | { aviso: string };
// La cuenta existe pero falta verificar el correo: la página ofrece el código.
export type SinVerificar = { sinVerificar: string; texto: string };

const CLAVE_CUENTA = 'eltradicional-cuenta';
const CLAVE_PENDIENTE = 'eltradicional-pendiente';
const CLAVE_ENVIO = 'eltradicional-envio-clave';
const TOKEN = 'token';
const CANAL = 'el-tradicional-sesion';
// Lo que espera una pestaña nueva a que otra le pase la sesión.
const ESPERA_PESTANA = 300;
// Las páginas con sesionGuard (cuenta.routes.ts, admin y confirmar).
const PIDE_SESION = /^\/(cuenta(\/(pedidos|favoritos|canasta|pago))?|admin(\/[^?#]*)?|confirmar)\/?([?#].*)?$/;

// Lo que se dicen las pestañas. El token viaja solo dentro del navegador.
type MensajeSesion = { tipo: 'pide' } | { tipo: 'tiene' | 'entro'; token: string } | { tipo: 'salio' };
const esMensaje = (m: unknown): m is MensajeSesion =>
  !!m && typeof m === 'object' && typeof (m as { tipo?: unknown }).tipo === 'string';

const CODIGO_MAL = 'Ese código no es el que enviamos o ya caducó. Míralo otra vez o pide otro.';

// Lo de localStorage lo puede tocar cualquiera: se revisa antes de usarlo.
function leerCopia(dato: unknown): Cuenta | null {
  if (!dato || typeof dato !== 'object') return null;
  const d = dato as Record<string, unknown>;
  if (!d['nombre'] || typeof d['correo'] !== 'string') return null;
  return {
    nombre: String(d['nombre']).slice(0, 120),
    correo: String(d['correo']).slice(0, 254),
    telefono: soloNueve(String(d['telefono'] || '')),
    direccion: String(d['direccion'] || '').slice(0, 80),
    metodo: d['metodo'] === 'tarjeta' ? 'tarjeta' : 'efectivo',
  };
}

const vigente = (r: Recuperacion | null, ahora: number) => !!r && ahora - r.enviadoEn <= CADUCA_RECUPERAR;

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly almacen = inject(StorageService);
  private readonly router = inject(Router);

  private readonly token = signal<string | null>(null);
  // Los datos de la cuenta abierta (null sin sesión).
  readonly cuenta = signal<Cuenta | null>(null);
  // Si en este navegador ya entró alguna cuenta, aunque ahora no haya sesión.
  readonly hayCuenta = signal(false);
  readonly pendiente = signal<Pendiente | null>(null);
  readonly recuperacion = signal<Recuperacion | null>(null);

  readonly dentro = computed(() => !!this.token() && !!this.cuenta());
  // Los roles que dice el token. Solo para la interfaz: la API vuelve a mirar.
  readonly roles = computed(() => leerToken(this.token())?.roles ?? []);
  readonly esPersonal = computed(() => this.roles().some((r) => r !== 'Cliente'));

  // El permiso que da la API al comprobar el código de recuperar, solo en
  // memoria (10 minutos).
  private permisoRecuperar = '';
  private envioClave = 0;
  private readonly canal: BroadcastChannel | null = typeof BroadcastChannel === 'function' ? new BroadcastChannel(CANAL) : null;

  constructor() {
    this.canal?.addEventListener('message', (e: MessageEvent) => { if (esMensaje(e.data)) void this.alOirOtraPestana(e.data); });
    // Al navegar se mira si el token venció (sección 4 de MIGRACION_ANGULAR.md).
    this.router.events.pipe(filter((e) => e instanceof NavigationStart)).subscribe(() => {
      if (this.token() && !tokenVigente(this.token())) void this.salir();
    });
  }

  /** El token para el interceptor, o null si no hay o ya venció. */
  tokenActual(): string | null {
    const t = this.token();
    return tokenVigente(t) ? t : null;
  }

  // ---- Al arrancar ----------------------------------------------------------
  // Lee el token cifrado y, si sigue vigente, los datos de la cuenta. Sin red
  // vale la copia local. Nunca falla: sin sesión se empieza fuera.
  async restaurar(): Promise<void> {
    const copia = leerCopia(this.almacen.leer(CLAVE_CUENTA));
    this.hayCuenta.set(!!copia);
    this.envioClave = Number(this.almacen.leerPestana(CLAVE_ENVIO)) || 0;
    let token = await this.almacen.leerSeguro(TOKEN);
    if (token && !tokenVigente(token)) {
      await this.almacen.vaciarSeguro();
      token = null;
    }
    // Una pestaña nueva no tiene nada guardado: si otra tiene la sesión, la toma.
    if (!token && copia) {
      token = await this.pedirAOtraPestana();
      if (token) await this.almacen.guardarSeguro(TOKEN, token);
    }
    if (!token) {
      this.pendiente.set(this.almacen.leerPestana<Pendiente>(CLAVE_PENDIENTE));
      return;
    }
    this.token.set(token);
    // Con la copia local la página arranca ya con la sesión, sin esperar a la
    // API: los datos frescos llegan detrás. Sin copia, se esperan.
    if (copia) {
      this.cuenta.set(copia);
      void this.refrescarCuenta(copia);
      return;
    }
    await this.refrescarCuenta(null);
  }

  // ---- Entre pestañas ---------------------------------------------------------
  private pedirAOtraPestana(): Promise<string | null> {
    const canal = this.canal;
    if (!canal) return Promise.resolve(null);
    return new Promise((listo) => {
      const oir = (e: MessageEvent) => {
        const m = e.data;
        if (esMensaje(m) && m.tipo === 'tiene' && typeof m.token === 'string' && tokenVigente(m.token)) fin(m.token);
      };
      const fin = (t: string | null) => {
        clearTimeout(reloj);
        canal.removeEventListener('message', oir);
        listo(t);
      };
      const reloj = setTimeout(() => fin(null), ESPERA_PESTANA);
      canal.addEventListener('message', oir);
      canal.postMessage({ tipo: 'pide' } satisfies MensajeSesion);
    });
  }

  private async alOirOtraPestana(m: MensajeSesion): Promise<void> {
    if (m.tipo === 'pide') {
      const t = this.tokenActual();
      if (t) this.canal?.postMessage({ tipo: 'tiene', token: t } satisfies MensajeSesion);
    } else if (m.tipo === 'salio') {
      if (!this.token()) return;
      await this.salir(false);
      // Una página que pide sesión (Mis datos, el panel…) no se queda a la vista.
      if (PIDE_SESION.test(this.router.url)) void this.router.navigateByUrl('/cuenta/entrar');
    } else if (m.tipo === 'entro' && !this.token() && typeof m.token === 'string' && tokenVigente(m.token)) {
      // Se entró en otra pestaña y esta estaba fuera: entra también.
      this.token.set(m.token);
      await this.almacen.guardarSeguro(TOKEN, m.token);
      this.hayCuenta.set(true);
      this.olvidarPendiente();
      await this.refrescarCuenta(leerCopia(this.almacen.leer(CLAVE_CUENTA)));
    }
  }

  private async refrescarCuenta(copia: Cuenta | null): Promise<void> {
    try {
      this.cuenta.set(await pedirApi<Cuenta>(this.http, '/cuenta'));
    } catch (e) {
      if ((e as FalloApi).estado === 0 && copia) this.cuenta.set(copia);
      else await this.salir();
    }
  }

  // ---- Entrar ------------------------------------------------------------------
  // Correo con forma de correo y una contraseña escrita (eso lo mira el
  // formulario). { campo, texto } si falla la clave, { aviso } si falla otra cosa.
  async entrar(correo: string, clave: string): Promise<Entrada | SinVerificar | { campo: 'clave'; texto: string }> {
    let r: RespuestaToken;
    try {
      r = await pedirApi<RespuestaToken>(this.http, '/auth/login', { metodo: 'POST', cuerpo: { correo, clave }, espera: 10000 });
    } catch (e) {
      const f = e as FalloApi;
      if (f.estado === 401) return { campo: 'clave', texto: f.message };
      // Sin verificar: queda esperando su código, como al crearla.
      if (f.estado === 403 && (f.datos as { sinVerificar?: boolean } | undefined)?.sinVerificar) {
        this.ponerPendiente({ nombre: '', correo, telefono: '', direccion: '', enviadoEn: 0, envio: 'desde-entrar' });
        return { sinVerificar: correo, texto: f.message };
      }
      return { aviso: f.estado ? f.message : SIN_RED };
    }
    return this.meter(r.token);
  }

  // Con el token nuevo: se guarda cifrado y se traen los datos de la cuenta.
  private async meter(token: string, datos?: Pendiente): Promise<Entrada> {
    this.token.set(token);
    await this.almacen.guardarSeguro(TOKEN, token);
    let cuenta: Cuenta;
    try {
      cuenta = await pedirApi<Cuenta>(this.http, '/cuenta');
      // La dirección que se dio al crear la cuenta (la API no la pide al registrar).
      if (datos?.direccion && !cuenta.direccion) {
        cuenta = await pedirApi<Cuenta>(this.http, '/cuenta', {
          metodo: 'PUT', cuerpo: { nombre: cuenta.nombre, telefono: cuenta.telefono, direccion: datos.direccion, metodo: cuenta.metodo },
        });
      }
    } catch (e) {
      const f = e as FalloApi;
      this.token.set(null);
      await this.almacen.vaciarSeguro();
      return { aviso: f.estado ? 'No pudimos leer tu cuenta. Inténtalo otra vez.' : SIN_RED };
    }
    this.cuenta.set(cuenta);
    this.hayCuenta.set(true);
    this.guardarCopia(cuenta);
    this.olvidarPendiente();
    this.recuperacion.set(null);
    this.permisoRecuperar = '';
    this.canal?.postMessage({ tipo: 'entro', token } satisfies MensajeSesion);
    return { hecho: 'dentro', nombre: cuenta.nombre, direccion: cuenta.direccion };
  }

  // ---- Crear la cuenta y verificar el correo ----------------------------------
  // Los datos ya revisados por el formulario. '' si toca verificar, o el aviso.
  async crear(d: { nombre: string; correo: string; telefono: string; direccion: string; clave: string }): Promise<string> {
    const { nombres, apellidos } = partirNombre(d.nombre);
    try {
      await pedirApi(this.http, '/auth/registro', {
        metodo: 'POST', espera: 10000,
        cuerpo: { correo: d.correo, clave: d.clave, nombres, apellidos, celular: `0${d.telefono}` },
      });
    } catch (e) {
      const f = e as FalloApi;
      return f.estado ? f.message : SIN_RED;
    }
    this.ponerPendiente({ nombre: d.nombre, correo: d.correo, telefono: d.telefono, direccion: d.direccion, enviadoEn: Date.now(), envio: 'enviado' });
    return '';
  }

  // El código escrito: '' si vale (y ya se está dentro), o el error.
  async verificar(codigo: string): Promise<string> {
    const p = this.pendiente();
    if (codigo.length !== 6) return 'El código tiene 6 cifras.';
    if (!p) return 'Vuelve a crear la cuenta: no hay ninguna esperando su código.';
    let r: RespuestaToken;
    try {
      r = await pedirApi<RespuestaToken>(this.http, '/auth/verificar', { metodo: 'POST', cuerpo: { correo: p.correo, codigo }, espera: 10000 });
    } catch (e) {
      const f = e as FalloApi;
      return f.estado === 400 ? CODIGO_MAL : f.estado ? f.message : SIN_RED;
    }
    const hecho = await this.meter(r.token, p);
    return 'aviso' in hecho ? hecho.aviso : '';
  }

  // Otro código: /auth/reenviar solo pide el correo, así que también sirve
  // después de recargar la página o al entrar con una cuenta sin verificar.
  async reenviar(): Promise<string> {
    const p = this.pendiente();
    if (!p) return '';
    let envio: Pendiente['envio'] = 'enviado';
    try {
      await pedirApi(this.http, '/auth/reenviar', { metodo: 'POST', espera: 10000, cuerpo: { correo: p.correo } });
    } catch (e) {
      const f = e as FalloApi;
      if (f.estado === 429) return f.message;
      envio = 'fallo';
    }
    this.ponerPendiente({ ...p, enviadoEn: Date.now(), envio });
    return '';
  }

  // ---- Mis datos ------------------------------------------------------------------
  // '' si se guardaron en la base, o el aviso.
  async editar(d: Omit<Cuenta, 'correo'>): Promise<string> {
    try {
      const cuenta = await pedirApi<Cuenta>(this.http, '/cuenta', { metodo: 'PUT', cuerpo: d });
      this.cuenta.set(cuenta);
      this.guardarCopia(cuenta);
      return '';
    } catch (e) {
      const f = e as FalloApi;
      if (f.estado === 401) return 'Tu sesión caducó. Vuelve a iniciar sesión para guardar.';
      return f.estado ? f.message : SIN_RED;
    }
  }

  // Se sale al momento, sin red también: se borran el token cifrado y su
  // clave. La copia de los datos se queda para ofrecer entrar otra vez. Las
  // demás pestañas salen también (avisar = false es cuando otra ya avisó).
  async salir(avisar = true): Promise<void> {
    const habia = !!this.token();
    this.token.set(null);
    this.cuenta.set(null);
    this.olvidarPendiente();
    this.recuperacion.set(null);
    await this.almacen.vaciarSeguro();
    if (avisar && habia) this.canal?.postMessage({ tipo: 'salio' } satisfies MensajeSesion);
  }

  // ---- Recuperar la contraseña ----------------------------------------------------
  private faltaParaOtro(): number {
    if (!this.envioClave) return 0;
    return Math.max(0, REENVIO - Math.floor((Date.now() - this.envioClave) / 1000));
  }

  private avisoEspera(s: number): string {
    return `Ya te enviamos un código hace poco. Espera ${s} s para pedir otro.`;
  }

  /** Si el código pasó de sus 10 minutos, se olvida. true si caducó. */
  caducoSiToca(): boolean {
    const r = this.recuperacion();
    if (!r || vigente(r, Date.now())) return false;
    this.recuperacion.set(null);
    return true;
  }

  private async mandarRecuperar(correo: string): Promise<boolean> {
    try {
      await pedirApi(this.http, '/auth/recuperar', { metodo: 'POST', cuerpo: { correo } });
    } catch {
      return false;
    }
    this.envioClave = Date.now();
    this.almacen.guardarPestana(CLAVE_ENVIO, this.envioClave);
    this.permisoRecuperar = '';
    this.recuperacion.set({ correo, enviadoEn: this.envioClave, intentos: 0, listo: false, enCurso: true });
    return true;
  }

  // El correo escrito. { aviso } o { hecho, reabierto }.
  async pedirRecuperar(correo: string): Promise<{ aviso: string } | { hecho: true; reabierto?: boolean }> {
    // Volver con "Cambiar el correo" al mismo correo: el código que ya salió
    // sigue valiendo, con los intentos que le queden.
    this.caducoSiToca();
    const r = this.recuperacion();
    if (r && r.correo.toLowerCase() === correo.toLowerCase()) {
      this.recuperacion.set({ ...r, enCurso: true });
      return { hecho: true, reabierto: true };
    }
    const falta = this.faltaParaOtro();
    if (falta) return { aviso: this.avisoEspera(falta) };
    return (await this.mandarRecuperar(correo)) ? { hecho: true } : { aviso: SIN_CORREO_RECUPERAR };
  }

  async reenviarRecuperar(): Promise<string> {
    const r = this.recuperacion();
    if (!r) return SIN_CORREO_RECUPERAR;
    const falta = this.faltaParaOtro();
    if (falta) return this.avisoEspera(falta);
    return (await this.mandarRecuperar(r.correo)) ? '' : SIN_CORREO_RECUPERAR;
  }

  // El código escrito: la API lo comprueba ahora (antes de pedir la clave
  // nueva) y da un permiso de 10 minutos. '' si se puede pasar a la clave.
  async comprobarRecuperar(codigo: string): Promise<string> {
    const r = this.recuperacion();
    if (!r) return 'Pide un código con "Enviar otro código".';
    if (!vigente(r, Date.now())) return 'El código caducó: dura 10 minutos. Pide otro con "Enviar otro código".';
    if (r.intentos >= INTENTOS_RECUPERAR) return 'Ya no quedan intentos con este código. Pide otro con "Enviar otro código".';
    if (!/^\d{6}$/.test(codigo)) return 'El código tiene 6 cifras.';
    try {
      const d = await pedirApi<{ permiso: string }>(this.http, '/auth/recuperar/comprobar', {
        metodo: 'POST', espera: 10000, cuerpo: { correo: r.correo, codigo },
      });
      this.permisoRecuperar = d.permiso;
    } catch (e) {
      const f = e as FalloApi;
      if (f.estado === 400 && f.message === CODIGO_MAL) {
        const quedan = INTENTOS_RECUPERAR - r.intentos - 1;
        this.recuperacion.set({ ...r, intentos: r.intentos + 1, listo: false });
        if (quedan <= 0) return 'Ese código no es el que enviamos y ya no quedan intentos. Pide otro con "Enviar otro código".';
        return `Ese código no es el que enviamos. ${quedan === 1 ? 'Te queda 1 intento' : `Te quedan ${quedan} intentos`}.`;
      }
      return f.estado ? f.message : SIN_RED;
    }
    this.recuperacion.set({ ...r, listo: true });
    return '';
  }

  // La contraseña nueva (ya revisada por el formulario), con el permiso.
  // { aviso, alCorreo } si la recuperación se acabó (o el permiso venció);
  // { aviso } si falla otra cosa; o la entrada hecha.
  async cambiarClave(clave: string): Promise<Entrada | { aviso: string; alCorreo?: boolean; alCodigo?: boolean }> {
    if (this.caducoSiToca()) return { aviso: CADUCO_RECUPERAR, alCorreo: true };
    const r = this.recuperacion();
    if (!r?.listo || !this.permisoRecuperar) return { aviso: 'Primero escribe el código que te enviamos.', alCorreo: true };
    let t: RespuestaToken;
    try {
      t = await pedirApi<RespuestaToken>(this.http, '/auth/recuperar/verificar', {
        metodo: 'POST', espera: 10000, cuerpo: { correo: r.correo, permiso: this.permisoRecuperar, claveNueva: clave },
      });
    } catch (e) {
      const f = e as FalloApi;
      // El permiso duró 10 minutos y se acabó: se vuelve a pedir un código.
      if (f.estado === 400 && /10 minutos/.test(f.message)) {
        this.permisoRecuperar = '';
        this.recuperacion.set(null);
        return { aviso: f.message, alCorreo: true };
      }
      return { aviso: f.estado ? f.message : SIN_RED };
    }
    return this.meter(t.token);
  }

  olvidarRecuperar(): void {
    const r = this.recuperacion();
    if (r) this.recuperacion.set({ ...r, enCurso: false, listo: false });
  }

  // ---- Lo guardado ---------------------------------------------------------------
  private guardarCopia(c: Cuenta): void {
    this.almacen.guardar(CLAVE_CUENTA, {
      nombre: c.nombre, correo: c.correo, telefono: c.telefono, direccion: c.direccion, metodo: c.metodo,
    });
  }

  // La cuenta que espera su código viaja entre páginas en sessionStorage,
  // sin la contraseña.
  private ponerPendiente(p: Pendiente): void {
    this.pendiente.set(p);
    this.almacen.guardarPestana(CLAVE_PENDIENTE, p);
  }

  private olvidarPendiente(): void {
    this.pendiente.set(null);
    this.almacen.borrarPestana(CLAVE_PENDIENTE);
  }
}
