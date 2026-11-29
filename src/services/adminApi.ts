import { auth } from './firebase';

export async function callAdminApi<T = { ok: boolean }>(
  action: string,
  payload: Record<string, unknown>
): Promise<T> {
  const user = auth?.currentUser;
  if (!user) {
    throw new Error('Authentication required.');
  }
  const token = await user.getIdToken();
  const res = await fetch('/api/admin', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ action, ...payload }),
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error || `Admin API request failed (${res.status}).`);
  }
  return data;
}
