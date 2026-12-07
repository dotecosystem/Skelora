# SKELORA Institute: website + Admin app

One repository, two apps, one Supabase backend.

* **Website**: `index.html` (single page, hash routes such as `#/about`, `#/courses/tally-prime`).
* **Admin app**: `admin/` (installable PWA with login). Edit text, courses, banners, gallery, videos,
  brochure, phone numbers, hiring partners, testimonials, articles, and see visitor analytics and storage use.
* **Backend**: Supabase (Auth + Postgres + Storage), set up by one SQL file: `supabase/schema.sql`.

Anything saved in the admin app appears on the live website without uploading files to GitHub again.
If Supabase is not configured (or is down) the website still works from the built-in content in `js/data/defaults.js`.

## Folder structure (53 files)

```
index.html                  website entry point
css/main.css                all website styles
js/main.js                  router + behaviours (carousel, lightbox, flip cards, forms)
js/components/              header/footer/sections, navigation, About-page logo intro
js/pages/pages.js           every page (home, about, courses, blog, contact ...)
js/data/defaults.js         built-in content (also the "Import defaults" source)
js/data/logos.js            built-in brand marks for hiring partners
js/services/config.js       <-- the ONE file you edit (Supabase URL + publishable key)
js/services/api.js          loads content from Supabase, saves enquiries, counts visits
assets/                     images, brand layers, fonts, software logos, gallery, icons
admin/                      Admin PWA: index.html, admin.js, admin.css, sw.js, manifest, icons, vendor/supabase.js
supabase/schema.sql         tables, security rules (RLS), analytics + storage functions, storage bucket
```

## Setup (one time, about 15 minutes)

1. **Create a Supabase project** at supabase.com (free plan is enough).
2. **Run the database script**: Supabase > *SQL Editor* > paste all of `supabase/schema.sql` > *Run*.
   It is safe to run again later.
3. **Create your admin login**: *Authentication > Users > Add user* (email + password, tick "Auto confirm").
   Then in the SQL editor run (use your email):
   ```sql
   insert into public.admins (user_id) select id from auth.users where email = 'YOUR-ADMIN-EMAIL';
   ```
   Only users in `public.admins` can change anything. Everyone else can only read published content,
   send enquiries and be counted as a visitor.
4. **Connect the apps**: Supabase > *Project Settings > API*. Copy the **Project URL** and the
   **publishable / anon key** into `js/services/config.js`.
   **Never** paste a `service_role` or secret key anywhere in this repository.
5. **Upload to GitHub**: open your repository on github.com > *Add file > Upload files* and drag in the whole
   folder contents. The project has 53 files, below GitHub's 100-files-per-upload limit, so it goes up in one go.
   Then *Settings > Pages > Deploy from branch (main, / root)*.
6. **First login**: open `https://YOUR-SITE/admin/`, sign in, go to *Settings & storage* and press
   **Import website defaults**. This copies the current banners, courses, software, gallery and hiring partners
   into the database so you can edit them.
7. **Install the Admin app**: in Chrome/Edge (Android or desktop) press *Install app* (sidebar) or the browser's
   install icon. On iPhone: Share > *Add to Home Screen*.

## Using the Admin app

| Section | What it does |
|---|---|
| Dashboard | visitors today / month / year, enquiries, 30-day graph |
| Website text & taglines | headline, taglines, intro texts, footer text |
| Contact & social | mobile number (used by every Call/WhatsApp button), email, address, map, social links |
| Brochure | upload the PDF visitors download |
| Banners / Courses / Software / Training modules / Hiring partners / Testimonials / Articles / Announcements | add, edit, hide, reorder, delete |
| Images & files | upload (auto-optimised), see size in KB/MB, pixel size and upload time, replace, delete, copy link |
| Gallery photos / Videos | photos, YouTube links (preview before saving) and uploaded videos. Each video is its own row, so editing one never changes the others |
| Analytics | daily (30 days), monthly (12 months), yearly (5 years) graphs, unique visitors, page views, top pages |
| Enquiries | read, search, WhatsApp, delete, export CSV |
| Settings & storage | connection status, storage and database used / remaining, file counts, limits, change password, log out |

Hiring partner logos: a few brands (DHL, FedEx, Emirates, Qatar Airways, Reliance, Tata) have a built-in mark.
For every other company upload its **official logo** in *Hiring partners > edit > Choose / upload*;
until then its name is shown as text. Use logos only with the company's permission and only list employers that
really have hired SKELORA learners.

## About page animation

`js/components/about-intro.js` + the `.about-*` rules in `css/main.css`. The layers are `assets/brand/logo-word.png`,
`logo-mark.png`, `logo-institute.png`. Visitors who prefer reduced motion see the final state immediately.

## Security notes

* The browser only ever holds the publishable key. All permissions come from Row Level Security in `schema.sql`.
* Admin pages require sign-in, the database re-checks `is_admin()` on every request, and storage uploads are
  limited to the admin and to images / PDF / MP4 / WebM (50 MB max per file).
* Page-view and enquiry inserts are validated by table constraints (length, phone format).
* Visits made from a browser that has logged in to the admin app are not counted in analytics.

## Troubleshooting

* *Admin says "Connect the backend"*: `supabaseKey` in `js/services/config.js` is empty.
* *"database is not set up yet"*: run `supabase/schema.sql`.
* *"This account is not an administrator"*: run the `insert into public.admins ...` statement for that email.
* *Changes not visible on the website*: the site caches content for 60 seconds per visitor; reload after a minute.
* *Replaced image looks old*: images are cached up to 5 minutes by the CDN.
* After editing admin files, change `VERSION` in `admin/sw.js` so installed apps update.


---
**Security & deployment (v6.5):** read `SECURITY.md`, `docs/MANUAL-STEPS.md`, `docs/ENVIRONMENT.md` and `docs/SECURITY-TEST-CHECKLIST.md`. Run the SQL files in `supabase/migrations/` in order (see MANUAL-STEPS). Do not deploy on GitHub Pages alone.
