import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PropertyForm } from "@/components/properties/property-form";
import { createClient, getAuthClaims } from "@/lib/supabase/server";
import type { MandalayTownship, Property } from "@/lib/types";

export const instant = false;

type PageProps = {
  params: Promise<{ id: string }>;
};

async function EditPropertyContent({ id }: { id: string }) {
  const [supabase, claims] = await Promise.all([createClient(), getAuthClaims()]);
  const userId = claims?.sub;
  if (!userId) return null;

  const [{ data: property }, { data: townships }] = await Promise.all([
    supabase.from("properties").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("mandalay_townships")
      .select("id, name_mm, name_en")
      .order("id"),
  ]);

  if (!property) notFound();

  return (
    <PropertyForm
      mode="edit"
      propertyId={id}
      initialProperty={property as Property}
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
