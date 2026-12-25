'use client';

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { ArrowLeft, BookOpen, Car, Move } from 'lucide-react';
import {
  AVIF_KEY,
  AVIF_PROBE,
  CHOICE_KEY,
  COVER_GAVE_UP_EVENT,
  FRAME_TEST_KEY,
  STAGE_LIMIT_MS,
  afterVisibleTime,
  avifFor,
  coverState,
  liftCover,
  probeAvif,
} from '@/lib/cabin-cover';
import { ambientColour, ambientPickable, loadAmbientColour, pickAmbientColour } from '@/lib/ambient-light';
import { focusHandoff, focusKeeper } from '@/lib/cabin-focus';
import { cabinParts, pressPartsThrough } from '@/lib/cabin-parts';
import {
  ACTED_KEY,
  HINT_IDLE_MS,
  domeLightsReport,
  homeFor,
  showsHint,
  type CabinLight,
  type Home,
  type Lighting,
  type StoredHome,
} from '@/lib/cabin-rules';
import type { Cabin as CabinScene } from '@/lib/cabin-scene';
import { createClientStore } from '@/lib/client-store';
import { domeLights as domeLightsStore, switchDomeLightsThrough } from '@/lib/dome-lights';
import { HOME_SECTION_EVENT, sectionFromHash, shownSection } from '@/lib/home';
import { isDarkNow, setDark, switchThemeThrough, themeStore } from '@/lib/theme';
import { focusSectionLink } from '@/components/home-nav';
import { useLanguage } from '@/components/language';

const HOME_ATTRIBUTE = 'data-home';

const lightingNow = (): Lighting => (isDarkNow() ? 'night' : 'day');

const homeStore = createClientStore();

const written = new Map<string, string | null>();
const read = (key: string) => {
  if (written.has(key)) return written.get(key) ?? null;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const write = (key: string, value: string | null) => {
  written.set(key, value);
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {}
  homeStore.notify();
};

let probing = false;
let storedAvif: string | null = null;
let probeAnswer: boolean | null = null;
const decodesAvif = () => {
  if (!probing) {
    probing = true;
    storedAvif = read(AVIF_KEY);
    probeAvif(new Image(), AVIF_PROBE, (decodes) => {
      probeAnswer = decodes;
      write(AVIF_KEY, decodes ? null : 'unsupported');
    });
  }
  return avifFor(storedAvif, probeAnswer);
};

let webgl: boolean | null = null;
let broken = false;
const startable = () => {
  if (webgl === null) {
    try {
      webgl = document.createElement('canvas').getContext('webgl2') !== null;
    } catch {
      webgl = false;
    }
  }
  return webgl && !broken;
};

const canRun = (): boolean | null => (startable() ? decodesAvif() : false);

let late = false;
const notInTime = () => {
  console.warn('The Cabin was not ready in time.');
  late = true;
  liftCover(document.documentElement);
  homeStore.notify();
};

let coverGaveUpSeen = false;
const coverGaveUp = () => {
  if (coverGaveUpSeen) return;
  coverGaveUpSeen = true;
  notInTime();
};

const giveUp = () => {
  broken = true;
  liftCover(document.documentElement);
  homeStore.notify();
};

const storedChoice = (): StoredHome => {
  const stored = read(CHOICE_KEY);
  return stored === 'cabin' || stored === 'reading-home' ? stored : null;
};

let reducedMotion: boolean | null = null;
const reducedMotionAtFirst = () =>
  (reducedMotion ??= window.matchMedia('(prefers-reduced-motion: reduce)').matches);

const homeNow = (): Home | null => {
  if (late) return 'reading-home';
  if (canRun() === null) return null;
  return homeFor({
    webgl: startable(),
    avif: decodesAvif() !== false,
    frameTestFailed: read(FRAME_TEST_KEY) === 'failed',
    reducedMotion: reducedMotionAtFirst(),
    choice: storedChoice(),
  });
};

const unknownOnServer = () => null;

const pillClass = 'inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-semibold';

const switchClass = `fixed right-4 bottom-4 z-50 ${pillClass} transition-colors`;

export function Cabin() {
  const home = useSyncExternalStore(homeStore.subscribe, homeNow, unknownOnServer);
  const available = useSyncExternalStore(homeStore.subscribe, canRun, unknownOnServer);
  const decided = home !== null && available !== null;
  const cabin = home === 'cabin' && available === true;

  useEffect(() => {
    if (decided && !cabin) liftCover(document.documentElement);
  }, [decided, cabin]);

  useEffect(() => {
    const root = document.documentElement;
    window.addEventListener(COVER_GAVE_UP_EVENT, coverGaveUp);
    if (coverState(root) === 'gave-up') coverGaveUp();
    return () => {
      window.removeEventListener(COVER_GAVE_UP_EVENT, coverGaveUp);
      liftCover(root);
    };
  }, []);

  if (!decided || !available) return null;

  return createPortal(<Layer home={home} />, document.body);
}

function Layer({ home }: { home: Home }) {
  const [handoff] = useState(focusHandoff);

  if (home === 'reading-home') {
    return (
      <Switch
        key="to-cabin"
        handoff={handoff}
        onClick={() => {
          late = false;
          write(FRAME_TEST_KEY, null);
          write(CHOICE_KEY, 'cabin');
        }}
        className="border border-border bg-background text-muted-foreground hover:text-foreground"
      >
        <Car className="size-4" aria-hidden />
        Cabin
      </Switch>
    );
  }

  return (
    <>
      <CabinStage handoff={handoff} />
      <Switch
        key="to-reading-home"
        handoff={handoff}
        onClick={() => write(CHOICE_KEY, 'reading-home')}
        className="over-cabin bg-black/55 text-white hover:bg-black/75"
      >
        <BookOpen className="size-4" aria-hidden />
        Reading Home
      </Switch>
    </>
  );
}

type Handoff = ReturnType<typeof focusHandoff>;

function Switch({
  handoff,
  onClick,
  className,
  children,
}: {
  handoff: Handoff;
  onClick: () => void;
  className: string;
  children: ReactNode;
}) {
  const button = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const node = button.current!;
    handoff.arrive(node);
    return () => handoff.leave(node, document.activeElement);
  }, [handoff]);

  return (
    <button ref={button} type="button" onClick={onClick} className={`${switchClass} ${className}`}>
      {children}
    </button>
  );
}

function CabinStage({ handoff }: { handoff: Handoff }) {
  const stage = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const [keeper] = useState(focusKeeper);
  const scene = useRef<CabinScene | null>(null);
  const [ready, setReady] = useState(false);
  const [lost, setLost] = useState(false);
  const waiting = !ready || lost;
  const [zoomed, setZoomed] = useState(false);
  const [acted, setActed] = useState(false);
  const [actedBefore] = useState(() => read(ACTED_KEY) === 'yes');
  const [idlePassed, setIdlePassed] = useState(false);
  const router = useRouter();
  const { language } = useLanguage();
  const lighting = useSyncExternalStore(themeStore.subscribe, lightingNow, lightingNow);
  const latest = useRef({ language, lighting });
  useEffect(() => {
    latest.current = { language, lighting };
  }, [language, lighting]);
  useEffect(() => {
    scene.current?.setLanguage(language);
  }, [language]);
  useEffect(() => {
    scene.current?.setLighting(lighting);
  }, [lighting]);

  useEffect(() => {
    let left = false;
    switchDomeLightsThrough((on) => scene.current?.setDomeLights(on));
    pressPartsThrough((part) => scene.current?.pressPart(part));
    loadAmbientColour();
    const stopAmbient = ambientColour.subscribe(() => scene.current?.setAmbientColour(ambientColour.get()));
    const showLit = (light: CabinLight) => {
      domeLightsStore.set(domeLightsReport(light));
      ambientPickable.set(light.lighting === 'night');
    };
    import('@/lib/cabin-scene')
      .then(({ mountCabin }) => {
        if (left || !stage.current) return;
        scene.current = mountCabin(
          stage.current,
          {
            onReady: (light) => {
              liftCover(document.documentElement);
              showLit(light);
              setReady(true);
            },
            onView: (view) => {
              if (!view.zoomed && back.current && back.current === document.activeElement) {
                focusSectionLink(view.tab);
              }
              setZoomed(view.zoomed);
              shownSection.set(view);
              if (!view.zoomed && window.location.hash) {
                const { pathname, search } = window.location;
                window.history.replaceState(window.history.state, '', pathname + search);
              }
            },
            onFrameTestFailed: () => write(FRAME_TEST_KEY, 'failed'),
            onError: (error) => {
              console.error('The Cabin could not start.', error);
              giveUp();
            },
            onNavigate: (href) => router.push(href),
            onLit: (light) => {
              showLit(light);
              if (light.lighting !== lightingNow()) setDark(light.lighting === 'night');
            },
            onContextLost: () => setLost(true),
            onContextRestored: () => setLost(false),
            onFirstAct: () => {
              write(ACTED_KEY, 'yes');
              setActed(true);
            },
            onAmbientPick: pickAmbientColour,
            onParts: cabinParts.set,
          },
          {
            ...latest.current,
            tab: sectionFromHash(window.location.hash),
            ambient: ambientColour.get(),
            fontFamily: getComputedStyle(document.body).fontFamily,
          },
        );
        if (process.env.NODE_ENV !== 'production') {
          (window as unknown as { __cabin?: CabinScene }).__cabin = scene.current;
        }
      })
      .catch((error) => {
        console.error('The Cabin could not load.', error);
        giveUp();
      });
    return () => {
      left = true;
      scene.current?.dispose();
      scene.current = null;
      shownSection.set(null);
      switchDomeLightsThrough(null);
      pressPartsThrough(null);
      stopAmbient();
    };
  }, [router]);

  useEffect(() => {
    if (!waiting) return;
    return afterVisibleTime(document, STAGE_LIMIT_MS, notInTime);
  }, [waiting]);

  useEffect(() => {
    if (!ready) return;
    return afterVisibleTime(document, HINT_IDLE_MS, () => setIdlePassed(true));
  }, [ready]);

  useEffect(() => {
    const show = (event: Event) => {
      const tab = sectionFromHash(`#${(event as CustomEvent<string>).detail}`);
      if (tab) scene.current?.showTab(tab);
    };
    window.addEventListener(HOME_SECTION_EVENT, show);
    return () => window.removeEventListener(HOME_SECTION_EVENT, show);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const root = document.documentElement;
    root.setAttribute(HOME_ATTRIBUTE, 'cabin');
    switchThemeThrough((dark) => scene.current?.setLighting(dark ? 'night' : 'day'));
    return () => {
      root.removeAttribute(HOME_ATTRIBUTE);
      switchThemeThrough(null);
      domeLightsStore.set(null);
      ambientPickable.set(false);
      cabinParts.set(null);
    };
  }, [ready]);

  useLayoutEffect(() => {
    const node = stage.current!;
    return () => handoff.leave(node, document.activeElement);
  }, [handoff]);

  useEffect(() => {
    const covered = Array.from(document.querySelectorAll<HTMLElement>('main > *')).filter(
      (element) => !(ready && element.classList.contains('site-header')),
    );
    const active = document.activeElement;
    keeper.cover(active instanceof HTMLElement ? active : null, covered);
    for (const element of covered) element.inert = true;
    keeper.giveBack(document.activeElement, document.body);
    return () => {
      for (const element of covered) element.inert = false;
    };
  }, [ready, keeper]);

  useEffect(() => () => keeper.giveBack(document.activeElement, document.body), [keeper]);

  useEffect(() => {
    const moved = (event: FocusEvent) => keeper.moved(event.target);
    document.addEventListener('focusin', moved);
    return () => document.removeEventListener('focusin', moved);
  }, [keeper]);

  useEffect(() => {
    const root = document.documentElement;
    const before = root.style.overflow;
    root.style.overflow = 'hidden';
    return () => {
      root.style.overflow = before;
    };
  }, []);

  return (
    <div ref={stage} className="fixed inset-0 z-40 touch-none bg-[#0b0c0e]">
      <p
        role="status"
        className={`cabin-loading absolute inset-0 z-10 transition-opacity duration-500 ${waiting ? '' : 'pointer-events-none opacity-0'}`}
      >
        {waiting ? 'Loading the Cabin…' : ''}
      </p>
      {zoomed && (
        <button
          ref={back}
          type="button"
          onClick={() => scene.current?.zoomOut()}
          className={`absolute bottom-4 left-4 z-10 sm:left-1/2 sm:-translate-x-1/2 ${pillClass} bg-black/55 text-white over-cabin transition-colors hover:bg-black/75`}
        >
          <ArrowLeft className="size-4" aria-hidden />
          Back
        </button>
      )}
      <Hint shown={showsHint({ ready, idlePassed, acted, actedBefore, zoomed, lost })} fades={!zoomed} />
    </div>
  );
}

function Hint({ shown, fades }: { shown: boolean; fades: boolean }) {
  const [coarse] = useState(() => window.matchMedia('(pointer: coarse)').matches);
  return (
    <p
      aria-hidden
      className={`pointer-events-none absolute bottom-16 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap ${pillClass} bg-black/55 text-white sm:bottom-4 ${fades ? 'transition-opacity duration-500' : ''} ${shown ? '' : 'opacity-0'}`}
    >
      <Move className="size-4" />
      Drag to look around · {coarse ? 'Tap' : 'Click'} the screen
    </p>
  );
}
