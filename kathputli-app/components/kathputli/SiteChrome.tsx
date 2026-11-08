import Image from 'next/image';
import { Sparkles } from 'lucide-react';
import { BrandMark, Flourish } from './Decor';

/** One compact row: brand, the show title, and who powers it. */
export function SiteHeader() {
  return (
    <header className="relative z-20 shrink-0">
      <div className="flex items-center gap-4 px-4 py-2 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <BrandMark className="h-10 w-11 shrink-0" />
          <span className="hidden min-w-0 md:block">
            <span className="block truncate font-brand text-lg leading-tight text-cream xl:text-xl">
              Rajasthan Living Arts
            </span>
            <span className="block truncate text-xs text-marigold">AI Folk Arts Experience</span>
          </span>
        </div>

        <h1 className="mx-auto flex min-w-0 items-center gap-3 truncate font-display text-xl text-marigold sm:text-2xl xl:text-3xl">
          <Flourish className="hidden h-5 w-16 shrink-0 xl:block" />
          <span className="truncate">AI Kathputli – Live Puppet Show</span>
          <Flourish className="hidden h-5 w-16 shrink-0 xl:block" flip />
        </h1>

        <div className="hidden shrink-0 items-center gap-2 rounded-full bg-dusk-deep/80 py-1 pl-3 pr-1.5 ring-1 ring-marigold/40 lg:flex">
          <span className="text-[11px] text-sand/80">Powered by</span>
          <span className="flex items-center gap-1 rounded-full bg-plum px-2.5 py-0.5 text-xs font-semibold text-cream">
            <Sparkles className="h-3.5 w-3.5 text-marigold" aria-hidden />
            Gemini Live
          </span>
          <span className="rounded-full bg-cream px-2.5 py-0.5">
            <Image src="/agora-logo-rgb-blue.svg" alt="Agora" width={56} height={16} className="h-4 w-auto" />
          </span>
        </div>
      </div>
      <div className="kp-scallop" aria-hidden />
    </header>
  );
}
