import { ApiClientError } from '@/lib/api-client';
import { AppMessages } from '@/i18n/dictionaries';
import { Role } from '@/types';

const ROLE_MISMATCH_REGEX =
  /^Access denied:\s*required role\s*\(([^)]+)\),\s*but current user has role\s*\(([^)]+)\)/i;

const NO_ROLE_REGEX = /^Access denied:\s*no user role found/i;

const VALID_ROLES = new Set<string>(['BUYER', 'OWNER', 'AGENT', 'ADMIN']);

function translateRoleToken(rawRole: string, dict: AppMessages): string {
  const normalized = rawRole.trim().toUpperCase();
  if (VALID_ROLES.has(normalized)) {
    return dict.Navbar.roles[normalized as Role];
  }
  return rawRole.trim();
}

/**
 * Translates backend API errors (especially NestJS RolesGuard 403 Access Denied messages)
 * into the active frontend locale (VI / EN) using the i18n dictionary.
 */
export function localizeApiError(
  err: unknown,
  dict: AppMessages,
  fallbackMessage?: string,
): string {
  const rawMessage = err instanceof Error ? err.message.trim() : '';
  const statusCode = err instanceof ApiClientError ? err.statusCode : undefined;

  if (rawMessage) {
    const roleMismatch = rawMessage.match(ROLE_MISMATCH_REGEX);
    if (roleMismatch) {
      const requiredRoles = roleMismatch[1]
        .split(',')
        .map((r) => translateRoleToken(r, dict))
        .join(', ');
      const currentRole = translateRoleToken(roleMismatch[2], dict);

      return dict.Errors.accessDeniedRoleMismatch
        .replace('{requiredRoles}', requiredRoles)
        .replace('{currentRole}', currentRole);
    }

    if (NO_ROLE_REGEX.test(rawMessage)) {
      return dict.Errors.accessDeniedNoRole;
    }

    if (
      statusCode === 403 &&
      (/^access denied/i.test(rawMessage) || /^forbidden/i.test(rawMessage))
    ) {
      return dict.Errors.accessDeniedGeneric;
    }

    if (statusCode === 401 && /^unauthorized$/i.test(rawMessage)) {
      return dict.Errors.unauthorized;
    }

    return rawMessage;
  }

  if (statusCode === 403) {
    return dict.Errors.accessDeniedGeneric;
  }

  if (statusCode === 401) {
    return dict.Errors.unauthorized;
  }

  return fallbackMessage || dict.Errors.accessDeniedGeneric;
}
