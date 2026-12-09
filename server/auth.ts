import type { NextFunction, Request, Response } from 'express';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import firebaseConfig from '../firebase-applet-config.json' with { type: 'json' };

export interface AuthenticatedRequest extends Request {
  user?: { uid: string; email: string };
}

const firebaseKeys = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'),
);

export async function requireGoogleUser(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  const authorization = req.headers.authorization;
  if (!authorization?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Please sign in with your Google account to continue.' });
    return;
  }

  try {
    const projectId = firebaseConfig.projectId;
    const { payload } = await jwtVerify(authorization.slice(7).trim(), firebaseKeys, {
      algorithms: ['RS256'],
      audience: projectId,
      issuer: `https://securetoken.google.com/${projectId}`,
      requiredClaims: ['sub', 'iat', 'exp', 'auth_time'],
    });
    const provider = payload.firebase as { sign_in_provider?: unknown } | undefined;
    const nowSeconds = Math.floor(Date.now() / 1000);
    if (
      !payload.sub || payload.sub.length > 128 ||
      typeof payload.iat !== 'number' || payload.iat > nowSeconds ||
      typeof payload.auth_time !== 'number' || payload.auth_time > nowSeconds ||
      payload.email_verified !== true || typeof payload.email !== 'string' ||
      provider?.sign_in_provider !== 'google.com'
    ) {
      throw new Error('Invalid Google session');
    }
    req.user = { uid: payload.sub, email: payload.email };
    next();
  } catch {
    res.status(401).json({ error: 'Your Google session is invalid or expired. Please sign in again.' });
  }
}
