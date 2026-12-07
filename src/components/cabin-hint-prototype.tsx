'use client';

// PROTOTYPE (#24): three variants of the Cabin's first-visit hint, switched with
// ?variant=A|B|C on the home page (and ?delay=<ms> for the idle wait). Throwaway:
// lives on the prototype/24-cabin-hint branch only. Not stored: every load shows
// the hint again, so each variant can be judged from a fresh start. An act is
// approximated as any pointerdown on the stage.

import { useEffect, useRef, useState, type RefObject } from 'react';
import { Hand, Move } from 'lucide-react';
import type { Cabin as CabinScene } from '@/lib/cabin-scene';
import { PrototypeSwitcher, type PrototypeVariant } from '@/components/prototype-switcher';

const VARIANTS: PrototypeVariant[] = [
  { key: 'A', name: 'pill at the bottom' },
  { key: 'B', name: 'beside the pointer' },
  { key: 'C', name: 'card on the Screen' },
];

const fromUrl = (name: string) =>
  typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get(name);

export function CabinHintPrototype({
  stage,
  scene,
  ready,
  zoomed,
  lost,
}: {
  stage: RefObject<HTMLDivElement | null>;
  scene: RefObject<CabinScene | null>;
  ready: boolean;
  zoomed: boolean;
  lost: boolean;
}) {
  const [variant, setVariant] = useState(() => fromUrl('variant') ?? 'A');
  const choose = (key: string) => {
    const url = new URL(window.location.href);
    url.searchParams.set('variant', key);
    window.history.replaceState(window.history.state, '', url);
    setVariant(key);
  };
  return (
    <>
      <Hint key={variant} variant={variant} stage={stage} scene={scene} ready={ready} zoomed={zoomed} lost={lost} />
      <PrototypeSwitcher variants={VARIANTS} current={variant} onChange={choose} />
    </>
  );
}

function Hint({
  variant,
  stage,
  scene,
  ready,
  zoomed,
  lost,
}: {
  variant: string;
  stage: RefObject<HTMLDivElement | null>;
  scene: RefObject<CabinScene | null>;
  ready: boolean;
  zoomed: boolean;
  lost: boolean;
}) {
  const [acted, setActed] = useState(false);
  const [idle, setIdle] = useState(false);
  const [touch] = useState(() => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches);
  const verb = touch ? 'Tap' : 'Click';

  useEffect(() => {
    const node = stage.current;
    if (!node) return;
    const act = () => setActed(true);
    node.addEventListener('pointerdown', act);
    return () => node.removeEventListener('pointerdown', act);
  }, [stage]);

  useEffect(() => {
    if (!ready || acted) return;
    const timer = window.setTimeout(() => setIdle(true), Number(fromUrl('delay') ?? 3000));
    return () => window.clearTimeout(timer);
  }, [ready, acted]);

  const show = ready && idle && !acted && !zoomed && !lost;

  useEffect(() => {
    if (variant !== 'C') return;
    const cabin = scene.current;
    cabin?.setHint?.(show ? ['Welcome aboard', `${verb} the screen to read it`, 'Drag anywhere to look around'] : null);
    return () => cabin?.setHint?.(null);
  }, [variant, show, scene, verb]);

  if (variant === 'B') return <PointerCue show={show} stage={stage} verb={verb} touch={touch} />;
  if (variant === 'C') return null;
  return <Pill show={show} verb={verb} />;
}

function Pill({ show, verb }: { show: boolean; verb: string }) {
  return (
    <div
      aria-hidden
      className={`pointer-events-none absolute bottom-16 left-1/2 z-20 inline-flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full bg-black/55 px-3.5 py-2 text-[13px] font-semibold text-white sm:bottom-4 motion-safe:transition-opacity motion-safe:duration-700 ${
        show ? 'opacity-100' : 'opacity-0'
      }`}
    >
      <Move className="size-4" />
      Drag to look around · {verb} the screen
    </div>
  );
}

function PointerCue({
  show,
  stage,
  verb,
  touch,
}: {
  show: boolean;
  stage: RefObject<HTMLDivElement | null>;
  verb: string;
  touch: boolean;
}) {
  const cue = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = stage.current;
    if (!node || touch) return;
    const follow = (event: PointerEvent) => {
      if (!cue.current) return;
      cue.current.style.left = `${event.clientX + 20}px`;
      cue.current.style.top = `${event.clientY + 22}px`;
      cue.current.style.transform = 'none';
    };
    node.addEventListener('pointermove', follow);
    return () => node.removeEventListener('pointermove', follow);
  }, [stage, touch]);

  return (
    <div
      ref={cue}
      aria-hidden
      style={{ left: '50%', top: '62%', transform: 'translateX(-50%)' }}
      className={`pointer-events-none absolute z-20 flex items-start gap-2 text-white [text-shadow:0_1px_3px_rgb(0_0_0/0.7)] motion-safe:transition-opacity motion-safe:duration-500 ${
        show ? 'opacity-100' : 'opacity-0'
      }`}
    >
      <Hand className="mt-0.5 size-5 motion-safe:animate-[cabin-hint-sway_1.6s_ease-in-out_infinite]" />
      <div className="text-[13px] leading-snug">
        <div className="font-semibold">Drag to look around</div>
        <div className="opacity-80">{verb} the screen to read it</div>
      </div>
      <style>{`@keyframes cabin-hint-sway { 0%, 100% { transform: translateX(-3px) } 50% { transform: translateX(3px) } }`}</style>
    </div>
  );
}
