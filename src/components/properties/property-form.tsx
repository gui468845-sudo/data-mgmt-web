"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { parseOptionalNumber } from "@/lib/format";
import type {
  MandalayTownship,
  MandalayWard,
  Property,
  PropertyDraft,
} from "@/lib/types";
import {
  PROPERTY_DIRECTIONS,
  PROPERTY_DOCUMENT_TYPES,
  STRUCTURE_TYPE_OPTIONS,
} from "@/lib/types";
import {
  BackButton,
  Button,
  ErrorBanner,
  FieldLabel,
  SelectInput,
  TextArea,
  TextInput,
} from "@/components/ui";
import { useLocale } from "@/lib/i18n";

type FormState = {
  title: string;
  price_lakhs: string;
  price_type: string;
  offer_type: string;
  structure_type: string;
  township_id: string;
  ward_id: string;
  address: string;
  land_width: string;
  land_length: string;
  direction: string;
  document_type: string;
  grant_term: string;
  status: string;
  original_text: string;
};

function emptyForm(): FormState {
  return {
    title: "",
    price_lakhs: "",
    price_type: "negotiable",
    offer_type: "",
    structure_type: "",
    township_id: "",
    ward_id: "",
    address: "",
    land_width: "",
    land_length: "",
    direction: "",
    document_type: "",
    grant_term: "",
    status: "available",
    original_text: "",
  };
}

function fromProperty(property: Property): FormState {
  return {
    title: property.title ?? "",
    price_lakhs: property.price_lakhs?.toString() ?? "",
    price_type: property.price_type ?? "negotiable",
    offer_type: property.offer_type ?? "",
    structure_type: property.structure_type ?? "",
    township_id: property.township_id?.toString() ?? "",
    ward_id: property.ward_id?.toString() ?? "",
    address: property.address ?? "",
    land_width: property.land_width?.toString() ?? "",
    land_length: property.land_length?.toString() ?? "",
    direction: property.direction ?? "",
    document_type: property.document_type ?? "",
    grant_term: property.grant_term ?? "",
    status: property.status || "available",
    original_text: property.original_text ?? "",
  };
}

async function uploadImages(propertyId: string, userId: string, files: File[]) {
  if (files.length === 0) return;
  const supabase = createClient();

  const { data: existing } = await supabase
    .from("property_media")
    .select("sort_order")
    .eq("property_id", propertyId)
    .order("sort_order", { ascending: false })
    .limit(1);

  let sortOrder = (existing?.[0]?.sort_order ?? -1) + 1;

  for (const file of files) {
    if (file.size > 10 * 1024 * 1024) {
      throw new Error(`Image ${file.name} exceeds 10 MB limit`);
    }

    const ext = file.name.includes(".")
      ? `.${file.name.split(".").pop()}`
      : ".jpg";
    const path = `${userId}/${propertyId}/images/${crypto.randomUUID()}${ext}`;

    const { error: uploadError } = await supabase.storage
      .from("property-media")
      .upload(path, file, {
        contentType: file.type || "image/jpeg",
        upsert: false,
      });
    if (uploadError) throw new Error(uploadError.message);

    const { error: insertError } = await supabase.from("property_media").insert({
      user_id: userId,
      property_id: propertyId,
      storage_path: path,
      media_type: "image",
      sort_order: sortOrder,
      file_name: file.name,
      file_size: file.size,
      mime_type: file.type || "image/jpeg",
    });
    if (insertError) throw new Error(insertError.message);
    sortOrder += 1;
  }
}

export function PropertyForm({
  mode,
  propertyId,
  initialProperty,
  townships,
}: {
  mode: "create" | "edit";
  propertyId?: string;
  initialProperty?: Property | null;
  townships: MandalayTownship[];
}) {
  const router = useRouter();
  const { t } = useLocale();
  const [form, setForm] = useState<FormState>(
    initialProperty ? fromProperty(initialProperty) : emptyForm(),
  );
  const [wards, setWards] = useState<MandalayWard[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const townshipId = form.township_id
    ? Number.parseInt(form.township_id, 10)
    : null;

  useEffect(() => {
    let cancelled = false;
    async function loadWards() {
      if (townshipId == null || Number.isNaN(townshipId)) {
        setWards([]);
        return;
      }
      const supabase = createClient();
      const { data, error: wardsError } = await supabase
        .from("mandalay_wards")
        .select("id, township_id, name_mm")
        .eq("township_id", townshipId)
        .order("name_mm");
      if (cancelled) return;
      if (wardsError) {
        setError(wardsError.message);
        return;
      }
      setWards((data ?? []) as MandalayWard[]);
    }
    void loadWards();
    return () => {
      cancelled = true;
    };
  }, [townshipId]);

  const townshipName = useMemo(
    () => townships.find((t) => t.id === townshipId)?.name_mm ?? null,
    [townships, townshipId],
  );

  const wardId = form.ward_id ? Number.parseInt(form.ward_id, 10) : null;
  const wardName = useMemo(
    () => wards.find((w) => w.id === wardId)?.name_mm ?? null,
    [wards, wardId],
  );

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function buildDraft(): PropertyDraft {
    const price = parseOptionalNumber(form.price_lakhs);
    return {
      title: form.title.trim() || null,
      structure_type: form.structure_type || null,
      price_lakhs: price,
      price_type: price == null ? null : form.price_type || "negotiable",
      township: townshipName,
      ward: wardName,
      township_id: townshipId,
      ward_id: wardId != null && !Number.isNaN(wardId) ? wardId : null,
      offer_type: form.offer_type || null,
      document_type: form.document_type || null,
      grant_term: form.grant_term.trim() || null,
      address: form.address.trim() || null,
      land_width: parseOptionalNumber(form.land_width),
      land_length: parseOptionalNumber(form.land_length),
      land_unit: "ft",
      direction: form.direction || null,
      status: form.status || "available",
      original_text: form.original_text.trim() || null,
    };
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Not signed in");

      const draft = buildDraft();

      if (mode === "edit") {
        if (!propertyId) throw new Error("Missing property id");
        const { error: updateError } = await supabase
          .from("properties")
          .update(draft)
          .eq("id", propertyId);
        if (updateError) throw new Error(updateError.message);

        await uploadImages(propertyId, user.id, files);
        router.push(`/properties/${propertyId}`);
        return;
      }

      const { data: created, error: insertError } = await supabase
        .from("properties")
        .insert({ ...draft, user_id: user.id })
        .select()
        .single();
      if (insertError) throw new Error(insertError.message);

      await uploadImages(created.id, user.id, files);
      router.push(`/properties/${created.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save property");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex gap-3">
          <BackButton
            href={
              mode === "edit" && propertyId
                ? `/properties/${propertyId}`
                : "/properties"
            }
            label={t("back")}
          />
          <div>
            <h1 className="text-2xl font-bold text-navy">
              {mode === "edit" ? t("editProperty") : t("newProperty")}
            </h1>
            <p className="mt-1 text-sm text-muted">{t("formSubtitle")}</p>
          </div>
        </div>
        <Button type="submit" disabled={loading}>
          {loading ? t("saving") : t("save")}
        </Button>
      </div>

      <ErrorBanner message={error} />

      <section className="grid gap-4 rounded-xl border border-border bg-card/95 p-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <FieldLabel htmlFor="title">{t("fieldTitle")}</FieldLabel>
          <TextInput
            id="title"
            value={form.title}
            onChange={(e) => update("title", e.target.value)}
          />
        </div>

        <div>
          <FieldLabel htmlFor="price_lakhs">{t("fieldPriceLakhs")}</FieldLabel>
          <TextInput
            id="price_lakhs"
            inputMode="decimal"
            value={form.price_lakhs}
            onChange={(e) => update("price_lakhs", e.target.value)}
          />
        </div>
        <div>
          <FieldLabel htmlFor="price_type">{t("fieldPriceType")}</FieldLabel>
          <SelectInput
            id="price_type"
            value={form.price_type}
            onChange={(e) => update("price_type", e.target.value)}
          >
            <option value="negotiable">{t("optionNegotiable")}</option>
            <option value="exact">{t("optionExact")}</option>
          </SelectInput>
        </div>

        <div>
          <FieldLabel htmlFor="offer_type">{t("fieldOfferType")}</FieldLabel>
          <SelectInput
            id="offer_type"
            value={form.offer_type}
            onChange={(e) => update("offer_type", e.target.value)}
          >
            <option value="">—</option>
            <option value="sale">{t("offerSale")}</option>
            <option value="rent">{t("offerRent")}</option>
          </SelectInput>
        </div>
        <div>
          <FieldLabel htmlFor="structure_type">{t("fieldStructureType")}</FieldLabel>
          <SelectInput
            id="structure_type"
            value={form.structure_type}
            onChange={(e) => update("structure_type", e.target.value)}
          >
            <option value="">—</option>
            {STRUCTURE_TYPE_OPTIONS.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </SelectInput>
        </div>

        <div>
          <FieldLabel htmlFor="township_id">{t("fieldTownship")}</FieldLabel>
          <SelectInput
            id="township_id"
            value={form.township_id}
            onChange={(e) => {
              update("township_id", e.target.value);
              update("ward_id", "");
            }}
          >
            <option value="">—</option>
            {townships.map((township) => (
              <option key={township.id} value={township.id}>
                {township.name_mm}
              </option>
            ))}
          </SelectInput>
        </div>
        <div>
          <FieldLabel htmlFor="ward_id">{t("fieldWard")}</FieldLabel>
          <SelectInput
            id="ward_id"
            value={form.ward_id}
            onChange={(e) => update("ward_id", e.target.value)}
            disabled={!form.township_id}
          >
            <option value="">—</option>
            {wards.map((ward) => (
              <option key={ward.id} value={ward.id}>
                {ward.name_mm}
              </option>
            ))}
          </SelectInput>
        </div>

        <div className="sm:col-span-2">
          <FieldLabel htmlFor="address">{t("fieldAddress")}</FieldLabel>
          <TextArea
            id="address"
            value={form.address}
            onChange={(e) => update("address", e.target.value)}
          />
        </div>

        <div>
          <FieldLabel htmlFor="land_width">{t("fieldLandWidth")}</FieldLabel>
          <TextInput
            id="land_width"
            inputMode="decimal"
            value={form.land_width}
            onChange={(e) => update("land_width", e.target.value)}
          />
        </div>
        <div>
          <FieldLabel htmlFor="land_length">{t("fieldLandLength")}</FieldLabel>
          <TextInput
            id="land_length"
            inputMode="decimal"
            value={form.land_length}
            onChange={(e) => update("land_length", e.target.value)}
          />
        </div>

        <div>
          <FieldLabel htmlFor="direction">{t("fieldDirection")}</FieldLabel>
          <SelectInput
            id="direction"
            value={form.direction}
            onChange={(e) => update("direction", e.target.value)}
          >
            <option value="">—</option>
            {PROPERTY_DIRECTIONS.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </SelectInput>
        </div>
        <div>
          <FieldLabel htmlFor="document_type">{t("fieldDocumentType")}</FieldLabel>
          <SelectInput
            id="document_type"
            value={form.document_type}
            onChange={(e) => update("document_type", e.target.value)}
          >
            <option value="">—</option>
            {PROPERTY_DOCUMENT_TYPES.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </SelectInput>
        </div>

        <div className="sm:col-span-2">
          <FieldLabel htmlFor="grant_term">{t("fieldGrantTerm")}</FieldLabel>
          <TextInput
            id="grant_term"
            value={form.grant_term}
            onChange={(e) => update("grant_term", e.target.value)}
          />
        </div>

        <div>
          <FieldLabel htmlFor="status">{t("fieldStatus")}</FieldLabel>
          <SelectInput
            id="status"
            value={form.status}
            onChange={(e) => update("status", e.target.value)}
          >
            <option value="available">{t("statusAvailable")}</option>
            <option value="sold">{t("statusSold")}</option>
            <option value="rented">{t("statusRented")}</option>
            <option value="archived">{t("statusArchived")}</option>
          </SelectInput>
        </div>

        <div className="sm:col-span-2">
          <FieldLabel htmlFor="original_text">{t("fieldOriginalText")}</FieldLabel>
          <TextArea
            id="original_text"
            value={form.original_text}
            onChange={(e) => update("original_text", e.target.value)}
            className="min-h-32"
          />
        </div>

        <div className="sm:col-span-2">
          <FieldLabel htmlFor="photos">{t("fieldPhotos")}</FieldLabel>
          <input
            id="photos"
            type="file"
            accept="image/*"
            multiple
            onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
            className="block w-full text-sm text-muted file:mr-3 file:rounded-md file:border-0 file:bg-accent/10 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-accent"
          />
          {files.length > 0 ? (
            <p className="mt-2 text-xs text-muted">
              {t("filesSelected", { count: files.length })}
            </p>
          ) : null}
        </div>
      </section>

      <div className="flex justify-end gap-3">
        <Button
          type="button"
          variant="secondary"
          onClick={() => router.back()}
          disabled={loading}
        >
          {t("cancel")}
        </Button>
        <Button type="submit" disabled={loading}>
          {loading ? t("saving") : t("save")}
        </Button>
      </div>
    </form>
  );
}
