export type Property = {
  id: string;
  user_id: string;
  source_message_id?: string | null;
  title?: string | null;
  structure_type?: string | null;
  price_lakhs?: number | null;
  price_type?: string | null;
  township?: string | null;
  ward?: string | null;
  township_id?: number | null;
  ward_id?: number | null;
  offer_type?: string | null;
  document_type?: string | null;
  grant_term?: string | null;
  address?: string | null;
  land_width?: number | null;
  land_length?: number | null;
  land_unit?: string | null;
  direction?: string | null;
  may_tin?: boolean | null;
  notes?: string | null;
  status: string;
  original_text?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
};

export type PropertyDraft = {
  title?: string | null;
  structure_type?: string | null;
  price_lakhs?: number | null;
  price_type?: string | null;
  township?: string | null;
  ward?: string | null;
  township_id?: number | null;
  ward_id?: number | null;
  offer_type?: string | null;
  document_type?: string | null;
  grant_term?: string | null;
  address?: string | null;
  land_width?: number | null;
  land_length?: number | null;
  land_unit?: string;
  direction?: string | null;
  may_tin?: boolean;
  notes?: string | null;
  status: string;
  original_text?: string | null;
};

export type PropertyMedia = {
  id: string;
  user_id: string;
  property_id?: string | null;
  source_message_id?: string | null;
  storage_path: string;
  media_type: string;
  sort_order: number;
  file_name?: string | null;
  file_size?: number | null;
  mime_type?: string | null;
  thumbnail_path?: string | null;
};

export type MandalayTownship = {
  id: number;
  name_mm: string;
  name_en?: string | null;
};

export type MandalayWard = {
  id: number;
  township_id: number;
  name_mm: string;
};

/** Same as Flutter `Profile` (`profiles` table). */
export type Profile = {
  id: string;
  display_name?: string | null;
  role: string;
  can_import: boolean;
  can_create_properties: boolean;
  can_edit_properties: boolean;
  can_delete_properties: boolean;
  preferred_locale?: string | null;
};

/** Same as Flutter `UserAccount` (admin user management). */
export type UserAccount = {
  id: string;
  email?: string | null;
  display_name?: string | null;
  role: string;
  can_import: boolean;
  can_create_properties: boolean;
  can_edit_properties: boolean;
  can_delete_properties: boolean;
  created_at?: string | null;
};

/** Fixed title presets — Flutter `kPropertyTitleOptions`. Free text is not accepted. */
export const PROPERTY_TITLE_OPTIONS = [
  "အရှေ့မြို့သစ်",
  "အနောက်မြို့သစ်",
  "ကျွဲဆည်ကန်",
  "မဟာမြိုင်",
  "ရဲမွန်တောင်",
  "စက်မှု/သင်ပန်းကုန်း",
  "ဧကကွက်",
  "မြို့ထဲ/နန်းရှေ့",
  "ဟိုတယ်/တည်းခိုခန်း+အငှား",
  "ကွန်ဒို/တိုက်ခန်း+အငှား",
] as const;

/** Returns the preset matching a stored title, or null (legacy free text). */
export function presetTitleOrNull(title?: string | null): string | null {
  const value = title?.trim();
  if (!value) return null;
  return (PROPERTY_TITLE_OPTIONS as readonly string[]).includes(value)
    ? value
    : null;
}

/** Stored `structure_type` values — Flutter `kStructureTypeOptions`. */
export const STRUCTURE_TYPE_OPTIONS = [
  "RC",
  "Steel Structure",
  "နံကပ်",
  "ပျဉ်ထောင်",
  "ကျောက်ပြားကာ",
  "ထရံ",
  "မြေကွက်",
] as const;

/** Same options as Flutter `kPropertyDirections`. */
export const PROPERTY_DIRECTIONS = [
  "အရှေ့လှည့်",
  "အနောက်လှည့်",
  "တောင်လှည့်",
  "မြောက်လှည့်",
  "အရှေ့မြောက်လှည့်",
  "အရှေ့တောင်လှည့်",
  "အနောက်မြောက်လှည့်",
  "အနောက်တောင်လှည့်",
] as const;

// --- Document type: two pickers, like the Flutter form ---
// Port of `composeDocumentType` / `decomposeDocumentType` in
// `property_field_options.dart`.

export const DOCUMENT_BASES = [
  "ဂရံ",
  "ဂရံ + စလစ်",
  "စလစ်",
  "ပုံစံ (၇)",
  "အခြားနည်း",
  "ရွာမြေ",
] as const;

export const DOCUMENT_VARIANTS = [
  "မူရင်း",
  "မိတ္တူ",
  "အပေါ်ခြမ်း",
  "အောက်ခြမ်း",
] as const;

const DOCUMENT_COPY = "မိတ္တူ";
const DOCUMENT_FRONT = "အပေါ်ခြမ်း";
const DOCUMENT_BACK = "အောက်ခြမ်း";
const DOCUMENT_ORIGINAL = "မူရင်း";

export function documentVariantPickerEnabled(base?: string | null): boolean {
  return Boolean(base?.trim());
}

export function documentCopyVariantAllowed(base?: string | null): boolean {
  if (!base) return false;
  return base !== "စလစ်" && base !== "ဂရံ + စလစ်";
}

export function composeDocumentType(
  base?: string | null,
  variant?: string | null,
): string | null {
  const b = base?.trim();
  if (!b) return null;
  if (b === "စလစ်") return "စလစ်မူရင်း";
  if (b === "ဂရံ + စလစ်") return "ဂရံ + စလစ်";

  const v = variant?.trim();
  if (b === "ဂရံ") {
    switch (v) {
      case DOCUMENT_FRONT:
        return "ဂရံ (အပေါ်ခြမ်း)";
      case DOCUMENT_BACK:
        return `ဂရံ (${DOCUMENT_BACK})`;
      case DOCUMENT_COPY:
        return "ဂရံ (မိတ္တူ)";
      default:
        return "ဂရံ";
    }
  }

  if (v === DOCUMENT_COPY && documentCopyVariantAllowed(b)) {
    return `${b} (မိတ္တူ)`;
  }
  return b;
}

export function decomposeDocumentType(
  stored?: string | null,
): { base: string; originality: string } | null {
  const value = stored?.trim();
  if (!value) return null;

  switch (value) {
    case "ဂရံ (အပေါ်ခြမ်း)":
      return { base: "ဂရံ", originality: DOCUMENT_FRONT };
    case "ဂရံ (အောက်ခြမ်း)":
      return { base: "ဂရံ", originality: DOCUMENT_BACK };
    case "အပေါ်ခြမ်း":
      return { base: "ဂရံ", originality: DOCUMENT_FRONT };
    case "အောက်ခြမ်း":
      return { base: "ဂရံ", originality: DOCUMENT_BACK };
    case "မူရင်း":
      return { base: "ဂရံ", originality: DOCUMENT_ORIGINAL };
    case "မိတ္တူ":
      return { base: "ဂရံ", originality: DOCUMENT_COPY };
    case "စလစ်မူရင်း":
      return { base: "စလစ်", originality: DOCUMENT_ORIGINAL };
    case "ဂရံ (မိတ္တူ)":
      return { base: "ဂရံ", originality: DOCUMENT_COPY };
  }

  const copySuffix = " (မိတ္တူ)";
  if (value.endsWith(copySuffix)) {
    const base = value.slice(0, value.length - copySuffix.length);
    if ((DOCUMENT_BASES as readonly string[]).includes(base)) {
      return { base, originality: DOCUMENT_COPY };
    }
  }
  if ((DOCUMENT_BASES as readonly string[]).includes(value)) {
    return { base: value, originality: DOCUMENT_ORIGINAL };
  }
  return null;
}
