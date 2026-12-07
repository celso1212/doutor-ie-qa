import { APIRequestContext, APIResponse } from '@playwright/test';
import { randomSession, validRevision } from './data';

/** Headers com sessão isolada (favoritos e revisões ficam separados por X-Session-Id). */
export const sessionHeaders = (id = randomSession()) => ({ 'X-Session-Id': id });

export async function postRevision(
  request: APIRequestContext,
  headers: Record<string, string>,
  body: Record<string, unknown>,
  vehicleId = 1,
): Promise<APIResponse> {
  return request.post(`vehicles/${vehicleId}/revisions`, { headers, data: body });
}

export async function createCompleted(
  request: APIRequestContext,
  headers: Record<string, string>,
  overrides: Record<string, unknown> = {},
) {
  const res = await postRevision(request, headers, validRevision(overrides));
  return { res, body: await res.json().catch(() => ({})) };
}

export async function createDraft(
  request: APIRequestContext,
  headers: Record<string, string>,
  overrides: Record<string, unknown> = {},
) {
  const res = await postRevision(request, headers, { status: 'draft', ...overrides });
  return { res, body: await res.json().catch(() => ({})) };
}

/** Verdadeiro para qualquer erro de validação/regra (4xx). 5xx nunca é aceitável. */
export const isClientError = (status: number) => status >= 400 && status < 500;
