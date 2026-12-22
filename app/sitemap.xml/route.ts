import { BUSINESS_URL } from "@/lib/business-config";
import { SEO_LAST_MODIFIED } from "@/lib/seo-content";
import { visibleEquipment } from "../data/equipment";
import { CATEGORIES } from "../data/categories";
import { fetchAllBlogSlugs, parseValidDate } from "@/lib/blog";

const XML_CONTENT_TYPE = "application/xml; charset=utf-8";

function escapeXml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function absoluteUrl(value: string) {
  return value.startsWith("http") ? value : `${BUSINESS_URL}${value}`;
}

function imageXml(image: string) {
  return `<image:image><image:loc>${escapeXml(absoluteUrl(image))}</image:loc></image:image>`;
}

function urlXml(
  loc: string,
  opts: { changefreq?: string; priority?: string; extra?: string; lastmod?: string | null } = {}
) {
  const {
    changefreq = "monthly",
    priority = "0.6",
    extra = "",
    lastmod = SEO_LAST_MODIFIED,
  } = opts;
  const lastmodLine = lastmod ? `\n  <lastmod>${escapeXml(lastmod)}</lastmod>` : "";
  return `<url>
  <loc>${escapeXml(loc)}</loc>${lastmodLine}
  <changefreq>${changefreq}</changefreq>
  <priority>${priority}</priority>${extra ? `\n  ${extra}` : ""}
</url>`;
}

export const dynamic = "force-static";
export const revalidate = 3600;

export async function GET() {
  const blogPosts = await fetchAllBlogSlugs();

  const latestBlogDate = blogPosts.reduce<Date | null>((latest, { updatedAt }) => {
    const validUpdated = parseValidDate(updatedAt);
    if (!validUpdated) return latest;
    return !latest || validUpdated.getTime() > latest.getTime() ? validUpdated : latest;
  }, null);

  const blogPostUrls = blogPosts
    .map(({ slug, updatedAt }) => {
      const validUpdated = parseValidDate(updatedAt);
      return urlXml(`${BUSINESS_URL}/blog/${slug}`, {
        changefreq: "monthly",
        priority: "0.7",
        lastmod: validUpdated ? validUpdated.toISOString() : null,
      });
    })
    .join("\n");

  const blogIndexLastmod = latestBlogDate
    ? latestBlogDate.toISOString()
    : SEO_LAST_MODIFIED;

  const staticUrls = [
    urlXml(BUSINESS_URL, {
      changefreq: "weekly",
      priority: "1.0",
      extra: imageXml("/Regenis.png"),
    }),
    urlXml(`${BUSINESS_URL}/equipment`, {
      changefreq: "weekly",
      priority: "0.9",
    }),
    urlXml(`${BUSINESS_URL}/equipment/all`, { changefreq: "weekly", priority: "0.8" }),
    urlXml(`${BUSINESS_URL}/about`, { changefreq: "monthly", priority: "0.6" }),
    urlXml(`${BUSINESS_URL}/contact`, { changefreq: "monthly", priority: "0.6" }),
    urlXml(`${BUSINESS_URL}/blog`, {
      changefreq: "weekly",
      priority: "0.8",
      lastmod: blogIndexLastmod,
    }),
    urlXml(`${BUSINESS_URL}/privacy`, {
      changefreq: "yearly",
      priority: "0.3",
      lastmod: "2026-09-30T00:00:00+05:30",
    }),
    urlXml(`${BUSINESS_URL}/terms`, {
      changefreq: "yearly",
      priority: "0.3",
      lastmod: "2026-09-30T00:00:00+05:30",
    }),
    urlXml(`${BUSINESS_URL}/disclaimer`, {
      changefreq: "yearly",
      priority: "0.3",
      lastmod: "2026-09-30T00:00:00+05:30",
    }),
  ].join("\n");

  const categoryUrls = CATEGORIES.map((c) =>
    urlXml(`${BUSINESS_URL}/equipment/category/${c.slug}`, {
      changefreq: "weekly",
      priority: "0.8",
    })
  ).join("\n");

  const productUrls = visibleEquipment
    .map((equipment) =>
      urlXml(`${BUSINESS_URL}/equipment/${equipment.id}`, {
        changefreq: "monthly",
        priority: "0.7",
        extra: imageXml(equipment.image),
      })
    )
    .join("\n");

  const parts = [staticUrls, categoryUrls, productUrls, blogPostUrls].filter(Boolean);

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${parts.join("\n")}
</urlset>`;

  return new Response(xml, {
    headers: {
      "Cache-Control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
      "Content-Type": XML_CONTENT_TYPE,
    },
  });
}
