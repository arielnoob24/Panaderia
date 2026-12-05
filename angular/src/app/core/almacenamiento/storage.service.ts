import { Injectable, inject } from '@angular/core';
import { ALMACEN_CLAVES } from './almacen-claves';

// ---- StorageService: lo único que toca el almacenamiento del navegador ----
//
// sessionStorage, CIFRADO (guardarSeguro / leerSeguro): credenciales de la
// API, como el JWT. AES-GCM de 256 bits con Web Crypto, IV aleatorio de 12
// bytes en cada escritura. Se guarda "v1.<iv>.<cifrado>" (base64url). El
// nombre de la entrada va como dato adicional autenticado (AAD): un valor
// cifrado copiado a otra entrada no se descifra.
//
// localStorage, SIN cifrar (leer / guardar): solo datos no sensibles
// (canasta, preferencias, último filtro).
//
// Todo con try/catch: sin almacenamiento (ventana privada, cuota llena) la
// página sigue funcionando; lo que no se pudo leer cuenta como que no existe.
//
// Límite honesto: esto impide leer el token a simple vista (DevTools, una
// copia del perfil del navegador), pero NO protege contra XSS. Un script que
// corra en esta página puede pedir el descifrado igual que este código,
// aunque no pueda exportar la clave. Las defensas contra XSS son otras: JWT
// de 1 hora, nada de innerHTML ni bypassSecurityTrust*, y la CSP.

const PREFIJO_SEGURO = 'et.seguro.';
const VERSION = 'v1';
const LARGO_IV = 12;

const codificar = new TextEncoder();
const decodificar = new TextDecoder();

function aBase64Url(bytes: Uint8Array): string {
  let binario = '';
  for (const b of bytes) binario += String.fromCharCode(b);
  return btoa(binario).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function deBase64Url(texto: string): Uint8Array<ArrayBuffer> {
  if (!/^[A-Za-z0-9_-]+$/.test(texto)) throw new Error('base64url no válido');
  const binario = atob(texto.replace(/-/g, '+').replace(/_/g, '/'));
  const bytes = new Uint8Array(new ArrayBuffer(binario.length));
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
  return bytes;
}

@Injectable({ providedIn: 'root' })
export class StorageService {
  private readonly claves = inject(ALMACEN_CLAVES);

  // La clave, una vez encontrada o creada, se queda en memoria: así no se
  // abre IndexedDB en cada lectura, y si IndexedDB no funciona la sesión
  // vive igual hasta que se recargue la página.
  private claveEnMemoria: CryptoKey | null = null;
  private busqueda: Promise<CryptoKey | null> | null = null;
  private creacion: Promise<CryptoKey> | null = null;

  // ---- sessionStorage cifrado ---------------------------------------------

  /** Cifra y guarda. false si no se pudo (sin Web Crypto o sin sessionStorage). */
  async guardarSeguro(nombre: string, texto: string): Promise<boolean> {
    try {
      const clave = await this.clave(true);
      if (!clave) return false;
      const iv = crypto.getRandomValues(new Uint8Array(new ArrayBuffer(LARGO_IV)));
      const cifrado = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv, additionalData: this.aad(nombre) },
        clave,
        codificar.encode(texto),
      );
      sessionStorage.setItem(PREFIJO_SEGURO + nombre, `${VERSION}.${aBase64Url(iv)}.${aBase64Url(new Uint8Array(cifrado))}`);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Lee y descifra. null si no hay nada, si falta la clave o si el descifrado
   * falla (valor alterado, de otra clave o de otra entrada); en esos casos el
   * valor se borra.
   */
  async leerSeguro(nombre: string): Promise<string | null> {
    let guardado: string | null;
    try {
      guardado = sessionStorage.getItem(PREFIJO_SEGURO + nombre);
    } catch {
      return null;
    }
    if (guardado === null) return null;
    try {
      const partes = guardado.split('.');
      if (partes.length !== 3 || partes[0] !== VERSION) throw new Error('formato desconocido');
      const iv = deBase64Url(partes[1]);
      if (iv.length !== LARGO_IV) throw new Error('IV no válido');
      const clave = await this.clave(false);
      if (!clave) throw new Error('sin clave');
      const plano = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv, additionalData: this.aad(nombre) },
        clave,
        deBase64Url(partes[2]),
      );
      return decodificar.decode(plano);
    } catch {
      this.borrarSeguro(nombre);
      return null;
    }
  }

  /** Borra un valor cifrado (la clave se queda para los demás). */
  borrarSeguro(nombre: string): void {
    try {
      sessionStorage.removeItem(PREFIJO_SEGURO + nombre);
    } catch {
      // sin sessionStorage no hay nada que borrar
    }
  }

  /** Cerrar sesión: borra todos los valores cifrados y la clave de IndexedDB. */
  async vaciarSeguro(): Promise<void> {
    try {
      const nombres: string[] = [];
      for (let i = 0; i < sessionStorage.length; i++) {
        const k = sessionStorage.key(i);
        if (k?.startsWith(PREFIJO_SEGURO)) nombres.push(k);
      }
      nombres.forEach((k) => sessionStorage.removeItem(k));
    } catch {
      // sin sessionStorage no hay nada que borrar
    }
    this.claveEnMemoria = null;
    this.busqueda = null;
    this.creacion = null;
    try {
      await this.claves.borrar();
    } catch {
      // sin IndexedDB la clave solo vivía en memoria, y ya se olvidó
    }
  }

  // ---- localStorage, sin cifrar: solo datos no sensibles ------------------

  leer<T>(nombre: string): T | null {
    try {
      const texto = localStorage.getItem(nombre);
      return texto === null ? null : (JSON.parse(texto) as T);
    } catch {
      return null;
    }
  }

  guardar(nombre: string, valor: unknown): boolean {
    try {
      localStorage.setItem(nombre, JSON.stringify(valor));
      return true;
    } catch {
      return false;
    }
  }

  borrar(nombre: string): void {
    try {
      localStorage.removeItem(nombre);
    } catch {
      // sin localStorage no hay nada que borrar
    }
  }

  // ---- sessionStorage, sin cifrar: lo que se recuerda solo en esta pestaña --
  // (el orden y los filtros de la tienda, como en el sitio React).

  leerPestana<T>(nombre: string): T | null {
    try {
      const texto = sessionStorage.getItem(nombre);
      return texto === null ? null : (JSON.parse(texto) as T);
    } catch {
      return null;
    }
  }

  guardarPestana(nombre: string, valor: unknown): boolean {
    try {
      sessionStorage.setItem(nombre, JSON.stringify(valor));
      return true;
    } catch {
      return false;
    }
  }

  // ---- la clave -------------------------------------------------------------

  private aad(nombre: string): Uint8Array<ArrayBuffer> {
    return codificar.encode(PREFIJO_SEGURO + nombre) as Uint8Array<ArrayBuffer>;
  }

  // Busca la clave en IndexedDB una sola vez; si no hay y se va a escribir,
  // crea una (también una sola vez, aunque lleguen dos escrituras juntas).
  private async clave(crear: boolean): Promise<CryptoKey | null> {
    if (this.claveEnMemoria) return this.claveEnMemoria;
    this.busqueda ??= this.claves.leer().catch(() => null);
    const encontrada = await this.busqueda;
    if (encontrada) return (this.claveEnMemoria = encontrada);
    if (!crear) {
      this.busqueda = null; // que la próxima lectura vuelva a mirar
      return null;
    }
    this.creacion ??= this.crearClave();
    return (this.claveEnMemoria = await this.creacion);
  }

  private async crearClave(): Promise<CryptoKey> {
    const clave = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    try {
      await this.claves.guardar(clave);
    } catch {
      // Sin IndexedDB: la clave vive solo en memoria y recargar pide entrar otra vez.
    }
    return clave;
  }
}
