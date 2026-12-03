"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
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
  DOCUMENT_BASES,
  DOCUMENT_VARIANTS,
  PROPERTY_DIRECTIONS,
  PROPERTY_TITLE_OPTIONS,
  STRUCTURE_TYPE_OPTIONS,
  composeDocumentType,
  decomposeDocumentType,
  documentVariantPickerEnabled,
  presetTitleOrNull,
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
import { toUserErrorMessage } from "@/lib/user-error";
import {
  PropertyMediaEditor,
  type MediaItem,
} from "@/components/properties/property-media-editor";

/**
 * Add / Edit property form — same fields, order, options and rules as the
 * Flutter `PropertyFormScreen`:
 * title preset (required) → price + price type → offer + structure →
 * township / ward / address → land + direction + မေးတင် →
 * document base + variant + grant term → notes → original ad → media.
 * There is no status field on the form (status changes happen on detail).
 */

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
  may_tin: boolean;
  document_base: string;
  document_variant: string;
  grant_term: string;
  notes: string;
  original_text: string;
};

const PRICE_TYPES = ["negotiable", "exact", "auction"] as const;
const OFFER_TYPES = ["sale", "rent", "sale_rent", "pawn"] as const;

function emptyForm(): FormState {
  return {
    title: "",
    price_lakhs: "",
    price_type: "",
    offer_type: "",
    structure_type: "",
    township_id: "",
    ward_id: "",
    address: "",
    land_width: "",
    land_length: "",
    direction: "",
    may_tin: false,
    document_base: "",
    document_variant: "",
    grant_term: "",
    notes: "",
    original_text: "",
  };
}

function fromProperty(property: Property): FormState {
  const decomposed = decomposeDocumentType(property.document_type);
  return {
    // Legacy free-text titles hydrate as unset, like mobile.
    title: presetTitleOrNull(property.title) ?? "",
    price_lakhs: property.price_lakhs?.toString() ?? "",
    price_type: (PRICE_TYPES as readonly string[]).includes(
      property.price_type ?? "",
    )
      ? (property.price_type as string)
      : "",
    offer_type: (OFFER_TYPES as readonly string[]).includes(
      property.offer_type ?? "",
    )
      ? (property.offer_type as string)
      : "",
    structure_type: property.structure_type ?? "",
    township_id: property.township_id?.toString() ?? "",
    ward_id: property.ward_id?.toString() ?? "",
    address: property.address ?? "",
    land_width: property.land_width?.toString() ?? "",
    land_length: property.land_length?.toString() ?? "",
    direction: (PROPERTY_DIRECTIONS as readonly string[]).includes(
      property.direction ?? "",
    )
      ? (property.direction as string)
      : "",
    may_tin: property.may_tin ?? false,
    document_base: decomposed?.base ?? "",
    document_variant: decomposed?.originality ?? "",
    grant_term: property.grant_term ?? "",
    notes: property.notes ?? "",
    original_text: property.original_text ?? "",
  };
}

async function uploadPendingImages(
  propertyId: string,
  userId: string,
  files: File[],
) {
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

function SectionHeader({ children }: { children: ReactNode }) {
  return (
    <h2 className="text-sm font-bold text-navy sm:col-span-2">{children}</h2>
  );
}

export function PropertyForm({
  mode,
  propertyId,
  initialProperty,
  initialMedia = [],
  townships,
}: {
  mode: "create" | "edit";
  propertyId?: string;
  initialProperty?: Property | null;
  initialMedia?: MediaItem[];
  townships: MandalayTownship[];
}) {
  const router = useRouter();
  const { t } = useLocale();
  const [form, setForm] = useState<FormState>(
    initialProperty ? fromProperty(initialProperty) : emptyForm(),
  );
  const [wards, setWards] = useState<MandalayWard[]>([]);
  // Create mode only: photos picked now, uploaded after the row is created.
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [pendingPreviews, setPendingPreviews] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const pendingInput = useRef<HTMLInputElement>(null);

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
        setError(toUserErrorMessage(wardsError, t, "errLoadWards"));
        return;
      }
      setWards((data ?? []) as MandalayWard[]);
    }
    void loadWards();
    return () => {
      cancelled = true;
    };
  }, [townshipId, t]);

  // Revoke pending preview URLs when they are replaced/removed.
  useEffect(() => {
    return () => {
      for (const url of pendingPreviews) URL.revokeObjectURL(url);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const townshipName = useMemo(
    () => townships.find((item) => item.id === townshipId)?.name_mm ?? null,
    [townships, townshipId],
  );

  const wardId = form.ward_id ? Number.parseInt(form.ward_id, 10) : null;
  const wardName = useMemo(
    () => wards.find((item) => item.id === wardId)?.name_mm ?? null,
    [wards, wardId],
  );

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function addPendingFiles(files: File[]) {
    if (files.length === 0) return;
    setPendingFiles((prev) => [...prev, ...files]);
    setPendingPreviews((prev) => [
      ...prev,
      ...files.map((file) => URL.createObjectURL(file)),
    ]);
  }

  function removePendingFile(index: number) {
    setPendingFiles((prev) => prev.filter((_, i) => i !== index));
    setPendingPreviews((prev) => {
      const url = prev[index];
      if (url) URL.revokeObjectURL(url);
      return prev.filter((_, i) => i !== index);
    });
  }

  function buildDraft(): PropertyDraft {
    const price = parseOptionalNumber(form.price_lakhs);
    return {
      title: form.title || null,
      structure_type: form.structure_type || null,
      price_lakhs: price,
      price_type: price == null ? null : form.price_type || null,
      township: townshipName,
      ward: wardName,
      township_id: townshipId,
      ward_id: wardId != null && !Number.isNaN(wardId) ? wardId : null,
      offer_type: form.offer_type || null,
      document_type: composeDocumentType(
        form.document_base,
        form.document_variant,
      ),
      grant_term: form.grant_term.trim() || null,
      notes: form.notes.trim() || null,
      address: form.address.trim() || null,
      land_width: parseOptionalNumber(form.land_width),
      land_length: parseOptionalNumber(form.land_length),
      land_unit: "ft",
      direction: form.direction || null,
      may_tin: form.may_tin,
      // No status field on the form: keep the stored status (available on create).
      status: initialProperty?.status || "available",
      original_text: form.original_text.trim() || null,
    };
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    // Same validation as mobile: title preset required, numbers must parse.
    if (!form.title) {
      setError(t("chooseTitle"));
      return;
    }
    for (const value of [form.price_lakhs, form.land_width, form.land_length]) {
      if (value.trim() && parseOptionalNumber(value) == null) {
        setError(t("invalidNumber"));
        return;
      }
    }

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
        router.push(`/properties/${propertyId}`);
        return;
      }

      const { data: created, error: insertError } = await supabase
        .from("properties")
        .insert({ ...draft, user_id: user.id })
        .select()
        .single();
      if (insertError) throw new Error(insertError.message);

      await uploadPendingImages(created.id, user.id, pendingFiles);
      router.push(`/properties/${created.id}`);
    } catch (err) {
      setError(toUserErrorMessage(err, t, "errSaveProperty"));
    } finally {
      setLoading(false);
    }
  }

  const priceTypeLabels: Record<string, string> = {
    negotiable: t("optionNegotiable"),
    exact: t("optionExact"),
    auction: t("optionAuction"),
  };
  const offerLabels: Record<string, string> = {
    sale: t("offerSale"),
    rent: t("offerRent"),
    sale_rent: t("offerSaleRent"),
    pawn: t("offerPawn"),
  };
  const structureOptions: readonly string[] = (
    STRUCTURE_TYPE_OPTIONS as readonly string[]
  ).includes(form.structure_type) || !form.structure_type
    ? STRUCTURE_TYPE_OPTIONS
    : [form.structure_type, ...STRUCTURE_TYPE_OPTIONS];

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <div className="flex items-start gap-3">
        <BackButton
          href={
            mode === "edit" && propertyId
              ? `/properties/${propertyId}`
              : "/properties"
          }
          label={t("back")}
        />
        <h1 className="text-2xl font-bold text-navy">
          {mode === "edit" ? t("editProperty") : t("newProperty")}
        </h1>
      </div>

      <ErrorBanner message={error} title={error ? t("errorTitle") : null} />

      <section className="grid gap-4 rounded-xl border border-border bg-card/95 p-5 sm:grid-cols-2">
        <SectionHeader>{t("fieldTitle")}</SectionHeader>
        <div className="sm:col-span-2">
          <FieldLabel htmlFor="title">{t("fieldTitle")}</FieldLabel>
          <SelectInput
            id="title"
            value={form.title}
            onChange={(e) => update("title", e.target.value)}
            required
          >
            <option value="">{t("chooseTitle")}</option>
            {PROPERTY_TITLE_OPTIONS.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </SelectInput>
        </div>

        <SectionHeader>{t("fieldPriceLakhs")}</SectionHeader>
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
            <option value="">{t("filterAll")}</option>
            {PRICE_TYPES.map((value) => (
              <option key={value} value={value}>
                {priceTypeLabels[value]}
              </option>
            ))}
          </SelectInput>
        </div>

        <SectionHeader>{t("labelType")}</SectionHeader>
        <div>
          <FieldLabel htmlFor="offer_type">{t("fieldOfferType")}</FieldLabel>
          <SelectInput
            id="offer_type"
            value={form.offer_type}
            onChange={(e) => update("offer_type", e.target.value)}
          >
            <option value="">{t("filterAll")}</option>
            {OFFER_TYPES.map((value) => (
              <option key={value} value={value}>
                {offerLabels[value]}
              </option>
            ))}
          </SelectInput>
        </div>
        <div>
          <FieldLabel htmlFor="structure_type">{t("fieldStructureType")}</FieldLabel>
          <SelectInput
            id="structure_type"
            value={form.structure_type}
            onChange={(e) => update("structure_type", e.target.value)}
          >
            <option value="">{t("filterAll")}</option>
            {structureOptions.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </SelectInput>
        </div>

        <SectionHeader>{t("labelAddress")}</SectionHeader>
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
            <option value="">{t("filterAll")}</option>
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
            <option value="">{t("filterAll")}</option>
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

        <SectionHeader>{t("labelLand")}</SectionHeader>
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
            <option value="">{t("filterAll")}</option>
            {PROPERTY_DIRECTIONS.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </SelectInput>
        </div>
        <div className="flex items-end pb-2">
          <label className="flex items-center gap-2 text-sm text-navy">
            <input
              type="checkbox"
              checked={form.may_tin}
              onChange={(e) => update("may_tin", e.target.checked)}
            />
            {t("mayTin")}
          </label>
        </div>

        <SectionHeader>{t("fieldDocumentType")}</SectionHeader>
        <div>
          <FieldLabel htmlFor="document_base">{t("fieldDocumentType")}</FieldLabel>
          <SelectInput
            id="document_base"
            value={form.document_base}
            onChange={(e) => {
              const base = e.target.value;
              update("document_base", base);
              if (!documentVariantPickerEnabled(base)) {
                update("document_variant", "");
              }
            }}
          >
            <option value="">{t("filterAll")}</option>
            {DOCUMENT_BASES.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </SelectInput>
        </div>
        <div>
          <FieldLabel htmlFor="document_variant">{t("documentVariant")}</FieldLabel>
          <SelectInput
            id="document_variant"
            value={form.document_variant}
            onChange={(e) => update("document_variant", e.target.value)}
            disabled={!documentVariantPickerEnabled(form.document_base)}
          >
            <option value="">{t("filterAll")}</option>
            {DOCUMENT_VARIANTS.map((value) => (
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

        <SectionHeader>{t("fieldNotes")}</SectionHeader>
        <div className="sm:col-span-2">
          <FieldLabel htmlFor="notes">{t("fieldNotes")}</FieldLabel>
          <TextArea
            id="notes"
            value={form.notes}
            onChange={(e) => update("notes", e.target.value)}
            placeholder={t("fieldNotesHint")}
            className="min-h-24"
          />
        </div>

        <SectionHeader>{t("fieldOriginalText")}</SectionHeader>
        <div className="sm:col-span-2">
          <FieldLabel htmlFor="original_text">{t("fieldOriginalText")}</FieldLabel>
          <TextArea
            id="original_text"
            value={form.original_text}
            onChange={(e) => update("original_text", e.target.value)}
            placeholder={t("fieldOriginalAdHint")}
            className="min-h-40"
          />
        </div>

        <SectionHeader>{t("media")}</SectionHeader>
        <div className="sm:col-span-2">
          {mode === "edit" && propertyId ? (
            <PropertyMediaEditor
              propertyId={propertyId}
              initialMedia={initialMedia}
            />
          ) : (
            <div className="space-y-3">
              <input
                ref={pendingInput}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  addPendingFiles(Array.from(e.target.files ?? []));
                  e.target.value = "";
                }}
              />
              <Button
                type="button"
                variant="secondary"
                onClick={() => pendingInput.current?.click()}
              >
                {t("addPhotos")}
              </Button>
              {pendingFiles.length > 0 ? (
                <>
                  <p className="text-sm text-navy">
                    {t("imagesCount", { count: pendingFiles.length })}
                  </p>
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {pendingPreviews.map((url, index) => (
                      <span
                        key={url}
                        className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={url}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                        <button
                          type="button"
                          aria-label="Remove"
                          onClick={() => removePendingFile(index)}
                          className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-sm text-white"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                </>
              ) : null}
            </div>
          )}
        </div>
      </section>

      <Button type="submit" disabled={loading} className="w-full">
        {loading
          ? t("saving")
          : mode === "edit"
            ? t("saveChanges")
            : t("createProperty")}
      </Button>
    </form>
  );
}
