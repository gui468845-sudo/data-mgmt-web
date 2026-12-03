"use client";

import { ErrorBanner } from "@/components/ui";
import { useLocale, type MessageKey } from "@/lib/i18n";
import { toUserErrorMessage } from "@/lib/user-error";

/** Client banner so server-caught errors show in the user's language. */
export function UserErrorBanner({
  error,
  fallbackKey = "errGeneric",
}: {
  error: unknown;
  fallbackKey?: MessageKey;
}) {
  const { t } = useLocale();
  const message = toUserErrorMessage(error, t, fallbackKey);
  return <ErrorBanner message={message} title={t("errorTitle")} />;
}
