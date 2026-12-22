import Link from "next/link";

export default function StudioContactLink() {
  return (
    <Link href="/contacts" className="store-control w-full border border-stone-300 px-8 py-4 text-center font-body text-ui uppercase tracking-[0.08em] text-stone-700 transition-all duration-300 hover:border-stone-900 hover:bg-stone-900 hover:text-stone-50">
      Связаться со студией
    </Link>
  );
}
