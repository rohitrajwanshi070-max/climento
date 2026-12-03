import type { ZodError } from "zod";

/** What a form action sends back to its form. Never contains passwords or tokens. */
export interface FormState {
  error?: string;
  success?: string;
  fieldErrors?: Record<string, string>;
  /** Text the person typed, so the form can be filled in again after an error. */
  values?: Record<string, string>;
}

export const initialFormState: FormState = {};

/** FormData as a plain object (first value per key; files are ignored). */
export function formDataToObject(formData: FormData): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === "string" && !(key in result)) result[key] = value;
  }
  return result;
}

/** First error message per field, keyed by field name. */
export function zodFieldErrors(error: ZodError): Record<string, string> {
  const result: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".");
    if (key && !(key in result)) result[key] = issue.message;
  }
  return result;
}

/** Everything the person typed except passwords and tokens, to show again after a failed submit. */
export function echoValues(formData: FormData): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(formDataToObject(formData))) {
    if (/password|token/i.test(key) || key.startsWith("$ACTION")) continue;
    result[key] = value;
  }
  return result;
}
