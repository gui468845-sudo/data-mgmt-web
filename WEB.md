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
    price_type,      // 'negotiable' | 'exact'
    offer_type,      // 'sale' | 'rent'
    structure_type,  // 'RC' | 'brick' | 'wood' | 'steel' | 'other'
    township,        // Myanmar name from dropdown
    ward,
    township_id,
    ward_id,
    address,
    land_width,
    land_length,
    land_unit: 'ft',
    direction,
    document_type,
    grant_term,
    status: 'available',
    original_text,
  })
  .select()
  .single()
```

Suggested form fields (same as the phone app):

- Title
- Price (lakhs), price type, sale/rent, structure type
- Township, ward, address
- Land width / length, direction
- Document type, grant term
- Status, original ad text
- Photos

Do **not** collect dropped columns (`property_code`, `property_type`, `city`, floors/beds/baths, solar, amenities, `deal_type`, phone on the create form).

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
2. Confirm login shows logo + Golden Pagoda background
3. Sign in with the **same email/password** as the Android app
4. Add a property and save
5. You should see it on the list and on the phone app after refresh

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
