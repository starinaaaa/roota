import Link from "next/link";
import StoreImage from "@/components/ui/StoreImage";
import { formatPrice } from "@/lib/format-price";

type Plate = { id: string; href: string; name: string; price: number; image?: string | null };

export default function TruffleCollection({ plates }: { plates: Plate[] }) {
  if (!plates.length) return null;
  return (
    <section aria-labelledby="truffle-collection-heading" className="mx-auto max-w-[1440px] border-t border-stone-200 py-12 md:py-16">
      <h2 id="truffle-collection-heading" className="mb-8 font-display text-section text-stone-900">
        Другие тарелки коллекции
      </h2>
      <div className="grid grid-cols-2 gap-x-4 gap-y-8 md:gap-6 lg:grid-cols-4">
        {plates.map(plate => (
          <Link key={plate.id} href={plate.href} className="group min-w-0">
            <div className="store-media relative mb-4 aspect-square overflow-hidden bg-stone-100">
              {plate.image && <StoreImage src={plate.image} alt="" fill sizes="(max-width: 1023px) 45vw, 340px" className="object-cover" />}
            </div>
            <h3 className="font-display text-price text-stone-900 group-hover:underline">{plate.name}</h3>
            <p className="font-body text-ui text-stone-700">{formatPrice(plate.price)}</p>
          </Link>
        ))}
      </div>
    </section>
  );
}
