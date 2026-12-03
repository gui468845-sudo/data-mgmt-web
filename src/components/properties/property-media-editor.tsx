"use client";

import { useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useLocale } from "@/lib/i18n";
import type { PropertyMedia } from "@/lib/types";
import { toUserErrorMessage } from "@/lib/user-error";
import { Button, ConfirmDialog, ErrorBanner } from "@/components/ui";

export type MediaItem = PropertyMedia & { url?: string | null };

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_VIDEO_BYTES = 100 * 1024 * 1024;

function extOf(name: string, fallback: string): string {
  return name.includes(".") ? `.${name.split(".").pop()}` : fallback;
}

/**
 * Edit-mode media editor, like Flutter `PropertyMediaEditor`:
 * add photos / add videos (uploaded immediately), delete with confirm,
 * reorder (up/down buttons are the web equivalent of drag-reorder).
 */
export function PropertyMediaEditor({
  propertyId,
  initialMedia,
}: {
  propertyId: string;
  initialMedia: MediaItem[];
}) {
  const { t } = useLocale();
  const [items, setItems] = useState<MediaItem[]>(initialMedia);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<MediaItem | null>(null);
  const imageInput = useRef<HTMLInputElement>(null);
  const videoInput = useRef<HTMLInputElement>(null);

  async function uploadAll(files: File[], mediaType: "image" | "video") {
    if (files.length === 0) return;
    setUploading(true);
    setError(null);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Not signed in");

      let sortOrder =
        items.reduce((max, item) => Math.max(max, item.sort_order), -1) + 1;
      const added: MediaItem[] = [];

      for (const file of files) {
        const limit = mediaType === "video" ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
        if (file.size > limit) {
          throw new Error(
            `${file.name} exceeds ${mediaType === "video" ? 100 : 10} MB limit`,
          );
        }
        const ext = extOf(file.name, mediaType === "video" ? ".mp4" : ".jpg");
        const folder = mediaType === "video" ? "videos" : "images";
        const path = `${user.id}/${propertyId}/${folder}/${crypto.randomUUID()}${ext}`;

        const { error: uploadError } = await supabase.storage
          .from("property-media")
          .upload(path, file, {
            contentType: file.type || (mediaType === "video" ? "video/mp4" : "image/jpeg"),
            upsert: false,
          });
        if (uploadError) throw new Error(uploadError.message);

        const { data: row, error: insertError } = await supabase
          .from("property_media")
          .insert({
            user_id: user.id,
            property_id: propertyId,
            storage_path: path,
            media_type: mediaType,
            sort_order: sortOrder,
            file_name: file.name,
            file_size: file.size,
            mime_type: file.type || (mediaType === "video" ? "video/mp4" : "image/jpeg"),
          })
          .select()
          .single();
        if (insertError) throw new Error(insertError.message);

        const { data: signed } = await supabase.storage
          .from("property-media")
          .createSignedUrl(path, 3600);
        added.push({
          ...(row as PropertyMedia),
          url: signed?.signedUrl ?? null,
        });
        sortOrder += 1;
      }
      setItems((prev) => [...prev, ...added]);
    } catch (err) {
      setError(toUserErrorMessage(err, t, "errUploadMedia"));
    } finally {
      setUploading(false);
    }
  }

  async function deleteMedia(item: MediaItem) {
    setError(null);
    try {
      const supabase = createClient();
      const paths = [item.storage_path, item.thumbnail_path].filter(
        (path): path is string => Boolean(path),
      );
      if (paths.length > 0) {
        await supabase.storage.from("property-media").remove(paths);
      }
      const { error: deleteError } = await supabase
        .from("property_media")
        .delete()
        .eq("id", item.id);
      if (deleteError) throw new Error(deleteError.message);
      setItems((prev) => prev.filter((m) => m.id !== item.id));
    } catch (err) {
      setError(toUserErrorMessage(err, t, "errDeleteMedia"));
    } finally {
      setPendingDelete(null);
    }
  }

  async function reorder(from: number, to: number) {
    if (to < 0 || to >= items.length) return;
    const next = [...items];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    setItems(next);
    try {
      const supabase = createClient();
      for (let i = 0; i < next.length; i++) {
        await supabase
          .from("property_media")
          .update({ sort_order: i })
          .eq("id", next[i].id);
      }
    } catch (err) {
      setError(toUserErrorMessage(err, t, "errReorderMedia"));
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <input
          ref={imageInput}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            void uploadAll(Array.from(e.target.files ?? []), "image");
            e.target.value = "";
          }}
        />
        <input
          ref={videoInput}
          type="file"
          accept="video/*"
          className="hidden"
          onChange={(e) => {
            void uploadAll(Array.from(e.target.files ?? []), "video");
            e.target.value = "";
          }}
        />
        <Button
          type="button"
          variant="secondary"
          disabled={uploading}
          onClick={() => imageInput.current?.click()}
          className="flex-1"
        >
          {t("addPhotos")}
        </Button>
        <Button
          type="button"
          variant="secondary"
          disabled={uploading}
          onClick={() => videoInput.current?.click()}
          className="flex-1"
        >
          {t("addVideos")}
        </Button>
      </div>

      {uploading ? (
        <p className="text-sm text-muted">{t("uploadingMedia")}</p>
      ) : null}
      <ErrorBanner message={error} title={error ? t("errorTitle") : null} />

      {items.length === 0 ? (
        <p className="text-sm text-muted">{t("noMediaYet")}</p>
      ) : (
        <ul className="divide-y divide-border/60 rounded-xl border border-border">
          {items.map((item, index) => {
            const isVideo = item.media_type === "video";
            return (
              <li key={item.id} className="flex items-center gap-3 px-3 py-2">
                <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                  {!isVideo && item.url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.url} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <span className="flex h-full items-center justify-center text-xs text-muted">
                      {isVideo ? `▶ ${t("video")}` : t("photo")}
                    </span>
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-navy">
                    {item.file_name ?? (isVideo ? t("video") : t("photo"))}
                  </span>
                  {item.file_size != null ? (
                    <span className="block text-xs text-muted">
                      {(item.file_size / (1024 * 1024)).toFixed(1)} MB
                    </span>
                  ) : null}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  className="!px-2 !py-1 text-xs"
                  disabled={index === 0}
                  onClick={() => void reorder(index, index - 1)}
                  aria-label="Move up"
                >
                  ↑
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="!px-2 !py-1 text-xs"
                  disabled={index === items.length - 1}
                  onClick={() => void reorder(index, index + 1)}
                  aria-label="Move down"
                >
                  ↓
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="!px-2 !py-1 text-xs text-danger"
                  onClick={() => setPendingDelete(item)}
                >
                  {t("delete")}
                </Button>
              </li>
            );
          })}
        </ul>
      )}

      <ConfirmDialog
        open={pendingDelete != null}
        title={t("deleteMedia")}
        message={pendingDelete?.file_name ?? pendingDelete?.storage_path ?? ""}
        confirmLabel={t("delete")}
        cancelLabel={t("cancel")}
        danger
        onConfirm={() => {
          if (pendingDelete) void deleteMedia(pendingDelete);
        }}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
