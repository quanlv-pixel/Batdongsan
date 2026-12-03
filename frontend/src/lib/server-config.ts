/**
 * Server-only backend URL resolver
 * Safe from client bundle leakage — always prefer BACKEND_API_URL (no NEXT_PUBLIC_ prefix)
 */
export function getBackendBaseUrl(): string {
  return (
    process.env.BACKEND_API_URL ||
    process.env.INTERNAL_API_BASE_URL ||
    process.env.NEXT_PUBLIC_API_BASE_URL ||
    'http://localhost:3001'
  );
}
