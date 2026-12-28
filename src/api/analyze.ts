/**
 * Client calls the /analyze function through the Supabase Functions endpoint.
 * No tables, no auth, no stored data.
 */
import type { AnalyzeResponse } from "../shared/schemas";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

export class AnalyzeClientError extends Error {
  code: string;
  retryAfterSeconds: number | null;
  constructor(code: string, message: string, retryAfterSeconds: number | null = null) {
    super(message);
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export async function analyzeRequest(text: string): Promise<AnalyzeResponse> {
  const endpoint = `${supabaseUrl}/functions/v1/analyze`;
  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${supabaseAnonKey}`,
        apikey: supabaseAnonKey,
      },
      body: JSON.stringify({ text }),
    });
  } catch {
    throw new AnalyzeClientError(
      "network_error",
      "Could not reach the analysis service. Check the connection and try again."
    );
  }

  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    // fall through with body null
  }

  if (!response.ok) {
    const err = (body as { error?: { code?: string; message?: string } } | null)?.error;
    throw new AnalyzeClientError(
      err?.code ?? "http_error",
      err?.message ?? "The analysis service reported a problem. Please try again.",
      response.headers.get("Retry-After") ? Number(response.headers.get("Retry-After")) : null
    );
  }

  if (
    !body ||
    typeof body !== "object" ||
    !("goal" in body) ||
    !("workType" in body) ||
    !Array.isArray((body as { items?: unknown }).items)
  ) {
    throw new AnalyzeClientError(
      "bad_response",
      "The analysis service returned an unexpected answer. Please try again."
    );
  }

  return body as AnalyzeResponse;
}
