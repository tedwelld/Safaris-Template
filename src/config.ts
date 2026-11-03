// Public contact values are supplied by Vite at build time.
export const supportEmail = (import.meta.env.VITE_EMAIL_SUPPORT || "admin@dovejourneytours.com").trim();
const whatsappNumber = (import.meta.env.VITE_WHATSAPP_NUMBER || "").replace(/\D/g, "");
const whatsappMessage = import.meta.env.VITE_WHATSAPP_MESSAGE || "";
export const whatsappUrl = whatsappNumber
  ? `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(whatsappMessage)}`
  : "";

function developerCreditUrl(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z0-9.-]+\.[a-z]{2,}([/?#].*)?$/i.test(trimmed)) return `https://${trimmed}`;
  const digits = trimmed.replace(/\D/g, "");
  return digits ? `https://wa.me/${digits}` : "";
}
export const poweredByWhatsappUrl = developerCreditUrl(import.meta.env.VITE_AXENTRA_WHATSAPP_NUMBER || "");
