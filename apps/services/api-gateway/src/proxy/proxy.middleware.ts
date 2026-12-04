import { Logger } from '@nestjs/common';
import type { Request, RequestHandler, Response } from 'express';
import { createProxyMiddleware } from 'http-proxy-middleware';
import type { ProxyRouteConfig } from './proxy.routes.js';

const logger = new Logger('ApiGatewayProxy');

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
