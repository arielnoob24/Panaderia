import { leerToken, tokenVigente } from './jwt';

// Un token de prueba: cabecera y carga en base64url, sin firma real (la
// firma la mira la API, no la página).
const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const tokenDePrueba = (carga: object) => `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64(carga)}.firma`;

describe('jwt (leer el token)', () => {
  const ahora = Date.now();
  const exp = Math.floor(ahora / 1000) + 3600;

  it('lee el usuario, los roles y el vencimiento', () => {
    const t = tokenDePrueba({ sub: 'abc', usu: 'USU0000006', roles: ['Cliente', 7], exp });
    expect(leerToken(t)).toEqual(expect.objectContaining({ sub: 'abc', usu: 'USU0000006', roles: ['Cliente'], exp }));
  });

  it('lee tildes y eñes en la carga', () => {
    const t = tokenDePrueba({ sub: 'x', roles: ['Administrador'], exp, nombre: 'Peña Núñez' });
    expect(leerToken(t)?.roles).toEqual(['Administrador']);
  });

  it('no acepta basura ni un token sin sub o sin exp', () => {
    expect(leerToken(null)).toBeNull();
    expect(leerToken('no.es.jwt')).toBeNull();
    expect(leerToken(tokenDePrueba({ roles: [], exp }))).toBeNull();
    expect(leerToken(tokenDePrueba({ sub: 'x', roles: [] }))).toBeNull();
  });

  it('da por vencido el que caduca en menos de 10 s', () => {
    expect(tokenVigente(tokenDePrueba({ sub: 'x', roles: [], exp }), ahora)).toBe(true);
    expect(tokenVigente(tokenDePrueba({ sub: 'x', roles: [], exp: Math.floor(ahora / 1000) + 5 }), ahora)).toBe(false);
    expect(tokenVigente(tokenDePrueba({ sub: 'x', roles: [], exp: Math.floor(ahora / 1000) - 60 }), ahora)).toBe(false);
  });
});
