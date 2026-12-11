const serviceHeaders = () => (process.env.NLP_API_KEY ? { 'x-api-key': process.env.NLP_API_KEY } : {});

export async function callNlp(path, options = {}) {
  const baseUrl = process.env.NLP_SERVICE_URL?.trim().replace(/\/+$/, '');
  if (!baseUrl) {
    throw Object.assign(
      new Error('Resume processing is not configured. Set NLP_SERVICE_URL on the backend to the deployed NLP service URL.'),
      { status: 503 },
    );
  }

  let response;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      ...options,
      headers: { ...serviceHeaders(), ...options.headers },
      // Allow the NLP service to wake from Render's free-tier idle state and
      // process the uploaded document after the Node API has also cold-started.
      signal: options.signal || AbortSignal.timeout(150000),
    });
  } catch (error) {
    const reason = error.name === 'TimeoutError'
      ? 'The resume processing service took too long to respond.'
      : 'The resume processing service is unreachable. Check NLP_SERVICE_URL and confirm the NLP service is running.';
    throw Object.assign(new Error(reason), { status: 503, cause: error });
  }

  let result;
  try {
    result = await response.json();
  } catch {
    throw Object.assign(new Error('The resume processing service returned an unreadable response.'), { status: 502 });
  }

  if (!response.ok) {
    const message = result.detail || result.error || 'The resume processing service rejected the request.';
    throw Object.assign(new Error(message), { status: response.status >= 500 ? 503 : response.status });
  }

  return result;
}
