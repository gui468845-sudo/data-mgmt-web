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
  status: string;
  original_text?: string | null;
};

export type PropertyMedia = {
  id: string;
  user_id: string;
  property_id: string;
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

/** Same options as Flutter `kPropertyDocumentTypes`. */
export const PROPERTY_DOCUMENT_TYPES = [
  "ဂရံ",
  "ဂရံ (အပေါ်ခြမ်း)",
  "ဂရံ (အောက်ခြမ်း)",
  "ဂရံ (မိတ္တူ)",
  "ဂရံ + စလစ် (မိတ္တူ)",
  "စလစ်မူရင်း",
  "စလစ်မိတ္တူ",
  "ပုံစံ (၇)",
  "အခြားနည်း",
  "ရွာမြေ",
] as const;

/** Same options as Flutter `kStructureTypeOptions`. */
export const STRUCTURE_TYPE_OPTIONS = [
  "RC",
  "brick",
  "wood",
  "steel",
  "other",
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
