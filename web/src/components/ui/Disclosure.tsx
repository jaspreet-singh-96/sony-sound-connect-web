import type { ReactNode } from 'react';

export interface DisclosureProps {
  title: string;
  badge?: ReactNode;
  children: ReactNode;
}

export function Disclosure({ title, badge, children }: DisclosureProps) {
  return (
    <details className="disclosure border-b border-white/9 last:border-b-0">
      <summary className="disclosure__summary list-none flex items-center gap-2 px-[22px] py-[13px] text-[13px] font-medium text-gray-400 cursor-pointer select-none transition-[background,color] duration-150 hover:bg-white/4 hover:text-gray-100 focus-visible:outline-2 focus-visible:outline-accent focus-visible:-outline-offset-2">
        <span>{title}</span>
        {badge}
      </summary>
      <div className="px-[22px] pt-1 pb-[18px] flex flex-col gap-3">{children}</div>
    </details>
  );
}
