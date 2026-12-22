import { bindPrepositions } from "@/lib/typography";
import StudioContactLink from "./StudioContactLink";

export function PartnerBuyLink({ partnerUrl }: { partnerUrl: string }) {
  return (
    <a href={partnerUrl} className="store-control block w-full bg-stone-900 px-8 py-4 text-center font-body text-ui uppercase tracking-[0.08em] text-stone-50 transition-colors hover:bg-stone-700">
        Купить у партнёра
      </a>
  );
}

export default function TruffleOrderDetails({ partnerUrl }: { partnerUrl: string }) {
  return (
    <>
      <div className="hidden lg:block"><PartnerBuyLink partnerUrl={partnerUrl} /></div>
      <p className="font-body text-ui leading-relaxed text-stone-700">
        {bindPrepositions("Заказ и оплату оформляет наш партнёр — центр помощи «Трюфель». Условия доставки, оплаты и возврата можно посмотреть ")}
        <a href={partnerUrl} className="underline underline-offset-4 hover:text-stone-900">на сайте партнёра</a>.
      </p>
      <StudioContactLink />
    </>
  );
}
