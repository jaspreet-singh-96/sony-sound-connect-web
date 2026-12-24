import type { CompatibilityIssue } from '../core/types.ts';

export interface CompatBannerProps {
  issue: CompatibilityIssue | null;
}

export function CompatBanner({ issue }: CompatBannerProps) {
  if (!issue) return null;

  return (
    <div
      role="alert"
      className="bg-danger/16 border border-danger/35 rounded-[12px] px-3.5 py-3"
    >
      <div className="font-semibold text-[#ff8a82] mb-1">{issue.title}</div>
      <p className="m-0 text-gray-100 text-[13px]">{issue.body}</p>
    </div>
  );
}
