import type { ReactNode } from "react";

export const CONTACT = "https://github.com/Khaleed2480/provabyte/issues";
export const UPDATED = "26 December 2026";

export type LegalSection = { title: string; body: ReactNode };

export function Points({ items }: { items: ReactNode[] }) {
  return (
    <ul className="mt-2 grid list-none gap-0 p-0">
      {items.map((item, i) => (
        <li key={i} className="border-t border-line py-3">{item}</li>
      ))}
    </ul>
  );
}

export default function LegalPage({ title, lede, sections }: { title: string; lede: string; sections: LegalSection[] }) {
  return (
    <main className="shell shell-read">
      <h1 className="page-title">{title}</h1>
      <p className="lede">{lede}</p>
      <p className="small">Last updated {UPDATED}</p>
      {sections.map((section, i) => (
        <section key={section.title} className="mt-10">
          <h2 className="mb-3 text-xl">
            <span className="mono mr-3 text-muted">{i + 1}</span>
            {section.title}
          </h2>
          {section.body}
        </section>
      ))}
    </main>
  );
}
