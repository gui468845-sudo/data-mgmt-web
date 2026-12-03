"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type Locale = "en" | "my";

const STORAGE_KEY = "data-mgmt-locale";

const messages = {
  en: {
    brand: "Mann Kanthar",
    navProperties: "Properties",
    navAddNew: "Add new",
    signOut: "Sign out",
    signOutTitle: "Sign out?",
    signOutMessage: "You will need to sign in again to manage properties.",
    cancel: "Cancel",
    confirm: "Confirm",
    pleaseWait: "Please wait…",
    propertiesTitle: "Properties",
    propertiesSubtitle: "Same shared listings as the phone app.",
    addProperty: "Add property",
    searchPlaceholder: "Search title, township, ward…",
    statusAvailable: "Available",
    statusSold: "Sold",
    statusRented: "Rented",
    statusArchived: "Archived",
    statusAll: "All statuses",
    noProperties: "No properties found",
    noPropertiesEmpty: "Add your first property to get started.",
    noPropertiesFilter: "Try a different search or status filter.",
    showing: "Showing {shown} of {total}",
    loadMore: "Load more",
    edit: "Edit",
    delete: "Delete",
    deleteTitle: "Delete property?",
    deleteMessage: "This will permanently delete the property and its media.",
    back: "Back",
    backToProperties: "Back to properties",
    sectionPricing: "Pricing",
    sectionLocation: "Location",
    sectionBuilding: "Building",
    sectionContact: "Contact",
    originalAd: "Original ad text",
    labelPrice: "Price",
    labelOffer: "Offer",
    labelStatus: "Status",
    labelArea: "Area",
    labelAddress: "Address",
    labelStructure: "Structure",
    labelLand: "Land",
    labelDirection: "Direction",
    labelDocumentType: "Document type",
    labelGrantTerm: "Grant term",
    labelPhone: "Phone",
    offerSale: "Sale",
    offerRent: "Rent",
    offerSaleRent: "Sale + Rent",
    offerPawn: "Pawn",
    auction: "auction",
    markAsSold: "Mark as sold out",
    markAsRented: "Mark as rented",
    markAsAvailable: "Mark as available",
    archive: "Archive",
    markedAs: "Marked as {status}",
    undo: "Undo",
    favorite: "Important",
    share: "Share",
    copy: "Copy",
    copied: "Copied",
    confirmMarkSoldTitle: "Mark as sold out?",
    confirmMarkSoldMessage: "This property will be shown as Sold Out. The record will not be deleted and you can change the status later.",
    confirmMarkRentedTitle: "Mark as rented?",
    confirmMarkRentedMessage: "This property will be shown as Rented. The record will not be deleted and you can change the status later.",
    confirmMarkAvailableTitle: "Mark as available?",
    confirmMarkAvailableMessage: "This property will be shown as Available again.",
    confirmArchiveTitle: "Archive property?",
    confirmArchiveMessage: "This property will be archived. The record will not be deleted and you can change the status later.",
    fieldNotes: "Notes",
    mayTin: "မေးတင်",
    newProperty: "New property",
    editProperty: "Edit property",
    formSubtitle: "Saves to the same Supabase tables as the phone app.",
    save: "Save",
    saving: "Saving…",
    untitled: "Untitled property",
    negotiable: "negotiable",
    exact: "exact",
    lakhs: "lakhs",
    yes: "Yes",
    no: "No",
    language: "Language",
    fieldTitle: "Title",
    fieldPriceLakhs: "Price (lakhs)",
    fieldPriceType: "Price type",
    fieldOfferType: "Sale / Rent",
    fieldStructureType: "Structure type",
    fieldTownship: "Township",
    fieldWard: "Ward",
    fieldAddress: "Address",
    fieldLandWidth: "Land width (ft)",
    fieldLandLength: "Land length (ft)",
    fieldDirection: "Direction",
    fieldDocumentType: "Document type",
    fieldGrantTerm: "Grant term",
    fieldStatus: "Status",
    fieldOriginalText: "Original ad text",
    fieldPhotos: "Photos",
    filesSelected: "{count} file(s) selected",
    optionNegotiable: "Negotiable",
    optionExact: "Exact",
    optionAuction: "Auction",
    invalidNumber: "Invalid number",
    chooseTitle: "Choose a title",
    documentVariant: "Original / Copy / Front / Back",
    addPhotos: "Add photos",
    addVideos: "Add videos",
    media: "Media",
    photo: "Photo",
    video: "Video",
    noMediaYet: "No photos or videos yet",
    deleteMedia: "Delete media?",
    uploadingMedia: "Uploading…",
    imagesCount: "Images ({count})",
    saveChanges: "Save changes",
    createProperty: "Create property",
    filterAll: "All",
    labelType: "Type",
    fieldNotesHint: "Add notes...",
    fieldOriginalAdHint: "Paste the original listing text here...",
  },
  my: {
    brand: "မန်းကံသာ",
    navProperties: "အိမ်ခြံမြေများ",
    navAddNew: "အသစ်ထည့်ရန်",
    signOut: "ထွက်ရန်",
    signOutTitle: "ထွက်မလား?",
    signOutMessage: "အိမ်ခြံမြေများ စီမံရန် ထပ်မံ ဝင်ရောက်ရပါမည်။",
    cancel: "ပယ်ဖျက်",
    confirm: "အတည်ပြု",
    pleaseWait: "ခဏစောင့်ပါ…",
    propertiesTitle: "အိမ်ခြံမြေများ",
    propertiesSubtitle: "ဖုန်းအက်ပ်နှင့် တူညီသော မျှဝေစာရင်းများ။",
    addProperty: "အိမ်ခြံမြေ ထည့်ရန်",
    searchPlaceholder: "ခေါင်းစဉ်၊ မြို့နယ်၊ ရပ်ကွက် ရှာရန်…",
    statusAvailable: "ရရှိနိုင်",
    statusSold: "ရောင်းပြီး",
    statusRented: "ငှားပြီး",
    statusArchived: "သိမ်းဆည်းထား",
    statusAll: "အခြေအနေအားလုံး",
    noProperties: "အိမ်ခြံမြေ မတွေ့ပါ",
    noPropertiesEmpty: "စတင်ရန် ပထမဆုံး အိမ်ခြံမြေ ထည့်ပါ။",
    noPropertiesFilter: "ရှာဖွေမှု သို့မဟုတ် အခြေအနေ ပြောင်းကြည့်ပါ။",
    showing: "{total} မှ {shown} ပြသနေသည်",
    loadMore: "ထပ်ကြည့်ရန်",
    edit: "ပြင်ရန်",
    delete: "ဖျက်ရန်",
    deleteTitle: "အိမ်ခြံမြေ ဖျက်မလား?",
    deleteMessage: "အိမ်ခြံမြေနှင့် မီဒီယာများကို အပြီးဖျက်ပါမည်။",
    back: "နောက်သို့",
    backToProperties: "အိမ်ခြံမြေများသို့ ပြန်ရန်",
    sectionPricing: "ဈေးနှုန်း",
    sectionLocation: "တည်နေရာ",
    sectionBuilding: "အဆောက်အအုံ",
    sectionContact: "ဆက်သွယ်ရန်",
    originalAd: "မူရင်းကြော်ငြာစာသား",
    labelPrice: "ဈေး",
    labelOffer: "အမျိုးအစား",
    labelStatus: "အခြေအနေ",
    labelArea: "ဧရိယာ",
    labelAddress: "လိပ်စာ",
    labelStructure: "ဖွဲ့စည်းပုံ",
    labelLand: "မြေ",
    labelDirection: "ဦးတည်ချက်",
    labelDocumentType: "စာရွက်စာတမ်းအမျိုးအစား",
    labelGrantTerm: "ဂရံသက်တမ်း",
    labelPhone: "ဖုန်း",
    offerSale: "အရောင်း",
    offerRent: "အငှား",
    offerSaleRent: "အရောင်း + အငှား",
    offerPawn: "အပေါင်",
    auction: "ပွဲထုတ်",
    markAsSold: "ရောင်းကုန်ပြီဟု မှတ်မည်",
    markAsRented: "ငှားပြီးဟု မှတ်မည်",
    markAsAvailable: "ရရှိနိုင်သည်ဟု မှတ်မည်",
    archive: "သိမ်းဆည်းမည်",
    markedAs: "{status} အဖြစ် မှတ်ပြီးပါပြီ",
    undo: "ပြန်ဖျက်မည်",
    favorite: "အရေးကြီး",
    share: "မျှဝေရန်",
    copy: "ကူးယူရန်",
    copied: "ကူးယူပြီး",
    confirmMarkSoldTitle: "ရောင်းကုန်ပြီဟု မှတ်မလား?",
    confirmMarkSoldMessage: "ဤအိမ်ခြံမြေကို ရောင်းကုန်ပြီးအဖြစ် ပြပါမည်။ မှတ်တမ်းကို မဖျက်ပါ၊ နောက်မှ အခြေအနေ ပြန်ပြောင်းနိုင်ပါသည်။",
    confirmMarkRentedTitle: "ငှားပြီးဟု မှတ်မလား?",
    confirmMarkRentedMessage: "ဤအိမ်ခြံမြေကို ငှားပြီးအဖြစ် ပြပါမည်။ မှတ်တမ်းကို မဖျက်ပါ၊ နောက်မှ အခြေအနေ ပြန်ပြောင်းနိုင်ပါသည်။",
    confirmMarkAvailableTitle: "ရရှိနိုင်သည်ဟု မှတ်မလား?",
    confirmMarkAvailableMessage: "ဤအိမ်ခြံမြေကို ရရှိနိုင်သည်အဖြစ် ပြန်ပြပါမည်။",
    confirmArchiveTitle: "သိမ်းဆည်းမလား?",
    confirmArchiveMessage: "ဤအိမ်ခြံမြေကို သိမ်းဆည်းပါမည်။ မှတ်တမ်းကို မဖျက်ပါ၊ နောက်မှ အခြေအနေ ပြန်ပြောင်းနိုင်ပါသည်။",
    fieldNotes: "မှတ်ချက်",
    mayTin: "မေးတင်",
    newProperty: "အိမ်ခြံမြေ အသစ်",
    editProperty: "အိမ်ခြံမြေ ပြင်ရန်",
    formSubtitle: "ဖုန်းအက်ပ်နှင့် တူညီသော Supabase ဇယားများသို့ သိမ်းသည်။",
    save: "သိမ်းရန်",
    saving: "သိမ်းနေသည်…",
    untitled: "ခေါင်းစဉ်မဲ့ အိမ်ခြံမြေ",
    negotiable: "ညှိနှိုင်းနိုင်",
    exact: "တိကျ",
    lakhs: "သိန်း",
    yes: "ရှိ",
    no: "မရှိ",
    language: "ဘာသာစကား",
    fieldTitle: "ခေါင်းစဉ်",
    fieldPriceLakhs: "ဈေး (သိန်း)",
    fieldPriceType: "ဈေးအမျိုးအစား",
    fieldOfferType: "ရောင်း / ငှား",
    fieldStructureType: "ဖွဲ့စည်းပုံ အမျိုးအစား",
    fieldTownship: "မြို့နယ်",
    fieldWard: "ရပ်ကွက်",
    fieldAddress: "လိပ်စာ",
    fieldLandWidth: "မြေ အကျယ် (ပေ)",
    fieldLandLength: "မြေ အရှည် (ပေ)",
    fieldDirection: "ဦးတည်ချက်",
    fieldDocumentType: "စာရွက်စာတမ်းအမျိုးအစား",
    fieldGrantTerm: "ဂရံသက်တမ်း",
    fieldStatus: "အခြေအနေ",
    fieldOriginalText: "မူရင်းကြော်ငြာစာသား",
    fieldPhotos: "ဓာတ်ပုံများ",
    filesSelected: "ဖိုင် {count} ခု ရွေးထားသည်",
    optionNegotiable: "ညှိနှိုင်းနိုင်",
    optionExact: "တိကျ",
    optionAuction: "ပွဲထုတ်",
    invalidNumber: "ဂဏန်း မမှန်ကန်ပါ",
    chooseTitle: "ခေါင်းစဉ် ရွေးချယ်ပါ",
    documentVariant: "မူရင်း / မိတ္တူ / အပေါ် / အောက်",
    addPhotos: "ဓာတ်ပုံ ထည့်မည်",
    addVideos: "ဗီဒီယို ထည့်မည်",
    media: "မီဒီယာ",
    photo: "ဓာတ်ပုံ",
    video: "ဗီဒီယို",
    noMediaYet: "ဓာတ်ပုံ/ဗီဒီယို မရှိသေးပါ",
    deleteMedia: "မီဒီယာ ဖျက်မလား?",
    uploadingMedia: "တင်နေသည်…",
    imagesCount: "ဓာတ်ပုံများ ({count})",
    createProperty: "အိမ်ခြံမြေ ဖန်တီးမည်",
    filterAll: "အားလုံး",
    labelType: "အမျိုးအစား",
    fieldNotesHint: "မှတ်ချက်ရေးရန်...",
    fieldOriginalAdHint: "မူရင်းကြော်ငြာစာကို ဒီနေရာတွင် ထည့်သွင်းပါ...",
    saveChanges: "သိမ်းမည်",
  },
} as const;

export type MessageKey = keyof typeof messages.en;

type LocaleContextValue = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: MessageKey, vars?: Record<string, string | number>) => string;
};

const LocaleContext = createContext<LocaleContextValue | null>(null);

function readStoredLocale(): Locale {
  if (typeof window === "undefined") return "my";
  const stored = window.localStorage.getItem(STORAGE_KEY);
  return stored === "en" || stored === "my" ? stored : "my";
}

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("my");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setLocaleState(readStoredLocale());
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    document.documentElement.lang = locale;
    window.localStorage.setItem(STORAGE_KEY, locale);
  }, [locale, ready]);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
  }, []);

  const t = useCallback(
    (key: MessageKey, vars?: Record<string, string | number>) => {
      let text: string = messages[locale][key] ?? messages.en[key] ?? key;
      if (vars) {
        for (const [name, value] of Object.entries(vars)) {
          text = text.replaceAll(`{${name}}`, String(value));
        }
      }
      return text;
    },
    [locale],
  );

  const value = useMemo(
    () => ({ locale, setLocale, t }),
    [locale, setLocale, t],
  );

  return (
    <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
  );
}

export function useLocale() {
  const ctx = useContext(LocaleContext);
  if (!ctx) {
    throw new Error("useLocale must be used within LocaleProvider");
  }
  return ctx;
}
