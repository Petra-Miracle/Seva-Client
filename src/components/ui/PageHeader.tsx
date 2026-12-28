import { FadeIn } from "./motion";

export default function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <FadeIn className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
      <div className="min-w-0">
        {eyebrow && <p className="mb-1 text-sm font-medium text-text-secondary">{eyebrow}</p>}
        <h1 className="font-heading text-2xl font-semibold leading-tight text-text-primary md:text-[32px]">{title}</h1>
        {description && <p className="mt-2 line-clamp-2 max-w-2xl text-sm leading-6 text-text-secondary md:line-clamp-none">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </FadeIn>
  );
}
