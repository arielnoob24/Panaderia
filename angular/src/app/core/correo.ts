// ---- El correo del comprobante (EmailJS) ---------------------------------------
// Como frontend/src/servicios/mail.js: el sitio no tiene servidor de correo,
// así que el comprobante sale por EmailJS, que se deja llamar desde el
// navegador. Las tres claves son PÚBLICAS por diseño (viajan al navegador de
// cualquiera, igual que en el sitio React): lo que impide que otro las gaste
// es la lista de dominios permitidos del panel de EmailJS.
const BUZON = {
  servicio: 'service_u77o0ad',
  plantilla: 'template_76qhpup',
  clave: '-ftq8owbv8TlMmxV8',
};

export const buzonListo = (): boolean => Boolean(BUZON.servicio && BUZON.plantilla && BUZON.clave);

/** true si salió. Nunca lanza: sin red o sin cuota, false. */
export async function enviarCorreo(para: string, nombre: string, asunto: string, cuerpo: string): Promise<boolean> {
  if (!buzonListo()) return false;
  try {
    const r = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service_id: BUZON.servicio,
        template_id: BUZON.plantilla,
        user_id: BUZON.clave,
        template_params: { a_correo: para, a_nombre: nombre, asunto, cuerpo },
      }),
    });
    return r.ok;
  } catch {
    return false;
  }
}
