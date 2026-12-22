import { GoogleGenAI } from "@google/genai";

// Tried in order; the next one is used when a model is overloaded, rate-limited or stalled.
const MODELS = ["gemini-flash-latest", "gemini-flash-lite-latest"];
const RETRYABLE_STATUS = new Set([429, 503]);
const TIMEOUT_MS = 20_000;

const apiKey = import.meta.env.VITE_GEMINI_API_KEY?.trim();

let ai = null;
if (apiKey) {
  ai = new GoogleGenAI({ apiKey });
}

/**
 * @param {string} prompt
 * @returns {Promise<string>}
 */
export async function generateText(prompt) {
  if (!ai) {
    throw new Error("Missing VITE_GEMINI_API_KEY in environment.");
  }

  let lastError;
  for (const model of MODELS) {
    const abortSignal = AbortSignal.timeout(TIMEOUT_MS);
    try {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: { abortSignal },
      });
      return response.text;
    } catch (error) {
      if (abortSignal.aborted) {
        lastError = new Error("Gemini took too long to respond. Please try again.");
      } else if (RETRYABLE_STATUS.has(error?.status)) {
        lastError = error;
      } else {
        throw error;
      }
    }
  }
  throw lastError;
}
