import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PropertyForm } from "@/components/properties/property-form";
import type { MediaItem } from "@/components/properties/property-media-editor";
import { createClient, getAuthClaims } from "@/lib/supabase/server";
import type { MandalayTownship, Property, PropertyMedia } from "@/lib/types";

export const instant = false;

type PageProps = {
  params: Promise<{ id: string }>;
};

async function EditPropertyContent({ id }: { id: string }) {
  const [supabase, claims] = await Promise.all([createClient(), getAuthClaims()]);
  const userId = claims?.sub;
  if (!userId) return null;

  const [{ data: property }, { data: townships }, { data: mediaRows }] =
    await Promise.all([
      supabase.from("properties").select("*").eq("id", id).maybeSingle(),
      supabase
        .from("mandalay_townships")
        .select("id, name_mm, name_en")
        .order("id"),
      supabase
        .from("property_media")
        .select("*")
        .eq("property_id", id)
        .order("sort_order"),
    ]);

  if (!property) notFound();

  // Signed URLs for the media editor thumbnails (mobile: StorageImage).
  const media = (mediaRows ?? []) as PropertyMedia[];
  const paths = media
    .map((item) =>
      item.media_type === "image"
        ? item.storage_path
        : item.thumbnail_path || item.storage_path,
    )
    .filter(Boolean);
  const urlByPath = new Map<string, string>();
  if (paths.length > 0) {
    const { data: signed } = await supabase.storage
      .from("property-media")
      .createSignedUrls(paths, 3600);
    for (const item of signed ?? []) {
      if (item.path && item.signedUrl) urlByPath.set(item.path, item.signedUrl);
    }
  }
  const initialMedia: MediaItem[] = media.map((item) => {
    const path =
      item.media_type === "image"
        ? item.storage_path
        : item.thumbnail_path || item.storage_path;
    return { ...item, url: path ? urlByPath.get(path) ?? null : null };
  });

  return (
    <PropertyForm
      mode="edit"
      propertyId={id}
      initialProperty={property as Property}
      initialMedia={initialMedia}
      townships={(townships ?? []) as MandalayTownship[]}
    />
  );
}

export default async function EditPropertyPage({ params }: PageProps) {
  const { id } = await params;
  return (
    <Suspense fallback={<div className="text-sm text-muted">Loading form…</div>}>
      <EditPropertyContent id={id} />
    </Suspense>
  );
}
