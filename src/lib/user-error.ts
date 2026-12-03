import type { MessageKey } from "@/lib/i18n";

export type ErrorTranslate = (
  key: MessageKey,
  vars?: Record<string, string | number>,
) => string;

function asText(error: unknown): string {
  if (error == null) return "";
  if (typeof error === "string") return error;
  if (error instanceof Error) return error.message || error.name;
  if (typeof error === "object" && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string") return message;
  }
  return String(error);
}

function extractFileTooLarge(raw: string): { name: string; limit: string } | null {
  // e.g. "photo.jpg exceeds 10 MB limit"
  const match = raw.match(
    /^(.+?)\s+exceeds\s+(\d+)\s*MB\s+limit$/i,
  );
  if (!match) return null;
  return { name: match[1], limit: match[2] };
}

/**
 * Maps technical Supabase / network / thrown errors to clear user copy.
 * Prefer a specific `fallbackKey` for the current action when unknown.
 */
export function toUserErrorMessage(
  error: unknown,
  t: ErrorTranslate,
  fallbackKey: MessageKey = "errGeneric",
): string {
  const raw = asText(error).trim();
  if (!raw) return t(fallbackKey);

  const lower = raw.toLowerCase();
  const fileTooLarge = extractFileTooLarge(raw);
  if (fileTooLarge) {
    return t("errFileTooLarge", fileTooLarge);
  }

  if (
    lower.includes("failed to fetch") ||
    lower.includes("networkerror") ||
    lower.includes("network request failed") ||
    lower.includes("load failed") ||
    lower.includes("cors") ||
    lower.includes("access-control-allow-origin") ||
    lower.includes("err_connection") ||
    lower.includes("err_name_not_resolved") ||
    lower.includes("timeout") ||
    lower.includes("timed out")
  ) {
    return t("errNetwork");
  }

  if (
    lower.includes("invalid login credentials") ||
    lower.includes("invalid email or password") ||
    lower.includes("wrong password") ||
    lower.includes("user not found")
  ) {
    return t("errInvalidCredentials");
  }

  if (lower.includes("email not confirmed")) {
    return t("errEmailNotConfirmed");
  }

  if (
    lower.includes("not signed in") ||
    lower.includes("auth session missing") ||
    lower.includes("jwt expired") ||
    lower.includes("session expired") ||
    lower.includes("refresh token")
  ) {
    return t("errNotSignedIn");
  }

  if (
    lower.includes("permission") ||
    lower.includes("not allowed") ||
    lower.includes("row-level security") ||
    lower.includes("rls") ||
    lower.includes("forbidden") ||
    lower.includes("42501") ||
    lower.includes("401") ||
    lower.includes("403")
  ) {
    return t("errPermission");
  }

  if (
    lower.includes("too many requests") ||
    lower.includes("rate limit") ||
    lower.includes("429")
  ) {
    return t("errTooManyRequests");
  }

  if (
    lower.includes("missing property id") ||
    lower.includes("missing property")
  ) {
    return t("errMissingProperty");
  }

  if (
    lower.includes("not found") ||
    lower.includes("pgrst116") ||
    lower.includes("404")
  ) {
    return t("errNotFound");
  }

  // Already localized / known app messages — pass through.
  const knownKeys: MessageKey[] = [
    "chooseTitle",
    "invalidNumber",
    "errInvalidEmail",
    "errPasswordTooShort",
  ];
  for (const key of knownKeys) {
    if (raw === t(key)) return raw;
  }

  return t(fallbackKey);
}
