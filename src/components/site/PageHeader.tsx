import type { ReactNode } from "react";

export function PageHeader({ kicker, title, children }: { kicker?: string; title: string; children?: ReactNode }) {
  return (
    <div className="bg-brand text-brand-foreground">
      <div className="mx-auto max-w-6xl px-4 py-14 md:py-20">
        {kicker ? <p className="mb-3 text-sm font-bold uppercase tracking-widest">{kicker}</p> : null}
        <h1 className="max-w-3xl text-4xl font-extrabold leading-[1.05] md:text-6xl">{title}</h1>
        {children ? <div className="mt-5 max-w-2xl text-lg">{children}</div> : null}
      </div>
    </div>
  );
}
