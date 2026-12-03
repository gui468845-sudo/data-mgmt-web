# React web — login, insert data, view data

Step-by-step guide to build a **new React website** for this Flutter app.

The website talks to the **same Supabase project** as the phone app. Login, insert, and view all use that database. Do not put this React app inside the Flutter project. Create it in a **new folder**.

Live project folder: `d:\kzw\New folder\data-mgmt-web` (Next.js).

---

## Step 1 — Install Node.js

Install the LTS version from [https://nodejs.org](https://nodejs.org).

Check in PowerShell:

```powershell
node -v
npm -v
```

You need Node 18 or newer.

---

## Step 2 — Create a React project

Open PowerShell. Create the site **next to** this Flutter folder, not inside `lib/` or `web/`.

```powershell
cd "d:\kzw\New folder"
npm create vite@latest data-mgmt-web -- --template react
cd data-mgmt-web
npm install
npm install @supabase/supabase-js react-router-dom
```

(If the project already exists as Next.js under `data-mgmt-web`, skip create and use `npm run dev` there.)

Start it later with:

```powershell
npm run dev
```

The local URL is usually `http://localhost:5173` (Vite) or `http://localhost:3000` (Next.js).

---

## Step 3 — Connect React to Supabase

Create `src/supabase.js` (or the project’s Supabase client files):

```js
import { createClient } from '@supabase/supabase-js'

export const supabase = createClient(
  'PASTE_PROJECT_URL_HERE',
  'PASTE_ANON_OR_PUBLISHABLE_KEY_HERE',
)
```

In the [Supabase dashboard](https://supabase.com/dashboard):

1. Open this same project the phone app uses
2. **Project Settings → API**
3. Copy **Project URL** into `PASTE_PROJECT_URL_HERE`
4. Copy **anon public** (or publishable key) into `PASTE_ANON_OR_PUBLISHABLE_KEY_HERE`

Do not copy the service role key.

Then in **Authentication → URL Configuration** add:

- `http://localhost:5173` or `http://localhost:3000`
- your live domain later

---

## Step 4 — Branding (logo + background)

Use the same brand assets as the Flutter app (`acess/images/`):

| Asset | Flutter path | Web path |
|---|---|---|
| Logo | `mann_kanthar_logo_corrected.png` | `public/brand/logo.png` |
| Background | `Golden Pagoda Cityscape Reflections.png` | `public/brand/background.png` |

Copy them into the web project:

```powershell
New-Item -ItemType Directory -Force -Path "d:\kzw\New folder\data-mgmt-web\public\brand"
Copy-Item "d:\kzw\New folder\Real-Estate\acess\images\mann_kanthar_logo_corrected.png" "d:\kzw\New folder\data-mgmt-web\public\brand\logo.png"
Copy-Item "d:\kzw\New folder\Real-Estate\acess\images\Golden Pagoda Cityscape Reflections.png" "d:\kzw\New folder\data-mgmt-web\public\brand\background.png"
```

Use them like the phone app:

- **Login page** — full-bleed background image + navy gradient overlay + centered logo (`MANN KANTHAR` / Real Estate)
- **App header** — small logo next to the brand name
- **Site chrome** — soft background image under page content (same photo)

### Browser URL logo (favicon) — now use the logo

The small icon in the browser tab / address bar must be the brand logo, **not** the default Next.js/React icon:

1. Delete the default `src/app/favicon.ico` (leaving it in place keeps the default URL logo).
2. Add resized copies of `public/brand/logo.png` (1800×1800) as the Next.js icon file conventions:
   - `src/app/icon.png` (512×512) — browser tab / URL logo
   - `src/app/apple-icon.png` (180×180) — Apple touch icon
3. Do **not** also set `metadata.icons` in `src/app/layout.tsx` — Next.js emits the `<link rel="icon">` tags from `icon.png` / `apple-icon.png` automatically.

Verify after `npm run build` + `npm run start`: `/icon.png` and `/apple-icon.png` return `200`, `/favicon.ico` returns `404`, and the browser tab shows the Mann Kanthar logo.

Brand colors (match Flutter `AppColors`):

- Navy `#0B2D6B`
- Gold `#D4AF37`
- Page wash `#E6ECF5`
- Accent blue `#1E63F0`

---

## Step 5 — Login page

Create the login route (`/login`).

Use email + password (same accounts as the phone app):

```js
const { error } = await supabase.auth.signInWithPassword({
  email,
  password,
})
```

Do **not** add a public register page. Self-signup is disabled; only Flutter admins create accounts (Profile → Create user).

Keep the session:

```js
const { data } = await supabase.auth.getSession()
supabase.auth.onAuthStateChange((_event, session) => {
  // save session; if null, send user to /login
})
```

Sign out:

```js
await supabase.auth.signOut()
```

Password must be at least 8 characters (same rule as the Flutter app).

If the user is not logged in, send them to `/login`. If they are logged in, send them to `/properties`.

---

## Step 6 — View inserted data (property list)

Table: `properties`

Authenticated users share the same property list (RLS select is open to the team, same as the phone app). Do **not** filter by `user_id` when listing or opening a property.

```js
const { data, error } = await supabase
  .from('properties')
  .select('*')
  .eq('status', 'available')
  .order('township_id', { ascending: true })
  .order('ward', { ascending: true })
  .order('created_at', { ascending: false })
```

Show each row:

- title
- township / ward
- `price_lakhs`
- `offer_type` (`sale` / `rent`)
- `status`

Click a card → detail page.

Load one property:

```js
const { data } = await supabase
  .from('properties')
  .select('*')
  .eq('id', propertyId)
  .single()
```

Phone numbers are not on `properties`. They live on `contacts` + `property_contacts`:

```js
const { data } = await supabase
  .from('property_contacts')
  .select('contacts(phones)')
  .eq('property_id', propertyId)
```

Photos are in `property_media` (private bucket `property-media`):

```js
const { data: media } = await supabase
  .from('property_media')
  .select('*')
  .eq('property_id', propertyId)
  .order('sort_order')

const { data: signed } = await supabase.storage
  .from('property-media')
  .createSignedUrl(media[0].storage_path, 3600)
```

Mandalay dropdowns:

```js
await supabase.from('mandalay_townships').select('id, name_mm, name_en').order('id')
await supabase.from('mandalay_wards').select('id, township_id, name_mm').eq('township_id', townshipId)
```

### Property detail — like mobile (`/properties/:id`)

Match the Flutter `PropertyDetailScreen` — do **not** split the detail into separate Location / Building sections:

- **Media gallery first** — main photo + thumbnail strip, `index / total` counter (signed URLs as above).
- **One single summary card**:
  - Title with the sale/rent type beside it in the same heading: `title · အရောင်း`
  - Sold/Rented badge next to the title **only** when `status` is `sold` or `rented`
  - Price in large blue type, with the price type after it: `1500 သိန်း · ညှိနှိုင်း` (hide the whole price block when there is no price)
  - One row per field, **empty rows hidden**: township, ward, address, structure, land (`width × length ft`, only when both are set), direction, document type, grant term, notes
  - Direction shows the may-tin flag: `direction · မေးတင်` when `may_tin` is true (just `မေးတင်` when there is no direction)
- **Phone card** (separate, only when phones exist): numbers from `contacts` + `property_contacts`, joined with `, `
- **Original ad card**: show `originalAdBodyForDisplay(original_text)` — the stored text with poster role-only lines (`ပိုင်ရှင်`, `အကျိုးဆောင်`, `Owner: …`, `Agent - …`) removed for display. The **Copy** button copies the **full stored** `original_text` and shows a ✓ Copied state for 2 seconds.
- **Actions (same as mobile)**:
  - `Mark as sold out` — one tap, no confirm, only while `available`; afterwards show a `Marked as …` banner with **Undo** (back to `available`)
  - `Mark as rented` / `Mark as available` / `Archive` — ask with a confirm dialog first; a status change never deletes the record
  - Share — Web Share API with the mobile one-line share text (township, ward, address, land, document, price + price type, notes — **never** `original_text`), falling back to copying that text + page URL
  - Favorite ★ — toggles the current user's `favorites` row (`upsert` / `delete` by `user_id` + `property_id`)
  - Edit → `/properties/:id/edit`; Delete — confirm, remove storage files (`storage_path`, `thumbnail_path`) first, then delete the row

Status update (shared by all status actions):

```js
await supabase.from('properties').update({ status }).eq('id', propertyId)
```

---

## Step 7 — Insert data (new property)

Create a form page `/properties/new`.

On Save, insert into `properties`. You must set `user_id` to the current user:

```js
const { data: { user } } = await supabase.auth.getUser()

const { data, error } = await supabase
  .from('properties')
  .insert({
    user_id: user.id,
    title,
    price_lakhs,
    price_type,      // 'negotiable' | 'exact' | 'auction', only when price set
    offer_type,      // 'sale' | 'rent' | 'sale_rent' | 'pawn'
    structure_type,  // 'RC' | 'Steel Structure' | 'နံကပ်' | 'ပျဉ်ထောင်' | 'ကျောက်ပြားကာ' | 'ထရံ' | 'မြေကွက်'
    township,        // Myanmar name from dropdown
    ward,
    township_id,
    ward_id,
    address,
    land_width,
    land_length,
    land_unit: 'ft',
    direction,
    may_tin,
    document_type,   // composed from base + variant dropdowns (see below)
    grant_term,
    notes,
    status: 'available',
    original_text,
  })
  .select()
  .single()
```

Form fields — **exactly like the mobile Add Property form** (`PropertyFormScreen`), in this order:

1. **Title** — dropdown of the fixed presets only (`အရှေ့မြို့သစ်`, `အနောက်မြို့သစ်`, `ကျွဲဆည်ကန်`, `မဟာမြိုင်`, `ရဲမွန်တောင်`, `စက်မှု/သင်ပန်းကုန်း`, `ဧကကွက်`, `မြို့ထဲ/နန်းရှေ့`, `ဟိုတယ်/တည်းခိုခန်း+အငှား`, `ကွန်ဒို/တိုက်ခန်း+အငှား`). **Required**; free-text titles are not accepted. On edit, a legacy free-text title hydrates as unset.
2. **Price** — price (lakhs, optional, must be a valid number) + price type dropdown (`All` / `negotiable` / `exact` / `auction`); price type is saved only when a price is set.
3. **Type** — offer type (`All` / `sale` / `rent` / `sale_rent` / `pawn`) + structure type (`All` / `RC`, `Steel Structure`, `နံကပ်`, `ပျဉ်ထောင်`, `ကျောက်ပြားကာ`, `ထရံ`, `မြေကွက်` — these exact stored strings).
4. **Address** — township dropdown, ward dropdown (disabled until a township is picked, reset when township changes), address.
5. **Land** — land width / length, direction dropdown + `မေးတင်` (`may_tin`) checkbox beside it.
6. **Document** — two dropdowns like mobile: base (`ဂရံ`, `ဂရံ + စလစ်`, `စလစ်`, `ပုံစံ (၇)`, `အခြားနည်း`, `ရွာမြေ`) + variant (`မူရင်း` / `မိတ္တူ` / `အပေါ်ခြမ်း` / `အောက်ခြမ်း`, disabled without a base), composed into the stored `document_type` (`စလစ်` → `စလစ်မူရင်း`, `ဂရံ + စလစ်` fixed, `ဂရံ` + variant → `ဂရံ` / `ဂရံ (မိတ္တူ)` / `ဂရံ (အပေါ်ခြမ်း)` / `ဂရံ (အောက်ခြမ်း)`, other bases + `မိတ္တူ` → `<base> (မိတ္တူ)`) + grant term.
7. **Notes** (`notes`, with hint) and **original ad text** (`original_text`, tall field with hint).
8. **Media** — create: pick photos, preview them with remove (×) buttons and a count, upload after the row is created. Edit: the media editor below.

There is **no status field** on the form (new rows are `available`; edits keep the stored status — change status from the detail page), and no dropped columns (`property_code`, `property_type`, `city`, floors/beds/baths, solar, amenities, `deal_type`, phone on the create form). Save button text: `Create property` / `Save changes`.

### Save photos

```js
const path = `${user.id}/${property.id}/images/${crypto.randomUUID()}.jpg`

await supabase.storage.from('property-media').upload(path, file)

await supabase.from('property_media').insert({
  user_id: user.id,
  property_id: property.id,
  storage_path: path,
  media_type: 'image',
  sort_order: 0,
  file_name: file.name,
  file_size: file.size,
  mime_type: file.type,
})
```

Then open the new row: `/properties/{id}`.

---

## Step 7b — Update data (edit property, like mobile)

Create the edit page `/properties/:id/edit`. It reuses the **same form** as `/properties/new` (`mode: "edit"`), exactly like the Flutter app reuses `PropertyFormScreen` for add and edit.

1. **Load + prefill** — fetch the row by id (same `select('*').eq('id', propertyId).single()` as the detail page) and hydrate every field from it, including `notes` and the `may_tin` checkbox next to direction. Township/ward dropdowns preselect `township_id` / `ward_id` and reload wards for that township.
2. **Save = update by id** (never insert a new row, never change `user_id`):

```js
const { error } = await supabase
  .from('properties')
  .update({
    title,
    price_lakhs,
    price_type,      // 'negotiable' | 'exact' | 'auction'
    offer_type,      // 'sale' | 'rent' | 'sale_rent' | 'pawn'
    structure_type,
    township,        // Myanmar name from dropdown
    ward,
    township_id,
    ward_id,
    address,
    land_width,
    land_length,
    land_unit: 'ft',
    direction,
    may_tin,         // boolean, မေးတင် checkbox beside direction
    document_type,
    grant_term,
    notes,
    status,          // 'available' | 'sold' | 'rented' | 'archived'
    original_text,
  })
  .eq('id', propertyId)
```

3. **Media editor (edit only)** — like Flutter `PropertyMediaEditor`: existing photos/videos listed with thumbnail, file name and size (MB); **Add photos** / **Add videos** upload immediately (images ≤ 10 MB, videos ≤ 100 MB, into `images/` or `videos/` folders, `sort_order` after the current maximum); **Delete** asks for confirmation then removes the storage files + row; reorder with ↑ / ↓ buttons (web equivalent of drag-reorder) writing `sort_order` 0…n. New photos on the create form are appended the same way, with `sort_order` continuing after the current maximum.
4. **After save** go back to the detail page (`/properties/{id}`) and refresh it, so the list, detail, and phone app all show the updated row. Quick status-only changes (sold / rented / available / archived) do **not** need this form — use the detail-page actions in Step 6.

Do **not** collect dropped columns on the edit form either (`property_code`, `property_type`, `city`, floors/beds/baths, solar, amenities, `deal_type`, phone).

---

## Step 8 — Pages to build

| Route | Screen |
|---|---|
| `/login` | Email + password (logo + background) |
| `/properties` | List + search |
| `/properties/new` | Insert form |
| `/properties/:id` | View detail |
| `/properties/:id/edit` | Edit + save |

Do **not** build `/register`.

---

## Step 9 — Run and test

```powershell
cd "d:\kzw\New folder\data-mgmt-web"
npm run dev
```

1. Open the local URL from the terminal
2. Confirm login shows logo + Golden Pagoda background, and the browser tab (URL) icon is the Mann Kanthar logo — not the default Next.js icon
3. Sign in with the **same email/password** as the Android app
4. Add a property and save
5. You should see it on the list and on the phone app after refresh
6. Open a property: detail must match mobile — one summary card (title · sale/rent, price · price type, empty rows hidden, မေးတင် direction, notes), phone card, original ad with poster role lines hidden and a working Copy button
7. On the detail page, test Mark as sold (one tap + Undo), Mark as rented / available / Archive (confirm dialog), Favorite ★, and Share
8. Edit the property at `/properties/:id/edit`, save, and confirm the detail page and the phone app both show the update (plus any new photos appended)

---

## Step 10 — Production build

```powershell
npm run build
```

Upload the build output (`dist/` for Vite, `.next` / hosting export for Next) to Netlify, Cloudflare Pages, or Firebase Hosting.

Add the live URL in Supabase **Authentication → URL Configuration**.

---

## Tables this site uses

| Table | Use |
|---|---|
| `auth.users` / `profiles` | Login (profile is created by a trigger on signup) |
| `properties` | Insert and view listings |
| `contacts` + `property_contacts` | Phone numbers |
| `property_media` + storage `property-media` | Photos / videos |
| `mandalay_townships` + `mandalay_wards` | Location dropdowns |

All signed-in users can **read** the shared property list. Create / edit / delete still require the matching permission flags (same as the phone app).
