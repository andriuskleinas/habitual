import { AuthHeader } from "@/components/auth-header";
import { SiteFooter } from "@/components/site-footer";

/** Shared frame for the plain-text pages: privacy, terms, support, deletion. */
export function LegalPage({
  title,
  intro,
  children,
}: {
  title: string;
  intro: string;
  children: React.ReactNode;
}) {
  return (
    <>
      <AuthHeader />
      <main id="main" className="mx-auto w-full max-w-2xl flex-1 px-5 py-12 sm:px-8 sm:py-16">
        <h1 className="text-[clamp(2.25rem,6vw,3.75rem)] leading-none tracking-[-0.05em] text-balance">
          {title}
        </h1>
        <p className="text-muted-foreground mt-5 text-lg text-pretty">{intro}</p>
        <div className="mt-10 flex flex-col gap-9">{children}</div>
      </main>
      <SiteFooter />
    </>
  );
}

export function LegalSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="[&_a]:text-primary flex flex-col gap-3 text-pretty [&_a]:underline [&_a]:underline-offset-4 [&_li]:ml-5 [&_li]:list-disc [&_ul]:flex [&_ul]:flex-col [&_ul]:gap-1.5">
      <h2 className="text-xl tracking-[-0.025em]">{title}</h2>
      {children}
    </section>
  );
}
