# Hanna Andraus — Portfolio + Media Kit — Design

Date: 2026-12-17
Status: approved by user 2026-12-17

## 1. Intent

Hanna Andraus is a Brazilian photographer, videomaker, storymaker and content creator
(shows/events coverage, music, lifestyle, "cultura & borogodó"). Her current portfolio is a
Canva site (https://andrauzcreative.my.canva.site/c-pia-de-portf-lio-criativo) that feels like
a template and does not do justice to her work.

We are replacing it with **two separate, much more creative web pages** that put her images
front and center:

| Page | Audience | What they must get from it |
|------|----------|----------------------------|
| **Portfolio** | **Produtoras** (production companies, event organizers, artists hiring show/event coverage) | Her eye and her projects, fast. "Can she shoot my event/artist?" |
| **Media kit** | **Marcas** (brands deciding on a creator partnership) | Who she is as a creator, her numbers and audience, what formats she sells, who she has worked with, how to contact. "Is she worth a partnership?" |

Both pages draw content from **both** of her Instagram profiles (user decision — do not split
one profile per page):
- `@hannaandraus` — personal/creator: ~6.4k followers, 85 posts; music, lifestyle & photography;
  highlights include `mkt`, `cupons` (brand deals), `shows`, `afropunk`, `looks`, `playlists`,
  `bahia`, `sp`, `rj`. Aesthetic: beach, Salvador, parties, Black/Afro-Brazilian culture, warm
  golden-hour colour.
- `@creativeandraus` — photography: ~670 followers, 6 posts; show/event photography
  (stage, red light, smoke, artists at the mic, crowd). Highlights are de-facto projects/clients:
  `PIPA`, `FRAGMENTOS`, `BK — C & R`, `VEIGH`, `FHIT`, `CHAMUSKA`. Posts use a poster-like
  white frame with a caption "Shot on ZV-E10 SONY / iPhone 16 Pro Max".

## 2. Goals, non-goals, anti-goals

**Goals**
- Feel like an Awwwards-level creative site, not a template. The photos are the show.
- A produtora understands her style and sees concrete projects within the first screen + one scroll.
- A brand finds numbers, formats and contact without hunting.
- Carry her personality: warm, playful, a bit of humor (current copy: "oi, prazer! :)", "✹").
- Works great **on a phone** — links are mostly opened from Instagram DMs / WhatsApp.
- Content (photos, text, numbers) can be updated by editing one data file, no layout code.

**Non-goals**
- No CMS / admin panel, no blog, no shop, no login, no analytics dashboard.
- No backend. Contact = links (email, Instagram), no contact form. **No WhatsApp.**

**Anti-goals (failure even if it "works")**
- Looks like Canva/Linktree/a generic template.
- Animations that hide, crop badly or delay the photos, or make the page slow on 4G.
- Interactions that only work with a mouse (dead on mobile).
- Media kit that reads like a corporate PDF and loses her personality.

## 3. Visual direction (references chosen by the user)

1. **https://jozue.fr/** — huge, bold grotesk type stating who she is
   (e.g. "fotógrafa + storymaker"), light off-white background, minimal chrome.
2. **https://vivmgmt.com/** — giant name/logotype with a strip/grid of portraits sliding behind
   and around it; roster-like presentation of work.
3. **https://jorgerieraflores.com/** — playfulness: photos you can drag around, an element that
   reacts to the cursor (eyes following), humor in copy.

Original spark: **https://www.yungbld.com/** — white page, giant type, scroll-driven 3D stack of
image cards. Use as an optional idea for project transitions, not mandatory.

Shared visual language across both pages:
- Light off-white background, near-black text; photos bring all the colour.
- One grotesk display face at very large sizes + one simple text face. Free, self-hosted fonts.
- Signature detail borrowed from her own posts: white "poster" frame with a small
  "Shot on <camera>" caption on featured photos.
- "✹" as a recurring glyph (from her current site).
- Pill-style minimal nav (as in yungbld/ViV): name left, links right, sticky.

## 4. Approaches considered

| | Approach | Trade-off | Decision |
|-|----------|-----------|----------|
| **A** | Hand-built static site in the repo (HTML/CSS/JS + GSAP), content in `content.json`, hosted on GitHub Pages | Full creative control, free hosting, uses the existing repo. Updates require editing the repo (user or Claude does it, not Hanna). | **Chosen by user** |
| B | Framer site Hanna edits herself | No code to update, but weaker animations, paid custom domain, repo unused. | Rejected |
| C | Code + headless CMS | Hanna could edit, but too much complexity for two pages. | Rejected |

## 5. Design (as decided)

### 5.1 Stack and structure (builder's call, stated here so it can be corrected)
- **Vite** multi-page build, vanilla JS (no framework), **GSAP** (ScrollTrigger, Draggable —
  GSAP and its plugins are free).
- Pages: `/` = portfolio, `/mediakit/` = media kit. Each links to the other.
- All copy, image lists and numbers in `src/content.json` (one file, two top-level keys
  `portfolio` and `mediakit`, plus shared `profile`/`contact`). Layout code reads from it.
- Images: originals go in `assets/originals/`, a build step generates responsive AVIF/WebP
  sizes; lazy-load everything below the fold.
- Deploy: GitHub Actions → GitHub Pages from `main` of
  `github.com/hannaandrausctt-byte/mediakit`.

### 5.2 Portfolio (for produtoras)
1. **Hero** — "HANNA ANDRAUS" giant + "fotógrafa + storymaker" (Josué scale); a strip of her
   strongest show photos sliding behind/around the type (ViV). Small line: city/base + "cobertura
   de shows e eventos".
2. **Projetos** — grouped by her existing categories (from the Canva site):
   - *Fotografia*: Cobertura de shows, Cobertura de eventos, Corporativo, Editorial.
   - *Vídeo*: Aftermovies, Criação de conteúdo, Edição de conteúdo (vertical 9:16 videos).
   Named projects from `@creativeandraus` highlights (PIPA, FRAGMENTOS, BK — C & R, VEIGH, FHIT,
   CHAMUSKA) appear inside these categories. List view with name + category + year; hover/tap
   reveals cover. Opening one shows a full-bleed gallery (photos + vertical video) with the
   poster-frame treatment.
3. **Playground** — lifestyle/retrato photos as a loose pile you can **drag/throw** (Jorge);
   on touch: swipe to shuffle the pile.
4. **Sobre** — short "oi, prazer! :)" text (adapted from current Canva site), photo of her.
5. **Contato** — big `andrauzfoto@gmail.com` + `@creativeandraus`; link to media kit.

### 5.3 Media kit (for marcas)
1. **Hero** — "HANNA ANDRAUS" + "creator · música, lifestyle & fotografia", portrait-led,
   same visual system, more colour from lifestyle photos.
2. **Números** — big animated counters, real data from `@hannaandraus` Insights
   (source: "Métricas — Mídia Kit" PDF, collected 17/12/2026). Stamp: "dados de dez/2026".
   - Headline trio: **11,7%** engajamento sobre visualizações · **5,2%** sobre seguidores
     (median post) · **155 mil** contas alcançadas em 30 dias.
   - Supporting: **6.402** seguidores; **360 mil** visualizações (30 d) / **1,35 mi** (90 d);
     **64,7%** das visualizações vêm de não seguidores (30 d; 72,9% em 90 d).
   - Growth since 15/09/2026: seguidores **+31%**, alcance **+58%**, visualizações **+62%**.
   - Do NOT show the 11,8% "média por seguidores" (inflated by one brand reel) nor lead with the
     610 mil viral reel as typical (typical reel ≈ 8 mil views). Honest, not inflated.
   - Optional: 18,4% contas engajadas ÷ alcançadas.
3. **Destaques** — top reels as a playable/visual list with views + engagement:
   2ZDinizz "faz um love song pra mim?" (317 mil, 24,0%), Febre90s (171 mil, 18,2%),
   Jorge Ben e alienígenas (161 mil, 16,2%), Fotos em show com o celular (610 mil, 10,1%).
   Argument for brands: Reels drive both reach (mostly non-followers) and interactions.
4. **Público** — audience split (age, gender, top cities) as simple bold graphics.
   **Data still missing** (only in the IG app) → section hidden until provided.
5. **O que eu faço** — formats she sells ("valores sob consulta") (e.g. publi feed/reels, stories, cobertura de evento,
   UGC, fotografia de produto/campanha), each with an example image/video.
6. **Marcas & cases** — brands she has done paid reels for: **Bruska** (33,7 mil views, 12,4%),
   **Crimports** (19,5 mil, 7,4%), **SanarFlix** (9,6 mil, 4,0%) — show logos; numbers per brand
   optional (builder shows views, not the lower engagement %). Lead case:
   **Bahia FM — Carnaval de Salvador 2026** (content strategy + real-time audiovisual coverage;
   coverage reached **9M+ people**; she also wrote the performance report). Others from `mkt` /
   `cupons` highlights. Creator videos (the 4 vertical videos on the Canva "creator" page)
   illustrate her content style here.
7. **Contato** — CTA "bora criar junto?" with `hannaandrausctt@gmail.com` + `@hannaandraus`
   (and `@creativeandraus`); link to portfolio.

### 5.4 Behaviour and quality bars
- Every pointer interaction has a touch equivalent; nothing essential is hover-only.
- `prefers-reduced-motion`: disable scroll-driven motion and dragging physics; static layout.
- All images have alt text in `content.json`. Keyboard navigable. Contrast AA for text.
- Performance target: LCP < 2.5 s on mid-range phone / 4G; total first-load JS < 150 KB gz.
- Language: Portuguese (pt-BR).

## 6. Constraints
- Repo: `github.com/hannaandrausctt-byte/mediakit` (public, currently empty). Access via the
  user's GitHub account `icaroiene`.
- Free hosting (GitHub Pages). No paid services required.
- Photos are Hanna's own work; she must supply originals in good resolution (Instagram copies
  are too compressed for full-bleed use).

## 7. Left to the builder
- Exact fonts (free grotesk), colours, easings, spacing scale.
- Exact `content.json` schema.
- Image pipeline tool choice, folder layout, Actions workflow details.
- Whether the yungbld 3D card-stack is used for project transitions.

## 8. Calls made after builder check (Claude's, correctable)
- **URL/routes:** no custom domain for now → site at `hannaandrausctt-byte.github.io/mediakit/`.
  Portfolio at that root; media kit at `/kit/` (avoids `/mediakit/mediakit/`). Vite `base`
  set from one config value so a custom domain can be added later without code changes.
- **Originals stay out of git.** Only web-sized derivatives (max ~2000 px long edge, quality
  tuned) are committed. A local script generates them from a git-ignored `originals/` folder.
- **Video:** short muted loops (≤ ~10 s, ≤ 5 MB, MP4/WebM) self-hosted; anything longer linked
  or embedded from YouTube (unlisted) / Instagram.
- **Content arrives later:** build first against a fixed `content.json` schema with placeholder
  images taken from her public Instagram (temporary, low-res), then a "swap in real content"
  phase.

## 9. Answered by the user (2026-12-17)
- **Prices:** "valores sob consulta" — formats listed without prices, CTA to contact.
- **Deadline:** none. Build both pages; no need to cut scope.
- **Content source for now:** photos and videos from her public Instagram profiles **and** from
  the current Canva portfolio. Insights numbers not yet provided → use public follower counts,
  mark reach/engagement/audience as placeholders until she sends prints.
- **Repo access:** `icaroiene` has **Write** (push OK) but not Admin. Before first deploy, Hanna
  either upgrades to Admin or enables Settings → Pages → Source: GitHub Actions herself.

- **Contacts:** portfolio → `andrauzfoto@gmail.com` + `@creativeandraus`. Media kit →
  `hannaandrausctt@gmail.com` + `@hannaandraus`. Old handle `@andrauzcreative` is dropped.
  No WhatsApp anywhere.

- **Insights:** provided via "Métricas — Mídia Kit" PDF (Dec 2026) — see §5.3.

## 10. Still open (not blocking)
- Audience demographics (age, gender, cities) — Público section hidden until provided.
- Saves on top reels; coupon results per brand (listed as "falta completar" in her PDF).
- Original high-res photos (Instagram/Canva copies used until then).
