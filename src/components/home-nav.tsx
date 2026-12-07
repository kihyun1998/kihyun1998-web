'use client';

import { useSyncExternalStore } from 'react';
import Link from 'next/link';
import { HOME_SECTIONS, HOME_SECTION_EVENT, sectionHref, shownSection, type HomeSectionId } from '@/lib/home';

const noneOnServer = () => null;

const links = new Map<HomeSectionId, HTMLAnchorElement>();

const linkRefs = new Map(
  HOME_SECTIONS.map(({ id }) => [
    id,
    (node: HTMLAnchorElement) => {
      links.set(id, node);
      return () => {
        if (links.get(id) === node) links.delete(id);
      };
    },
  ]),
);

export const focusSectionLink = (id: HomeSectionId) => links.get(id)?.focus();

export function HomeNav() {
  const shown = useSyncExternalStore(shownSection.subscribe, shownSection.get, noneOnServer);
  return (
    <>
      {HOME_SECTIONS.map(({ id, title }) => (
        <Link
          key={id}
          ref={linkRefs.get(id)}
          href={sectionHref(id)}
          aria-current={shown === id ? 'true' : undefined}
          onClick={(event) => {
            if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            window.dispatchEvent(new CustomEvent(HOME_SECTION_EVENT, { detail: id }));
            if (window.location.pathname === '/') document.getElementById(id)?.scrollIntoView();
          }}
          className={`text-sm transition-colors hover:text-foreground ${
            shown === id
              ? 'text-foreground underline decoration-2 underline-offset-[6px]'
              : 'text-muted-foreground'
          }`}
        >
          {title}
        </Link>
      ))}
    </>
  );
}
