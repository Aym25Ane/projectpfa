interface JsonLdProps {
  data: Record<string, unknown>
}

export function JsonLd({ data }: JsonLdProps) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  )
}

export function buildProductJsonLd({
  name,
  description,
  image,
  sku,
  brand,
  price,
  currency = "MAD",
  availability = "https://schema.org/InStock",
  url,
  aggregateRating,
  review,
}: {
  name: string
  description: string
  image: string[]
  sku: string
  brand: string
  price: number
  currency?: string
  availability?: string
  url: string
  aggregateRating?: {
    ratingValue: number
    reviewCount: number
  }
  review?: Record<string, unknown>
}) {
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name,
    description,
    image,
    sku,
    brand: {
      "@type": "Brand",
      name: brand,
    },
    offers: {
      "@type": "Offer",
      price,
      priceCurrency: currency,
      availability,
      url,
      itemCondition: "https://schema.org/NewCondition",
    },
    ...(aggregateRating
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: aggregateRating.ratingValue,
            reviewCount: aggregateRating.reviewCount,
          },
        }
      : {}),
    ...(review ? { review } : {}),
  }
}

export function buildReviewJsonLd({
  author,
  reviewBody,
  ratingValue,
  itemName,
}: {
  author: string
  reviewBody: string
  ratingValue: number
  itemName: string
}) {
  return {
    "@context": "https://schema.org",
    "@type": "Review",
    reviewBody,
    reviewRating: {
      "@type": "Rating",
      ratingValue,
      bestRating: 5,
    },
    author: {
      "@type": "Person",
      name: author,
    },
    itemReviewed: {
      "@type": "Product",
      name: itemName,
    },
  }
}

export function buildFaqJsonLd(
  faqItems: Array<{ question: string; answer: string }>
) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqItems.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  }
}
