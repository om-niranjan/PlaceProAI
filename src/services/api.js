import { auth } from '../firebase';
const configuredBase = import.meta.env.VITE_API_URL;
const base = (configuredBase || (import.meta.env.DEV ? 'http://localhost:4000/api' : '')).replace(/\/$/, '');

export async function api(path, { method = 'GET', body, formData = false } = {}) {
  if (!base) throw new Error('The production API URL is not configured. Set VITE_API_URL to the deployed Node API ending in /api.');
  const token = await auth.currentUser?.getIdToken();
  const response = await fetch(`${base}${path}`, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body && !formData ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? (formData ? body : JSON.stringify(body)) : undefined,
  });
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
