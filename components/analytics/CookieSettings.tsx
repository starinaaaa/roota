"use client";
export default function CookieSettings() {
  return (
    <button
      type="button"
      className="underline underline-offset-2"
      onClick={() => window.dispatchEvent(new Event("roota-cookie-settings"))}
    >
      Изменить согласие на аналитику
    </button>
  );
}
