import { Logger } from '@nestjs/common';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { createProxyMiddleware } from 'http-proxy-middleware';
import type { ProxyRouteConfig } from './proxy.routes.js';

const logger = new Logger('ApiGatewayProxy');

export function createAccountStatusMiddleware(
  identityServiceUrl: string,
  timeoutMs = 5000,
): RequestHandler {
  const baseUrl = identityServiceUrl.replace(/\/+$/, '');

  return async (req: Request, res: Response, next: NextFunction) => {
    if (req.method === 'OPTIONS') {
      return next();
    }

    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next();
    }

    try {
      const response = await fetch(`${baseUrl}/api/v1/auth/me`, {
        method: 'GET',
        headers: {
          Authorization: authHeader,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (response.ok) {
        return next();
      }

      if (response.status === 401 || response.status === 403) {
        let body: { code?: string; message?: string } | null = null;
        try {
          body = (await response.json()) as { code?: string; message?: string };
        } catch {
          body = null;
        }

        if (body?.code === 'ACCOUNT_DEACTIVATED') {
          return res.status(401).json({
            statusCode: 401,
            code: 'ACCOUNT_DEACTIVATED',
            message:
              body.message ??
              'Your account has been deactivated by the platform administrator. Please contact support for assistance.',
          });
        }

        return res.status(response.status).json({
          statusCode: response.status,
          message: body?.message ?? 'Unauthorized',
        });
      }

      logger.error(
        `Identity Service returned unexpected status ${response.status} during account validation`,
      );
      return res.status(503).json({
        statusCode: 503,
        error: 'Service Unavailable',
        message: 'Unable to verify account status',
      });
    } catch (err) {
      logger.error(
        `Identity Service account validation failed: ${err instanceof Error ? err.message : 'Unknown error'}`,
      );
      return res.status(503).json({
        statusCode: 503,
        error: 'Service Unavailable',
        message: 'Identity Service is unavailable',
      });
    }
  };
}

export function createServiceProxy(
  route: ProxyRouteConfig,
  timeoutMs: number,
): RequestHandler {
  return createProxyMiddleware<Request, Response>({
    target: route.targetUrl,
    changeOrigin: true,
    proxyTimeout: timeoutMs,
    timeout: timeoutMs,
    // Express strips the mount prefix from req.url; prepend it back so downstream receives the full path
    pathRewrite: (path) => `${route.prefix}${path === '/' ? '' : path}`,
    on: {
      proxyReq: (_proxyReq, req) => {
        logger.log(`Proxying ${req.method} ${route.prefix} -> ${route.serviceName}`);
      },
      proxyRes: (proxyRes) => {
        delete proxyRes.headers['access-control-allow-origin'];
        delete proxyRes.headers['access-control-allow-credentials'];
        delete proxyRes.headers['access-control-allow-methods'];
        delete proxyRes.headers['access-control-allow-headers'];
      },
      error: (err, req, res) => {
        logger.error(
          `Proxy error for ${req.method} ${route.prefix} -> ${route.serviceName}: ${err.message}`,
        );

        if ('headersSent' in res && !res.headersSent && 'status' in res) {
          res.status(502).json({
            statusCode: 502,
            error: 'Bad Gateway',
            message: `Downstream service (${route.serviceName}) is unavailable`,
          });
        }
      },
    },
  });
}
