import { ConfigService } from '@nestjs/config';

export interface ProxyRouteConfig {
  /** URL path prefix matched by the gateway */
  prefix: string;
  /** Human-readable downstream service name */
  serviceName: string;
  /** Downstream service base URL */
  targetUrl: string;
}

/**
 * Modular route table for downstream microservices.
 * Add new services (Job, Interview, Notification, Talent) here.
 */
export function getProxyRoutes(configService: ConfigService): ProxyRouteConfig[] {
  const identityServiceUrl =
    configService.get<string>('IDENTITY_SERVICE_URL') || 'http://localhost:3001';
  const organizationServiceUrl =
    configService.get<string>('ORGANIZATION_SERVICE_URL') || 'http://localhost:3002';

  return [
    {
      prefix: '/api/v1/auth',
      serviceName: 'identity-service',
      targetUrl: identityServiceUrl,
    },
    {
      prefix: '/api/v1/organizations',
      serviceName: 'organization-service',
      targetUrl: organizationServiceUrl,
    },
    {
      prefix: '/api/v1/admin',
      serviceName: 'organization-service',
      targetUrl: organizationServiceUrl,
    },
  ];
}
