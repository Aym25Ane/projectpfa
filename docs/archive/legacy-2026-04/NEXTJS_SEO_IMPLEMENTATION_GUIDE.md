# marocaffiliate.com — Next.js App Router SEO Implementation Guide (2026)

## 1) Technical SEO (Metadata API for dynamic routes)

### Goals

- Use one trusted `metadataBase`
- Use title templates globally
- Generate dynamic canonical tags per offer page
- Add locale alternates (`hreflang`) automatically

### Implemented

- Global metadata base + robots defaults: [src/app/[lang]/layout.tsx](src/app/[lang]/layout.tsx)
- SEO helpers: [src/lib/seo.ts](src/lib/seo.ts)
- Dynamic metadata for offer route: [src/app/[lang]/offers/[id]/page.tsx](src/app/[lang]/offers/[id]/page.tsx)

### Pattern

```ts
export async function generateMetadata({ params }): Promise<Metadata> {
  const { lang, id } = await params
  const offer = await getOffer(id)

  return createCanonicalMetadata({
    locale: lang,
    pathname: `/offers/${id}`,
    title: `${offer.name} | Best Affiliate Offer`,
    description: offer.description,
  })
}
```

---

## 2) Indexing & Crawling (dynamic sitemap + robots)

### Goals

- Auto-include new public offers in `sitemap.xml`
- Include static key pages (`/`, `/offers`, `/blog`)
- Provide strict `robots.txt` disallow for private app paths

### Implemented

- Dynamic sitemap metadata route: [src/app/sitemap.ts](src/app/sitemap.ts)
- Dynamic robots metadata route: [src/app/robots.ts](src/app/robots.ts)

### Notes

- `sitemap.ts` now reads public offers from Prisma (`Product` where `isPublic = true` and `status = AVAILABLE`)
- Optional blog ingestion from `src/content/blog` or `content/blog` (`.md` / `.mdx`)

---

## 3) Performance & Vitals (LCP/CLS for next/image + next/font)

### Goals

- Guarantee explicit image sizing behavior
- Prioritize hero/LCP image
- Avoid font shift

### Implemented

- Hero image high priority + responsive sizing: [src/app/[lang]/\_components/landing-page-client.tsx](src/app/[lang]/_components/landing-page-client.tsx)
  - `priority`
  - `fetchPriority="high"`
  - `sizes="100vw"`
- Logo image responsive `sizes` added
- `next/font` is already configured in layout (Cairo + Lato), reducing CLS risk

### Practical rules

- LCP image: always `priority`, `fetchPriority="high"`, and correct `sizes`
- `fill` images: always include `sizes`
- Avoid `unoptimized` unless absolutely required
- Keep font subsets minimal and only needed weights

---

## 4) Affiliate-specific SEO (Structured Data + affiliate links)

### Goals

- Rich snippets via Schema.org (`Product`, `Review`, `FAQPage`)
- Compliant outgoing links: `nofollow sponsored`

### Implemented

- JSON-LD helpers/components: [src/components/seo/json-ld.tsx](src/components/seo/json-ld.tsx)
- Affiliate link wrapper: [src/components/seo/affiliate-link.tsx](src/components/seo/affiliate-link.tsx)
- Integrated in offer page: [src/app/[lang]/offers/[id]/page.tsx](src/app/[lang]/offers/[id]/page.tsx)

### Pattern

```tsx
<AffiliateLink href={partnerUrl}>Go to partner offer</AffiliateLink>
```

Outputs:

- `rel="nofollow sponsored noopener noreferrer"`
- `target="_blank"`
- `prefetch={false}`

---

## 5) Rendering strategy (ISR vs SSR)

### Recommended for marocaffiliate.com

- **ISR** for offer detail pages and list pages (price/stock update frequently but not every second)
  - Example now: `revalidate = 900` on offer page (15 min)
- **SSR** only when content is highly personalized or session-dependent
- **Static** for evergreen pages (about, legal, guides)

### Decision framework

- If data freshness tolerance is $\leq$ 15 min and route is public SEO route → ISR
- If route depends on user identity/cookies → SSR
- If route rarely changes → static

---

## 6) 2026 readiness (AI Overviews / SGE / RAG)

### BLUF + semantic HTML requirements

- Start each page with a direct answer paragraph (`<p>`) after `<h1>`
- Use `h2/h3` hierarchy and short scannable sections
- Add factual bullet blocks for:
  - price
  - key differentiators
  - shipping speed
  - return policy
- Keep structured data aligned with visible content
- Add FAQ section with concise answers (already scaffolded in offer page)

### RAG-friendly formatting

- Use stable entities: product name, SKU/code, price, currency, availability
- Keep units and formatting consistent (`MAD`, delivery days)
- Avoid ambiguous pronouns in critical specs

---

## High Priority Checklist (Dev Execution)

- [x] Add centralized SEO helpers (`metadataBase`, canonical, hreflang): [src/lib/seo.ts](src/lib/seo.ts)
- [x] Add dynamic `robots.ts`: [src/app/robots.ts](src/app/robots.ts)
- [x] Add dynamic `sitemap.ts`: [src/app/sitemap.ts](src/app/sitemap.ts)
- [x] Add dynamic offer route metadata and canonical tags: [src/app/[lang]/offers/[id]/page.tsx](src/app/[lang]/offers/[id]/page.tsx)
- [x] Add Product/Review/FAQ JSON-LD support: [src/components/seo/json-ld.tsx](src/components/seo/json-ld.tsx)
- [x] Enforce `nofollow sponsored` on affiliate links: [src/components/seo/affiliate-link.tsx](src/components/seo/affiliate-link.tsx)
- [x] Improve hero image loading strategy for LCP/CLS: [src/app/[lang]/\_components/landing-page-client.tsx](src/app/[lang]/_components/landing-page-client.tsx)
- [x] Add canonical metadata on landing route: [src/app/[lang]/page.tsx](src/app/[lang]/page.tsx)

## Next actions (recommended)

- [ ] Add dedicated `/[lang]/offers/page.tsx` list page and include pagination canonicals
- [ ] Add `/[lang]/blog/[slug]/page.tsx` with `Article` JSON-LD
- [ ] Add Search Console + Bing Webmaster verification meta
- [ ] Add CI check to validate JSON-LD and sitemap freshness weekly
