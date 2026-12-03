import type { Property } from "./types";

export type FormatLabels = {
  untitled?: string;
  lakhs?: string;
  negotiable?: string;
  exact?: string;
  auction?: string;
  sale?: string;
  rent?: string;
  saleRent?: string;
  pawn?: string;
  mayTin?: string;
  available?: string;
  sold?: string;
  rented?: string;
  archived?: string;
};

export function propertyDisplayTitle(
  property: Property,
  labels?: FormatLabels,
): string {
  const title = property.title?.trim();
  if (title) return title;
  return labels?.untitled ?? "Untitled property";
}

/** Amount only, e.g. `1500 lakhs`. `null` when no price (mobile: hide price). */
export function formatPriceAmount(
  price: number | null | undefined,
  labels?: FormatLabels,
): string | null {
  if (price == null || Number.isNaN(price)) return null;
  // Latin digits avoid SSR/client hydration mismatch.
  const unit = labels?.lakhs ?? "lakhs";
  return `${price.toLocaleString("en-US")} ${unit}`;
}

/** Price-type label for a stored `price_type` key (mobile `PropertyPriceType`). */
export function priceTypeLabel(
  priceType?: string | null,
  labels?: FormatLabels,
): string | null {
  if (!priceType) return null;
  if (priceType === "negotiable") return labels?.negotiable ?? "negotiable";
  if (priceType === "exact") return labels?.exact ?? "exact";
  if (priceType === "auction") return labels?.auction ?? "auction";
  return priceType;
}

export function formatPriceLakhs(
  price: number | null | undefined,
  priceType?: string | null,
  labels?: FormatLabels,
): string {
  const base = formatPriceAmount(price, labels);
  if (base == null) return "—";
  const type = priceTypeLabel(priceType, labels);
  return type ? `${base} (${type})` : base;
}

export function formatLocation(property: Property): string {
  return [property.township, property.ward].filter(Boolean).join(" / ") || "—";
}

export function offerLabel(
  offerType?: string | null,
  labels?: FormatLabels,
): string {
  if (offerType === "sale") return labels?.sale ?? "Sale";
  if (offerType === "rent") return labels?.rent ?? "Rent";
  if (offerType === "sale_rent") return labels?.saleRent ?? "Sale + Rent";
  if (offerType === "pawn") return labels?.pawn ?? "Pawn";
  return "—";
}

export function statusLabel(status: string, labels?: FormatLabels): string {
  switch (status) {
    case "available":
      return labels?.available ?? "Available";
    case "sold":
      return labels?.sold ?? "Sold";
    case "rented":
      return labels?.rented ?? "Rented";
    case "archived":
      return labels?.archived ?? "Archived";
    default:
      return status;
  }
}

/** Mobile detail direction text: direction plus the `မေးတင်` (may_tin) flag. */
export function directionDetailText(
  property: Property,
  labels?: FormatLabels,
): string | null {
  const mayTinLabel = labels?.mayTin ?? "မေးတင်";
  const direction = property.direction?.trim();
  if (property.may_tin) {
    return direction ? `${direction} · ${mayTinLabel}` : mayTinLabel;
  }
  return direction || null;
}

// --- Original ad display (port of Flutter `original_ad_display.dart`) ---

const ROLE_PHRASES = [
  "ပိုင်ရှင်ကိုယ်တိုင်",
  "ပိုင်ရှင် တိုက်ရိုက်",
  "ပိုင်ရှင်",
  "အကျိုးဆောင်",
  "အေးဂျင့်",
  "အေးဂျင့် (agent)",
  "owner",
  "agent",
  "broker",
  "customer",
];

function normaliseLine(line: string): string {
  return line.trim().replace(/\s+/g, " ").toLowerCase();
}

function isRoleOnlyLine(line: string): boolean {
  let value = normaliseLine(line);
  if (!value) return false;
  value = value.replace(/^[#\-*•\s]+/, "").replace(/[:：\-*•\s]+$/, "");
  if (value.startsWith("(") && value.endsWith(")")) {
    value = value.slice(1, -1).trim();
  }
  return ROLE_PHRASES.includes(value);
}

function isRoleDeclarationLine(line: string): boolean {
  const value = normaliseLine(line);
  if (!value) return false;
  if (isRoleOnlyLine(line)) return true;
  return ROLE_PHRASES.some((role) =>
    new RegExp(`^${role.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*[:：\\-–—]`).test(
      value,
    ),
  );
}

/**
 * Display-only copy of `original_text` with poster role lines
 * (`ပိုင်ရှင်`, `Owner: …`, …) removed. Copy actions still use the full
 * stored text. Falls back to the raw text if removal would hide everything.
 */
export function originalAdBodyForDisplay(raw: string): string {
  const kept = raw.split("\n").filter((line) => !isRoleDeclarationLine(line));
  const result = kept.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  return result || raw.trim();
}

// --- Share text (port of Flutter `buildPropertyShareText`) ---

const MYANMAR_DIGITS = ["၀", "၁", "၂", "၃", "၄", "၅", "၆", "၇", "၈", "၉"];

function toMyanmarDigits(value: string): string {
  return value.replace(/[0-9]/g, (d) => MYANMAR_DIGITS[Number(d)]);
}

function shareSegment(raw?: string | null): string | null {
  const value = raw?.trim().replace(/\s+/g, " ");
  if (!value) return null;
  const cleaned = value.replace(/[၊။,\s]+$/, "");
  return cleaned || null;
}

function shareNum(value: number): string {
  return Number.isInteger(value) ? value.toString() : `${value}`;
}

/**
 * One-line share text from detail fields only (never `original_text`):
 * township, ward, address, land, document, price + price type, notes.
 */
export function buildPropertyShareText(property: Property): string {
  let land: string | null = null;
  if (property.land_width != null || property.land_length != null) {
    const unit = property.land_unit?.trim() || "ft";
    if (property.land_width != null && property.land_length != null) {
      land = `မြေ ${shareNum(property.land_width)} × ${shareNum(property.land_length)} ${unit}`;
    } else {
      const single = shareNum((property.land_width ?? property.land_length)!);
      land = /[\u1000-\u109F]/.test(unit) ? `မြေ${single}${unit}` : `မြေ ${single} ${unit}`;
    }
  }

  let price: string | null = null;
  if (property.price_lakhs != null) {
    const type = priceTypeLabel(property.price_type, {
      negotiable: "ညှိနှိုင်း",
      exact: "ပြတ်စျေး",
      auction: "ပွဲထုတ်",
    });
    price = [`${shareNum(property.price_lakhs)} သိန်း`, type].filter(Boolean).join(" ");
  }

  const segments = [
    shareSegment(property.township),
    shareSegment(property.ward),
    shareSegment(property.address),
    land,
    shareSegment(property.document_type),
    price,
    shareSegment(property.notes),
  ].filter((s): s is string => Boolean(s));

  if (segments.length === 0) return shareSegment(property.title) ?? "";
  return toMyanmarDigits(segments.join("၊ "));
}

export function parseOptionalNumber(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

export function parseOptionalInt(value: string): number | null {
  const n = parseOptionalNumber(value);
  if (n == null) return null;
  return Math.trunc(n);
}
