"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  buildPropertyShareText,
  directionDetailText,
  formatPriceAmount,
  offerLabel,
  originalAdBodyForDisplay,
  priceTypeLabel,
  propertyDisplayTitle,
  statusLabel,
} from "@/lib/format";
import { useLocale } from "@/lib/i18n";
import type { Property, PropertyMedia } from "@/lib/types";
import { BackButton, Button, ConfirmDialog, ErrorBanner } from "@/components/ui";

type MediaItem = PropertyMedia & { url?: string | null };

type StatusAction = "sold" | "rented" | "available" | "archived";

/** One label/value row inside the summary card; empty values are hidden. */
function InfoRow({
  label,
  value,
}: {
  label: string;
  value?: string | number | null;
}) {
  if (value == null || `${value}`.trim() === "") return null;
  return (
    <div className="flex items-baseline gap-3 py-2.5 text-sm">
      <span className="w-28 shrink-0 text-muted">{label}</span>
      <span className="font-medium text-navy">{value}</span>
    </div>
  );
}

function MediaPlaceholder({ label }: { label: string }) {
  return (
    <div className="flex h-full min-h-40 items-center justify-center bg-slate-100 text-sm text-muted">
      {label}
    </div>
  );
}

export function PropertyDetailView({
  property: initialProperty,
  phones,
  media,
  isFavorite: initialFavorite = false,
}: {
  property: Property;
  phones: string[];
  media: MediaItem[];
  isFavorite?: boolean;
}) {
  const router = useRouter();
  const { t } = useLocale();
  const [property, setProperty] = useState(initialProperty);
  const [isFavorite, setIsFavorite] = useState(initialFavorite);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  // Status changes other than one-tap "sold" ask first (mobile behaviour).
  const [pendingStatus, setPendingStatus] = useState<StatusAction | null>(null);
  const [statusBusy, setStatusBusy] = useState(false);
  // Snackbar equivalent: "Marked as Sold" + Undo after one-tap sold.
  const [notice, setNotice] = useState<{ text: string; undo?: boolean } | null>(
    null,
  );
  const [copied, setCopied] = useState(false);
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (copiedTimer.current) clearTimeout(copiedTimer.current);
    },
    [],
  );

  const labels = {
    untitled: t("untitled"),
    lakhs: t("lakhs"),
    negotiable: t("negotiable"),
    exact: t("exact"),
    auction: t("auction"),
    sale: t("offerSale"),
    rent: t("offerRent"),
    saleRent: t("offerSaleRent"),
    pawn: t("offerPawn"),
    mayTin: t("mayTin"),
    available: t("statusAvailable"),
    sold: t("statusSold"),
    rented: t("statusRented"),
    archived: t("statusArchived"),
  };

  const active = media[activeIndex] ?? media[0];
  const priceText = formatPriceAmount(property.price_lakhs, labels);
  const priceTypeText = priceText
    ? priceTypeLabel(property.price_type, labels)
    : null;
  const offerText = offerLabel(property.offer_type, labels);
  const statusText = statusLabel(property.status, labels);
  const isSoldOrRented =
    property.status === "sold" || property.status === "rented";
  const landValue =
    property.land_width != null && property.land_length != null
      ? `${property.land_width} × ${property.land_length} ${property.land_unit ?? "ft"}`
      : null;
  const originalDisplay = property.original_text
    ? originalAdBodyForDisplay(property.original_text)
    : null;

  async function updateStatus(status: StatusAction, { undo = false } = {}) {
    setStatusBusy(true);
    setError(null);
    try {
      const supabase = createClient();
      const { error: updateError } = await supabase
        .from("properties")
        .update({ status })
        .eq("id", property.id);
      if (updateError) throw new Error(updateError.message);
      setProperty((prev) => ({ ...prev, status }));
      setNotice({
        text: t("markedAs", { status: statusLabel(status, labels) }),
        // Only the one-tap sold action offers Undo, like the mobile snackbar.
        undo: status === "sold" && !undo,
      });
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update status");
    } finally {
      setStatusBusy(false);
      setPendingStatus(null);
    }
  }

  async function toggleFavorite() {
    setError(null);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Not signed in");
      if (isFavorite) {
        const { error: favError } = await supabase
          .from("favorites")
          .delete()
          .eq("user_id", user.id)
          .eq("property_id", property.id);
        if (favError) throw new Error(favError.message);
      } else {
        const { error: favError } = await supabase
          .from("favorites")
          .upsert({ user_id: user.id, property_id: property.id });
        if (favError) throw new Error(favError.message);
      }
      setIsFavorite((prev) => !prev);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update favorite");
    }
  }

  async function onShare() {
    const text = buildPropertyShareText(property);
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({
          title: propertyDisplayTitle(property, labels),
          text: text || undefined,
          url,
        });
        return;
      }
      throw new Error("Web Share unavailable");
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      // Fallback (desktop browsers): copy the same mobile share text + URL.
      try {
        await navigator.clipboard.writeText([text, url].filter(Boolean).join("\n"));
        setNotice({ text: t("copied") });
      } catch {
        setError(err instanceof Error ? err.message : "Failed to share");
      }
    }
  }

  async function onCopyOriginal() {
    if (!property.original_text) return;
    // Copy the full stored text, even though role lines are hidden on screen.
    await navigator.clipboard.writeText(property.original_text);
    setCopied(true);
    if (copiedTimer.current) clearTimeout(copiedTimer.current);
    copiedTimer.current = setTimeout(() => setCopied(false), 2000);
  }

  async function onDelete() {
    setDeleting(true);
    setError(null);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Not signed in");

      const paths = media
        .flatMap((item) => [item.storage_path, item.thumbnail_path])
        .filter((path): path is string => Boolean(path));

      if (paths.length > 0) {
        await supabase.storage.from("property-media").remove(paths);
      }

      const { error: deleteError } = await supabase
        .from("properties")
        .delete()
        .eq("id", property.id);
      if (deleteError) throw new Error(deleteError.message);

      router.push("/properties");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete");
      setDeleting(false);
      setConfirmDelete(false);
    }
  }

  const pendingConfirm = pendingStatus
    ? {
      sold: {
        title: t("confirmMarkSoldTitle"),
        message: t("confirmMarkSoldMessage"),
        confirm: t("markAsSold"),
      },
      rented: {
        title: t("confirmMarkRentedTitle"),
        message: t("confirmMarkRentedMessage"),
        confirm: t("markAsRented"),
      },
      available: {
        title: t("confirmMarkAvailableTitle"),
        message: t("confirmMarkAvailableMessage"),
        confirm: t("markAsAvailable"),
      },
      archived: {
        title: t("confirmArchiveTitle"),
        message: t("confirmArchiveMessage"),
        confirm: t("archive"),
      },
    }[pendingStatus]
    : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <BackButton href="/properties" label={t("backToProperties")} />
        <span className="mr-auto" />
        {property.status === "available" ? (
          <Button
            type="button"
            variant="secondary"
            disabled={statusBusy}
            onClick={() => void updateStatus("sold")}
          >
            {t("markAsSold")}
          </Button>
        ) : null}
        <Button type="button" variant="secondary" onClick={() => void onShare()}>
          {t("share")}
        </Button>
        <Button
          type="button"
          variant="secondary"
          aria-pressed={isFavorite}
          onClick={() => void toggleFavorite()}
        >
          <span className={isFavorite ? "text-amber-500" : undefined}>★</span>{" "}
          {t("favorite")}
        </Button>
        <Link href={`/properties/${property.id}/edit`}>
          <Button type="button" variant="secondary">
            {t("edit")}
          </Button>
        </Link>
        <Button
          type="button"
          variant="danger"
          onClick={() => setConfirmDelete(true)}
          disabled={deleting}
        >
          {t("delete")}
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="ghost"
          disabled={statusBusy}
          onClick={() => setPendingStatus("rented")}
        >
          {t("markAsRented")}
        </Button>
        <Button
          type="button"
          variant="ghost"
          disabled={statusBusy}
          onClick={() => setPendingStatus("available")}
        >
          {t("markAsAvailable")}
        </Button>
        <Button
          type="button"
          variant="ghost"
          disabled={statusBusy}
          onClick={() => setPendingStatus("archived")}
        >
          {t("archive")}
        </Button>
      </div>

      <ErrorBanner message={error} />

      {notice ? (
        <div className="flex items-center justify-between gap-3 rounded-lg bg-navy px-4 py-2.5 text-sm text-white">
          <span>{notice.text}</span>
          {notice.undo ? (
            <button
              type="button"
              className="font-semibold text-amber-300 hover:underline"
              disabled={statusBusy}
              onClick={() => void updateStatus("available", { undo: true })}
            >
              {t("undo")}
            </button>
          ) : null}
        </div>
      ) : null}

      {media.length > 0 ? (
        <div className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-[0_1px_2px_rgba(11,31,58,0.04)]">
          <div className="grid gap-0 lg:grid-cols-[1fr_7.5rem]">
            <div className="relative bg-slate-100">
              {active?.url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={active.url}
                  alt={active.file_name ?? ""}
                  className="aspect-[16/10] w-full object-cover lg:aspect-[16/9]"
                />
              ) : (
                <MediaPlaceholder label={active?.media_type ?? "Media"} />
              )}
              {media.length > 1 ? (
                <span className="absolute bottom-3 right-3 rounded-full bg-navy/75 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-sm">
                  {activeIndex + 1} / {media.length}
                </span>
              ) : null}
            </div>

            {media.length > 1 ? (
              <div className="flex gap-2 overflow-x-auto border-t border-border/70 p-2 lg:flex-col lg:overflow-y-auto lg:overflow-x-hidden lg:border-t-0 lg:border-l lg:border-border/70 lg:max-h-[28rem]">
                {media.map((item, index) => {
                  const selected = index === activeIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveIndex(index)}
                      aria-label={`Photo ${index + 1}`}
                      aria-pressed={selected}
                      className={`relative h-16 w-24 shrink-0 overflow-hidden rounded-xl transition lg:h-20 lg:w-full ${selected
                          ? "ring-2 ring-accent ring-offset-2 ring-offset-card"
                          : "opacity-80 hover:opacity-100"
                        }`}
                    >
                      {item.url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.url}
                          alt={item.file_name ?? ""}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <MediaPlaceholder label={item.media_type} />
                      )}
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="flex aspect-[16/9] items-center justify-center rounded-2xl border border-dashed border-border bg-slate-50 text-sm text-muted">
          —
        </div>
      )}

      {/* Single summary card, like mobile: title · offer, price · price
          type, then every non-empty info row. Empty rows are hidden. */}
      <section className="rounded-2xl border border-border/80 bg-card px-5 py-4 shadow-[0_1px_2px_rgba(11,31,58,0.04)]">
        <div className="flex items-start justify-between gap-3">
          <h1 className="text-lg font-bold tracking-tight text-navy">
            {propertyDisplayTitle(property, labels)}
            {offerText !== "—" ? ` · ${offerText}` : ""}
          </h1>
          {isSoldOrRented ? (
            <span
              className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ${property.status === "sold"
                  ? "bg-amber-400 text-navy"
                  : "bg-accent text-white"
                }`}
            >
              {statusText}
            </span>
          ) : null}
        </div>

        {priceText ? (
          <p className="mt-2 text-xl font-extrabold text-accent">
            {priceText}
            {priceTypeText ? (
              <span className="text-sm font-semibold text-muted">
                {" "}
                · {priceTypeText}
              </span>
            ) : null}
          </p>
        ) : null}

        <dl className="mt-1 divide-y divide-border/60">
          <InfoRow label={t("fieldTownship")} value={property.township} />
          <InfoRow label={t("fieldWard")} value={property.ward} />
          <InfoRow label={t("labelAddress")} value={property.address} />
          <InfoRow label={t("labelStructure")} value={property.structure_type} />
          <InfoRow label={t("labelLand")} value={landValue} />
          <InfoRow
            label={t("labelDirection")}
            value={directionDetailText(property, labels)}
          />
          <InfoRow
            label={t("labelDocumentType")}
            value={property.document_type}
          />
          <InfoRow label={t("labelGrantTerm")} value={property.grant_term} />
          <InfoRow label={t("fieldNotes")} value={property.notes} />
        </dl>
      </section>

      {phones.length > 0 ? (
        <section className="rounded-2xl border border-border/80 bg-card px-5 py-4 shadow-[0_1px_2px_rgba(11,31,58,0.04)]">
          <h2 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
            {t("sectionContact")}
          </h2>
          <dl className="divide-y divide-border/60">
            <InfoRow label={t("labelPhone")} value={phones.join(", ")} />
          </dl>
        </section>
      ) : null}

      {originalDisplay ? (
        <section className="rounded-2xl border border-amber-300/50 bg-card px-5 py-4 shadow-[0_1px_2px_rgba(11,31,58,0.04)]">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
              {t("originalAd")}
            </h2>
            <Button
              type="button"
              variant="ghost"
              className="!px-2 !py-1 text-xs"
              onClick={() => void onCopyOriginal()}
            >
              {copied ? `✓ ${t("copied")}` : t("copy")}
            </Button>
          </div>
          <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-navy-soft">
            {originalDisplay}
          </p>
        </section>
      ) : null}

      <ConfirmDialog
        open={pendingStatus != null && pendingConfirm != null}
        title={pendingConfirm?.title ?? ""}
        message={pendingConfirm?.message ?? ""}
        confirmLabel={pendingConfirm?.confirm ?? t("confirm")}
        cancelLabel={t("cancel")}
        busy={statusBusy}
        onConfirm={() => {
          if (pendingStatus) void updateStatus(pendingStatus);
        }}
        onCancel={() => setPendingStatus(null)}
      />

      <ConfirmDialog
        open={confirmDelete}
        title={t("deleteTitle")}
        message={t("deleteMessage")}
        confirmLabel={t("delete")}
        cancelLabel={t("cancel")}
        danger
        busy={deleting}
        onConfirm={onDelete}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}
