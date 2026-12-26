import Link from "next/link";
import PersonMark from "@/components/print/PersonMark";
import Money from "@/components/Money";
import { formatDuration } from "@/lib/time";
import type { ServiceListing } from "@/lib/marketplace";

export type CardData = Pick<ServiceListing, "title" | "category" | "description" | "startingPriceUsdc" | "deliveryDays" | "status"> & { by: string };

export function CardBody({ item }: { item: CardData }) {
  return (
    <>
      <span className="flex items-center justify-between gap-3 text-sm font-semibold text-muted">
        {item.category}
        {item.status === "paused" && <span className="chip chip-fuse">Paused</span>}
      </span>
      <h3 className="serif mt-3 text-2xl leading-tight wrap-anywhere">{item.title}</h3>
      <p className="mt-2 line-clamp-2 text-sm text-muted wrap-anywhere">{item.description}</p>
      <span className="mt-auto flex items-center gap-3 pt-6">
        <PersonMark name={item.by} />
        <span className="min-w-0 truncate text-sm font-semibold">{item.by}</span>
      </span>
      <span className="mt-4 flex items-baseline justify-between gap-3 border-t border-line pt-4">
        <span className="text-sm text-muted">
          From <Money amount={item.startingPriceUsdc} className="text-2xl text-ink" />
        </span>
        <span className="text-sm text-muted">{formatDuration(item.deliveryDays * 86400)}</span>
      </span>
    </>
  );
}

export default function ListingCard({ listing }: { listing: ServiceListing }) {
  return (
    <Link href={`/listings/${listing.id}`} className="card card-link h-full">
      <CardBody item={{ ...listing, by: listing.freelancer.displayName }} />
    </Link>
  );
}

export function ListingGrid({ listings }: { listings: ServiceListing[] | null }) {
  return (
    <ul className="index sm:grid-cols-2 lg:grid-cols-3" aria-busy={listings === null}>
      {listings === null
        ? [1, 2, 3].map((n) => <li key={n} className="skeleton" />)
        : listings.map((l) => (
            <li key={l.id}>
              <ListingCard listing={l} />
            </li>
          ))}
    </ul>
  );
}
