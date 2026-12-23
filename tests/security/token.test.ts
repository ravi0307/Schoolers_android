import {
  REFRESH_SKEW_MS,
  decodeJwtPayload,
  tokenNeedsRefresh,
} from '@/core/security/token';
import {makeJwt} from '../helpers/testUtils';

function jwtWithPayload(payload: Record<string, unknown>): string {
  const encode = (value: unknown) =>
    globalThis
      .btoa(JSON.stringify(value))
      .replace(/\+/g, '-')
      .split('/').join('_')
      .replace(/[=]+$/, '');
  return `${encode({alg: 'HS256', typ: 'JWT'})}.${encode(payload)}.signature`;
}

describe('JWT token helpers', () => {
  it('decodes the payload of a token', () => {
    const payload = decodeJwtPayload(makeJwt(600));
    expect(payload?.sub).toBe('1');
    expect(typeof payload?.exp).toBe('number');
  });

  it('returns null for malformed tokens', () => {
    expect(decodeJwtPayload('not-a-jwt')).toBeNull();
    expect(decodeJwtPayload('header.!!!.signature')).toBeNull();
    expect(decodeJwtPayload('a.eyJub3QiOiJqc29u.sig')).toBeNull();
  });

  it('treats missing tokens as needing refresh', () => {
    expect(tokenNeedsRefresh(null)).toBe(true);
    expect(tokenNeedsRefresh(undefined)).toBe(true);
    expect(tokenNeedsRefresh('')).toBe(true);
  });

  it('treats tokens without a numeric exp claim as needing refresh', () => {
    expect(tokenNeedsRefresh(jwtWithPayload({sub: '1'}))).toBe(true);
    expect(tokenNeedsRefresh(jwtWithPayload({exp: 'soon'}))).toBe(true);
  });

  it('keeps a token that is valid beyond the skew window', () => {
    expect(tokenNeedsRefresh(makeJwt(600))).toBe(false);
  });

  it('refreshes at the 30-second boundary and inside it', () => {
    const token = jwtWithPayload({exp: 2_000_000_000});
    const expMs = 2_000_000_000 * 1000;
    expect(tokenNeedsRefresh(token, expMs - REFRESH_SKEW_MS - 1)).toBe(false);
    expect(tokenNeedsRefresh(token, expMs - REFRESH_SKEW_MS)).toBe(true);
    expect(tokenNeedsRefresh(token, expMs - 1_000)).toBe(true);
    expect(tokenNeedsRefresh(token, expMs + 60_000)).toBe(true);
  });
});
