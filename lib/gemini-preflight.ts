// Server-only check that a Gemini API key and model can run a Live session, done
// before starting the agent. When Gemini rejects the key, Agora's agent still
// reports RUNNING but never speaks (the browser only sees a bare engine error code),
// so this turns that into a readable reason.

const GEMINI_API = 'https://generativelanguage.googleapis.com/v1beta';
const CACHE_MS = 10 * 60 * 1000;
const TIMEOUT_MS = 4000;

const cache = new Map<string, { problem: string | null; at: number }>();

/** Returns a human-readable problem, or null when the key and model look usable. */
export async function checkGeminiLive(apiKey: string, model: string): Promise<string | null> {
  const id = model.replace(/^models\//, '');
  const cacheKey = `${apiKey}:${id}`;
  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.problem;

  let problem: string | null = null;
  try {
    const res = await fetch(`${GEMINI_API}/models/${encodeURIComponent(id)}`, {
      headers: { 'x-goog-api-key': apiKey },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const body = (await res.json().catch(() => ({}))) as {
      error?: { message?: string; status?: string };
      supportedGenerationMethods?: string[];
    };
    if (res.status === 400 || res.status === 401) {
      problem = `Google rejected NEXT_GEMINI_API_KEY (${body.error?.message ?? 'invalid key'}). Create a new key in Google AI Studio and restart the show.`;
    } else if (res.status === 403) {
      problem = `NEXT_GEMINI_API_KEY is not allowed to use the Gemini API (${body.error?.message ?? 'permission denied'}).`;
    } else if (res.status === 404) {
      problem = `Gemini model "${id}" is not available for this API key. Set NEXT_GEMINI_MODEL to a Live model.`;
    } else if (res.ok && !body.supportedGenerationMethods?.includes('bidiGenerateContent')) {
      problem = `Gemini model "${id}" does not support the Live API. Set NEXT_GEMINI_MODEL to a Live model.`;
    }
  } catch {
    // Network trouble reaching Google: don't block the show on the preflight itself.
    return null;
  }
  cache.set(cacheKey, { problem, at: Date.now() });
  return problem;
}
