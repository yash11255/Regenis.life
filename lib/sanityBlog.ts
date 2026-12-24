import 'server-only';

export const SANITY_PROJECT_ID =
  process.env.NEXT_PUBLIC_SANITY_PROJECT_ID || 'qsbugfr9';
export const SANITY_DATASET =
  process.env.NEXT_PUBLIC_SANITY_DATASET || 'production';
export const SANITY_API_VERSION = '2026-02-01';

export interface SanityArticleRaw {
  _id: string;
  _createdAt?: string;
  _updatedAt?: string;
  siteId?: string;
  status?: string;
  title: string;
  slug: string;
  excerpt?: string;
  featuredImage?: string | null;
  author?: string | null;
  publishedAt?: string | null;
  updatedAt?: string | null;
  readingTime?: number | null;
  metaTitle?: string | null;
  metaDescription?: string | null;
  keywords?: string[] | null;
  faqs?: Array<{ question?: string; answer?: string }> | null;
  references?: Array<{ title?: string; publisher?: string; url?: string }> | null;
  body?: PortableTextBlock[] | null;
}

export interface PortableTextSpan {
  _type?: string;
  text?: string;
  marks?: string[];
}

export interface PortableTextMarkDef {
  _key?: string;
  _type?: string;
  href?: string;
}

export interface PortableTextBlock {
  _type?: string;
  _key?: string;
  style?: string;
  listItem?: 'bullet' | 'number';
  level?: number;
  children?: PortableTextSpan[];
  markDefs?: PortableTextMarkDef[];
  rows?: Array<{ _key?: string; cells?: string[] }>;
  url?: string;
  alt?: string;
  caption?: string;
  imageUrl?: string;
}

function escapeHtml(str = ''): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function extractYouTubeId(input?: string): string | null {
  if (!input) return null;
  const m = String(input).match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/,
  );
  if (m) return m[1];
  const trimmed = String(input).trim();
  return /^[\w-]{11}$/.test(trimmed) ? trimmed : null;
}

function renderSpans(block: PortableTextBlock): string {
  const markDefs = new Map<string, PortableTextMarkDef>();
  for (const def of block.markDefs || []) {
    if (def._key) markDefs.set(def._key, def);
  }

  return (block.children || [])
    .map((child) => {
      let html = escapeHtml(child.text || '').replace(/\n/g, '<br />');
      for (const mark of child.marks || []) {
        if (mark === 'strong') {
          html = `<strong>${html}</strong>`;
        } else if (mark === 'em') {
          html = `<em>${html}</em>`;
        } else if (mark === 'underline') {
          html = `<u>${html}</u>`;
        } else if (mark === 'code') {
          html = `<code>${html}</code>`;
        } else {
          const def = markDefs.get(mark);
          if (def && def._type === 'link' && def.href) {
            const href = escapeHtml(def.href);
            const isExt = /^https?:\/\//i.test(def.href);
            const extra = isExt ? ' target="_blank" rel="noopener noreferrer"' : '';
            html = `<a href="${href}"${extra}>${html}</a>`;
          }
        }
      }
      return html;
    })
    .join('');
}

export function portableTextToHtml(
  blocks?: PortableTextBlock[] | null,
  references?: Array<{ title?: string; publisher?: string; url?: string }> | null,
): string {
  if (!Array.isArray(blocks) || blocks.length === 0) return '';

  const out: string[] = [];
  let i = 0;

  while (i < blocks.length) {
    const block = blocks[i];
    if (!block) {
      i += 1;
      continue;
    }

    if (block._type === 'block' && block.listItem) {
      const listType = block.listItem;
      const tag = listType === 'number' ? 'ol' : 'ul';
      const items: string[] = [];
      while (i < blocks.length && blocks[i]?._type === 'block' && blocks[i]?.listItem === listType) {
        items.push(`<li>${renderSpans(blocks[i])}</li>`);
        i += 1;
      }
      out.push(`<${tag}>${items.join('')}</${tag}>`);
      continue;
    }

    if (block._type === 'block') {
      const inner = renderSpans(block);
      if (inner.trim()) {
        const st = block.style || 'normal';
        if (st === 'h2' || st === 'h3' || st === 'h4') {
          out.push(`<${st}>${inner}</${st}>`);
        } else if (st === 'blockquote') {
          out.push(`<blockquote><p>${inner}</p></blockquote>`);
        } else {
          out.push(`<p>${inner}</p>`);
        }
      }
    } else if (block._type === 'table') {
      const rows = block.rows || [];
      if (rows.length > 0) {
        const [headerRow, ...bodyRows] = rows;
        const thead = headerRow?.cells?.length
          ? `<thead><tr>${headerRow.cells.map((c) => `<th>${escapeHtml(c)}</th>`).join('')}</tr></thead>`
          : '';
        const tbody = bodyRows.length
          ? `<tbody>${bodyRows
              .map(
                (r) =>
                  `<tr>${(r.cells || []).map((c) => `<td>${escapeHtml(c)}</td>`).join('')}</tr>`,
              )
              .join('')}</tbody>`
          : '';
        out.push(`<div class="overflow-x-auto my-6"><table>${thead}${tbody}</table></div>`);
      }
    } else if (block._type === 'horizontalRule') {
      out.push('<hr />');
    } else if (block._type === 'image' && block.imageUrl) {
      const alt = escapeHtml(block.alt || '');
      const cap = block.caption ? `<figcaption>${escapeHtml(block.caption)}</figcaption>` : '';
      out.push(
        `<figure><img src="${escapeHtml(block.imageUrl)}" alt="${alt}" loading="lazy" decoding="async" />${cap}</figure>`,
      );
    } else if (block._type === 'youtube') {
      const ytId = extractYouTubeId(block.url);
      if (ytId) {
        const cap = block.caption ? `<figcaption>${escapeHtml(block.caption)}</figcaption>` : '';
        out.push(
          `<figure><iframe src="https://www.youtube-nocookie.com/embed/${ytId}" title="${escapeHtml(block.caption || 'Video')}" loading="lazy" allowfullscreen></iframe>${cap}</figure>`,
        );
      }
    }

    i += 1;
  }

  if (Array.isArray(references) && references.length > 0) {
    const validRefs = references.filter((r) => r?.title && r?.url);
    if (validRefs.length > 0) {
      const refLis = validRefs
        .map(
          (r) =>
            `<li><a href="${escapeHtml(r.url!)}" target="_blank" rel="noopener noreferrer">${escapeHtml(r.title!)}</a>${
              r.publisher ? ` — ${escapeHtml(r.publisher)}` : ''
            }</li>`,
        )
        .join('');
      out.push(`<h2>Clinical References</h2><ul>${refLis}</ul>`);
    }
  }

  return out.join('\n');
}

const PUBLISHED_FILTER =
  '_type == "article" && siteId == $siteId && status == "published" && !(_id in path("drafts.**")) && defined(slug.current) && (!defined(publishedAt) || publishedAt <= now()) && seo.noIndex != true';

const LIST_PROJECTION = `{
  _id,
  _createdAt,
  _updatedAt,
  siteId,
  status,
  title,
  "slug": slug.current,
  excerpt,
  "featuredImage": coverImage.asset->url,
  "author": author->name,
  publishedAt,
  updatedAt,
  readingTime,
  "metaTitle": seo.metaTitle,
  "metaDescription": seo.metaDescription,
  "keywords": seo.keywords
}`;

const DETAIL_PROJECTION = `{
  _id,
  _createdAt,
  _updatedAt,
  siteId,
  status,
  title,
  "slug": slug.current,
  excerpt,
  "featuredImage": coverImage.asset->url,
  "author": author->name,
  publishedAt,
  updatedAt,
  readingTime,
  "metaTitle": seo.metaTitle,
  "metaDescription": seo.metaDescription,
  "keywords": seo.keywords,
  faqs,
  references,
  body[]{
    ...,
    _type == "image" => {
      ...,
      "imageUrl": asset->url
    }
  }
}`;

export async function sanityQuery<T>(
  groq: string,
  params: Record<string, string | number> = {},
  revalidate = 60,
): Promise<T | null> {
  const host = revalidate === 0 ? 'api.sanity.io' : 'apicdn.sanity.io';
  const url = new URL(
    `https://${SANITY_PROJECT_ID}.${host}/v${SANITY_API_VERSION}/data/query/${SANITY_DATASET}`,
  );
  url.searchParams.set('query', groq);
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(`$${k}`, JSON.stringify(v));
  }

  try {
    const res = await fetch(url.toString(), {
      next: { revalidate },
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const payload = (await res.json()) as { result?: T };
    return payload.result ?? null;
  } catch {
    return null;
  }
}

export function mapSanityArticle(raw: SanityArticleRaw, includeBody = false) {
  return {
    _id: raw._id,
    id: raw._id,
    slug: raw.slug,
    title: raw.title,
    status: raw.status || 'published',
    excerpt: raw.excerpt || '',
    metaTitle: raw.metaTitle || undefined,
    metaDescription: raw.metaDescription || undefined,
    keywords: Array.isArray(raw.keywords) ? raw.keywords : [],
    author: raw.author || undefined,
    featuredImage: raw.featuredImage || undefined,
    coverImage: raw.featuredImage || undefined,
    image: raw.featuredImage || undefined,
    publishedAt: raw.publishedAt || raw._createdAt || undefined,
    createdAt: raw._createdAt || raw.publishedAt || undefined,
    updatedAt: raw.updatedAt || raw._updatedAt || raw.publishedAt || undefined,
    faqs: Array.isArray(raw.faqs) ? raw.faqs : undefined,
    ...(includeBody ? { content: portableTextToHtml(raw.body, raw.references) } : {}),
  };
}

export async function fetchSanityBlogList({
  siteId,
  page = 1,
  limit = 9,
  search = '',
  keyword = '',
  revalidate = 60,
}: {
  siteId: string;
  page?: number;
  limit?: number;
  search?: string;
  keyword?: string;
  revalidate?: number;
}) {
  const safePage = Math.max(1, page);
  const safeLimit = Math.max(1, Math.min(200, limit));
  const start = (safePage - 1) * safeLimit;
  const end = start + safeLimit;

  const extraFilters: string[] = [];
  const params: Record<string, string | number> = { siteId, start, end };

  if (search.trim()) {
    extraFilters.push('(title match $search || excerpt match $search || seo.metaDescription match $search)');
    params.search = `*${search.trim()}*`;
  }
  if (keyword.trim()) {
    extraFilters.push('$keyword in seo.keywords');
    params.keyword = keyword.trim();
  }

  const filter = [PUBLISHED_FILTER, ...extraFilters].join(' && ');
  const groq = `{
    "items": *[${filter}] | order(coalesce(publishedAt, _createdAt) desc) [$start...$end] ${LIST_PROJECTION},
    "total": count(*[${filter}])
  }`;

  const result = await sanityQuery<{ items: SanityArticleRaw[]; total: number }>(
    groq,
    params,
    revalidate,
  );

  if (!result) {
    return { success: false, data: [], totalPages: 1, currentPage: safePage, totalPosts: 0, status: 502 };
  }

  const totalPosts = Number(result.total || 0);
  const totalPages = Math.max(1, Math.ceil(totalPosts / safeLimit));
  return {
    success: true,
    data: (result.items || []).map((item) => mapSanityArticle(item, false)),
    totalPages,
    currentPage: safePage,
    totalPosts,
    status: 200,
  };
}

export async function fetchSanityBlogBySlug({
  siteId,
  slug,
  revalidate = 60,
}: {
  siteId: string;
  slug: string;
  revalidate?: number;
}) {
  if (!slug) return { success: false, data: null, status: 400 };
  const groq = `*[${PUBLISHED_FILTER} && slug.current == $slug][0] ${DETAIL_PROJECTION}`;
  const raw = await sanityQuery<SanityArticleRaw>(groq, { siteId, slug }, revalidate);
  if (!raw) return { success: false, data: null, status: 404 };
  return { success: true, data: mapSanityArticle(raw, true), status: 200 };
}

export async function fetchSanityAllSlugs(siteId: string, revalidate = 60) {
  const groq = `*[${PUBLISHED_FILTER}] | order(coalesce(publishedAt, _createdAt) desc) {
    "slug": slug.current,
    "updatedAt": coalesce(updatedAt, _updatedAt, publishedAt, _createdAt)
  }`;
  const rows = await sanityQuery<Array<{ slug: string; updatedAt: string | null }>>(
    groq,
    { siteId },
    revalidate,
  );
  return rows || [];
}
