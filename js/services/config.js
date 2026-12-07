/* ==========================================================================
   SKELORA - site + admin configuration (the only file you edit to connect Supabase)

   supabaseUrl : Supabase > Project Settings > API > Project URL
   supabaseKey : the PUBLISHABLE / anon key ONLY. NEVER put a service_role or secret
                 key here: this file is public (website and admin both load it).

   While supabaseKey is empty, the website runs from js/data/defaults.js and the
   admin app shows a "not connected" screen. Run supabase/schema.sql once in the
   Supabase SQL editor to create tables, security policies and the storage bucket.
   ========================================================================== */
window.SKELORA_CONFIG = {
  supabaseUrl: "https://salodhmumebihqlybvne.supabase.co",
  supabaseKey: "",

  /* Storage bucket created by supabase/schema.sql */
  /* Production only: set by the build to "/api/enquiry" (Cloudflare Pages Function). Empty = direct Supabase insert. */
  enquiryEndpoint: "",

  /* Cloudflare Turnstile SITE key (public). Empty = no challenge. The secret key lives only in the Pages Function. */
  turnstileSiteKey: "",

  bucket: "site-media",

  /* Network timeout for content requests; on timeout the built-in content is used. */
  timeoutMs: 4500,

  /* Optional Google Analytics id (e.g. "G-XXXXXXXXXX"). Leave empty to disable. */
  gaId: ""
};
