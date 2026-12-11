import { auth } from '../firebase';
const configuredBase = import.meta.env.VITE_API_URL;
// In local Vite development, use the same-origin proxy configured in vite.config.js.
// This avoids requiring a separately running Node service or permissive production CORS.
const base = (configuredBase || (import.meta.env.DEV ? '/api' : '')).replace(/\/$/, '');
const pendingRequests = new Map();

export function api(path, options = {}) {
  const method = options.method || 'GET';
  const dedupeSafe = method === 'GET' || (method === 'POST' && path === '/users/sync');
  const requestKey = dedupeSafe ? `${method}:${path}:${JSON.stringify(options.body ?? null)}` : null;
  if (requestKey && pendingRequests.has(requestKey)) return pendingRequests.get(requestKey);

  const request = performApiRequest(path, options);
  if (requestKey) {
    pendingRequests.set(requestKey, request);
    request.then(
      () => pendingRequests.delete(requestKey),
      () => pendingRequests.delete(requestKey),
    );
  }
  return request;
}

async function performApiRequest(path, { method = 'GET', body, formData = false } = {}) {
  if (!base) throw new Error('The production API URL is not configured. Set VITE_API_URL to the deployed Node API ending in /api.');
  const token = await auth.currentUser?.getIdToken();
  // Render's free Node/NLP services may both need to wake after idle. Give
  // resume parsing time for both cold starts while keeping ordinary API calls
  // bounded to a shorter window.
  const timeoutMs = path === '/resumes/parse' ? 180000 : 60000;
  let response;
  try {
    response = await fetch(`${base}${path}`, {
      method,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body && !formData ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? (formData ? body : JSON.stringify(body)) : undefined,
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    if (error.name === 'TimeoutError' || error.name === 'AbortError') {
      const seconds = Math.round(timeoutMs / 1000);
      throw new Error(`The platform API did not respond within ${seconds} seconds. Render services can take longer to wake after being idle; retry once, then check the API deployment and VITE_API_URL.`, { cause: error });
    }
    throw new Error('Could not reach the platform API. Check the API deployment and VITE_API_URL, then try again.', { cause: error });
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || `Request failed (${response.status})`);
    error.status = response.status;
    throw error;
  }
  return data;
}

export async function downloadFile(path) {
  if (!base) throw new Error('The production API URL is not configured.');
  const token = await auth.currentUser?.getIdToken();
  const response = await fetch(`${base}${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    const error = new Error(data.error || `Download failed (${response.status})`);
    error.status = response.status;
    throw error;
  }
  const disposition = response.headers.get('content-disposition') || '';
  const encodedName = disposition.match(/filename="([^"]+)"/i)?.[1];
  const filename = encodedName ? decodeURIComponent(encodedName) : 'resume';
  const url = URL.createObjectURL(await response.blob());
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
