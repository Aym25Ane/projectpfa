import { notFound } from "next/navigation"

import type { Metadata } from "next"

import { db } from "@/lib/prisma"
import {
  buildAbsoluteUrl,
  buildLocalizedPath,
  createCanonicalMetadata,
} from "@/lib/seo"

import { AffiliateLink } from "@/components/seo/affiliate-link"
import {
  JsonLd,
  buildFaqJsonLd,
  buildProductJsonLd,
  buildReviewJsonLd,
} from "@/components/seo/json-ld"

export const revalidate = 900

interface OfferPageProps {
  params: Promise<{ lang: string; id: string }>
}

async function getOfferData(id: number) {
  return db.product.findFirst({
    where: {
      id,
      isPublic: true,
      status: "AVAILABLE",
    },
    select: {
      id: true,
      name: true,
      description: true,
      code: true,
      images: true,
      sellingPrice: true,
      oldPrice: true,
      ratingStars: true,
      updatedAt: true,
      comments: {
        orderBy: {
          createdAt: "desc",
        },
        take: 1,
        select: {
          content: true,
          user: {
            select: {
              firstName: true,
              lastName: true,
            },
          },
        },
      },
      _count: {
        select: {
          comments: true,
        },
      },
    },
  })
}

export async function generateMetadata({
  params,
}: OfferPageProps): Promise<Metadata> {
  const { lang, id } = await params
  const offerId = Number(id)

  if (Number.isNaN(offerId)) {
    return createCanonicalMetadata({
      locale: lang,
      pathname: "/offers",
      title: "Offer not found",
      description: "The requested offer could not be found.",
      noIndex: true,
    })
  }

  const offer = await getOfferData(offerId)

  if (!offer) {
    return createCanonicalMetadata({
      locale: lang,
      pathname: "/offers",
      title: "Offer not found",
      description: "The requested offer could not be found.",
      noIndex: true,
    })
  }

  const pathname = `/offers/${offer.id}`
  const canonicalPath = buildLocalizedPath(pathname, lang)
  const image = offer.images[0] ?? "/images/logo.png"

  return {
    ...createCanonicalMetadata({
      locale: lang,
      pathname,
      title: `${offer.name} | Best Affiliate Offer`,
      description:
        offer.description?.slice(0, 155) ??
        `Compare price, reviews, and shipping details for ${offer.name}.`,
    }),
    openGraph: {
      type: "website",
      url: canonicalPath,
      title: `${offer.name} | Best Affiliate Offer`,
      description:
        offer.description?.slice(0, 155) ??
        `Compare price, reviews, and shipping details for ${offer.name}.`,
      images: [{ url: image }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${offer.name} | Best Affiliate Offer`,
      description:
        offer.description?.slice(0, 155) ??
        `Compare price, reviews, and shipping details for ${offer.name}.`,
      images: [image],
    },
  }
}

export default async function OfferDetailPage({ params }: OfferPageProps) {
  const { lang, id } = await params
  const offerId = Number(id)

  if (Number.isNaN(offerId)) {
    notFound()
  }

  const offer = await getOfferData(offerId)

  if (!offer) {
    notFound()
  }

  const offerPath = buildLocalizedPath(`/offers/${offer.id}`, lang)
  const absoluteOfferUrl = buildAbsoluteUrl(offerPath)

  const reviewAuthor =
    `${offer.comments[0]?.user.firstName ?? ""} ${offer.comments[0]?.user.lastName ?? ""}`.trim() ||
    "Verified Buyer"

  const reviewText =
    offer.comments[0]?.content ??
    "Great affiliate offer with competitive pricing and fast delivery."

  const productJsonLd = buildProductJsonLd({
    name: offer.name,
    description:
      offer.description ??
      `Discover details, latest price, and seller feedback for ${offer.name}.`,
    image:
      offer.images.length > 0
        ? offer.images
        : [buildAbsoluteUrl("/images/logo.png")],
    sku: offer.code,
    brand: "Maroc Affiliate",
    price: offer.sellingPrice,
    url: absoluteOfferUrl,
    aggregateRating:
      offer._count.comments > 0
        ? {
            ratingValue: Math.max(1, offer.ratingStars || 4),
            reviewCount: offer._count.comments,
          }
        : undefined,
    review:
      offer._count.comments > 0
        ? buildReviewJsonLd({
            author: reviewAuthor,
            reviewBody: reviewText,
            ratingValue: Math.max(1, offer.ratingStars || 4),
            itemName: offer.name,
          })
        : undefined,
  })

  const faqJsonLd = buildFaqJsonLd([
    {
      question: "How often is this offer updated?",
      answer: "This offer page is refreshed every 15 minutes using ISR.",
    },
    {
      question: "Are affiliate links disclosed?",
      answer:
        'Yes. All outgoing affiliate links use rel="nofollow sponsored" and open in a new tab.',
    },
  ])

  return (
    <main className="container mx-auto max-w-4xl px-4 py-10">
      <JsonLd data={productJsonLd} />
      <JsonLd data={faqJsonLd} />

      <article className="space-y-6">
        <header className="space-y-3">
          <p className="text-sm font-medium text-emerald-700">
            Top affiliate offer
          </p>
          <h1 className="text-3xl font-bold tracking-tight">{offer.name}</h1>
          <p className="text-muted-foreground">
            {offer.description ??
              "Compare pricing, quality, and fulfillment speed before you buy."}
          </p>
        </header>

        <section className="rounded-xl border bg-card p-5">
          <p className="text-sm text-muted-foreground">Current price</p>
          <p className="text-2xl font-bold">
            {offer.sellingPrice.toFixed(2)} MAD
          </p>
          {offer.oldPrice ? (
            <p className="text-sm text-muted-foreground line-through">
              {offer.oldPrice.toFixed(2)} MAD
            </p>
          ) : null}
        </section>

        <section className="rounded-xl border bg-card p-5">
          <h2 className="mb-2 text-xl font-semibold">
            Buy from affiliate partner
          </h2>
          <p className="mb-4 text-sm text-muted-foreground">
            This is an affiliate link. We may earn a commission at no extra cost
            to you.
          </p>
          <AffiliateLink
            href={`https://marocaffiliate.com/out/${offer.code}`}
            className="inline-flex items-center rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
            ariaLabel={`Buy ${offer.name} from affiliate partner`}
          >
            Go to partner offer
          </AffiliateLink>
        </section>
      </article>
    </main>
  )
}
