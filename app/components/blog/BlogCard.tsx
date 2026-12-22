import Link from "next/link";
import {
  calculateReadingTime,
  getPostContent,
  getPostFeatureImage,
  resolveArticleDates,
  type BlogPost,
} from "@/lib/blog";
import BlogImage from "./BlogImage";

export default function BlogCard({ post }: { post: BlogPost }) {
  const image = getPostFeatureImage(post);
  const dates = resolveArticleDates(post);
  const content = getPostContent(post);
  const readingTime = content ? calculateReadingTime(content) : null;
  const hasDate = Boolean(dates.publishedIso || dates.modifiedIso);

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-[var(--radius-card)] bg-raised shadow-[var(--shadow-raised)]">
      {image && (
        <BlogImage
          src={image}
          alt={post.title}
          href={`/blog/${post.slug}`}
          variant="card"
        />
      )}
      <div className="flex flex-1 flex-col p-6 md:p-7">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] font-medium text-ink-faint">
          {dates.isUpdated && dates.modifiedIso && dates.publishedIso ? (
            <span>
              Updated <time dateTime={dates.modifiedIso}>{dates.shortModifiedLabel}</time>
              <span aria-hidden> · </span>
              Published <time dateTime={dates.publishedIso}>{dates.shortPublishedLabel}</time>
            </span>
          ) : dates.publishedIso ? (
            <time dateTime={dates.publishedIso}>{dates.shortPublishedLabel}</time>
          ) : dates.modifiedIso ? (
            <span>
              Updated <time dateTime={dates.modifiedIso}>{dates.shortModifiedLabel}</time>
            </span>
          ) : null}
          {hasDate && readingTime && <span aria-hidden>·</span>}
          {readingTime && <span>{readingTime} min read</span>}
        </div>
        <h2 className="mt-4 font-display text-[clamp(23px,2.4vw,31px)] font-light leading-[1.18] text-ink text-balance">
          <Link href={`/blog/${post.slug}`} className="transition-colors group-hover:text-primary">
            {post.title}
          </Link>
        </h2>
        <p className="mt-4 line-clamp-3 text-[14px] font-light leading-7 text-ink-muted">
          {post.excerpt ||
            post.metaDescription ||
            "Equipment planning insight from the Regenis Life editorial team."}
        </p>
        <Link
          href={`/blog/${post.slug}`}
          className="mt-7 inline-flex items-center gap-2 self-start text-[13px] font-semibold text-primary transition-colors hover:text-primary-hover"
        >
          Read insight <span aria-hidden>→</span>
        </Link>
      </div>
    </article>
  );
}
