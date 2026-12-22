import { isTruffleCollectionPlate } from "@/lib/truffle-collection";

export default function TruffleCollectionDescription({ productId }: { productId: string }) {
  if (!isTruffleCollectionPlate(productId)) return null;

  return (
    <div className="space-y-2.5 font-body text-copy leading-[1.5] lg:space-y-3 lg:leading-relaxed text-stone-800">
      <p>Уникальная маленькая коллекция, посвящённая домашним животным и большой любви к ним.</p>
      <p>Все тарелки — это ручная работа, поэтому каждое изделие отличается, создавая особенный и неповторимый рисунок.</p>
      <p>
        Наша совместная работа с{" "}
        <strong><a className="underline underline-offset-4" href="https://truffle-centre.ru/">Центром</a> помощи животным и их людям «Трюфель».</strong>
      </p>
      <p>
        <em>
          Вы помогаете, даже когда этого не видно — с продажи каждой тарелки из этой коллекции мы отправляем{" "}
          <strong>1.000 рублей в благотворительный <a className="underline underline-offset-4" href="https://fond-nika.ru/">фонд помощи животным «НИКА»</a></strong>
        </em>
      </p>
    </div>
  );
}
