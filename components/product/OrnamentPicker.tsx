"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import Image from "@/components/ui/StoreImage";
import type { ornamentOptions } from "@/lib/ornaments";

type Options = ReturnType<typeof ornamentOptions>;

function Thumbnail({ option }: { option: Options[number] }) {
  return (
    <>
      {option.image && (
        <Image
          src={option.image}
          alt=""
          width={40}
          height={40}
          className="size-10 shrink-0 rounded-sm object-cover"
        />
      )}
      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{option.label}</span>
      {option.soldOut && (
        <span className="shrink-0 text-sm text-stone-600">Распродали</span>
      )}
    </>
  );
}

export default function OrnamentPicker({
  slug,
  options,
}: {
  slug: string;
  options: Options;
}) {
  const picker = useRef<HTMLDetailsElement>(null);
  const current = options.find((option) => option.slug === slug);

  useEffect(() => {
    function closeOutside(event: Event) {
      const element = picker.current;
      if (element?.open && !element.contains(event.target as Node))
        element.open = false;
    }
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("focusin", closeOutside);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("focusin", closeOutside);
    };
  }, []);

  if (!current) return null;
  return (
    <details
      ref={picker}
      className="group relative font-body text-ui text-stone-900"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.currentTarget.open = false;
          event.currentTarget.querySelector("summary")?.focus();
        }
      }}
    >
      <summary className="flex items-center gap-3 p-2 pr-5 border border-stone-400 rounded-sm cursor-pointer list-none [&::-webkit-details-marker]:hidden">
        <span className="sr-only">Выбрать игрушку. Сейчас выбрана </span>
        <Thumbnail option={current} />
        <span
          aria-hidden
          className="size-2.5 shrink-0 rotate-45 border-b border-r group-open:rotate-225"
        />
      </summary>
      <div className="absolute inset-x-0 top-full z-20 mt-1 max-h-[min(22rem,45vh)] overflow-y-auto rounded-sm border border-stone-200 bg-white shadow-md">
        {options
          .filter((option) => option.slug !== slug)
          .map((option) => (
            <Link
              key={option.slug}
              href={`/product/${option.slug}`}
              prefetch={false}
              className="flex items-center gap-3 p-2 hover:bg-stone-100 focus-visible:bg-stone-100"
            >
              <Thumbnail option={option} />
            </Link>
          ))}
      </div>
    </details>
  );
}
