import type { Metadata } from "next";
import { abs } from "@/lib/site";

export const metadata: Metadata = {
  title: "Contact",
  description:
    "Book Sebastian Calle for fashion, portrait, or editorial photography and retouching. Available for sessions in Barcelona, Spain, and international assignments.",
  openGraph: {
    title: "Book a Session | Sebastian Calle",
    description:
      "Book Sebastian Calle for fashion, portrait, or editorial photography and retouching. Available for sessions in Barcelona, Spain, and international assignments.",
    url: abs("/contact"),
  },
};

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return children;
}
