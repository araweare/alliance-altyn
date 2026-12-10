'use client';

import { Menu, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import Link from 'next/link';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';

import { BRAND_MOTION } from '@/shared/config';
import { Logo } from '@/shared/ui';

import { DataStatus } from './DataStatus';
import { NavList } from './NavList';

const noSubscribe = () => () => {};

/** Верхняя полоса на телефоне: логотип и кнопка меню. Меню выезжает слева. */
export function MobileMenu() {
  const [open, setOpen] = useState(false);
  // Меню рендерим в body: у полосы backdrop-blur, а он делает её контейнером для fixed-потомков
  const inBrowser = useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  );
  const closeRef = useRef<HTMLButtonElement>(null);
  const reduceMotion = useReducedMotion();
  const transition = { duration: reduceMotion ? 0 : BRAND_MOTION.medium, ease: BRAND_MOTION.ease };

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    // Страница под меню не прокручивается
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [open]);

  return (
    <div className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-white/10 bg-ink/90 px-(--page-x) backdrop-blur-md lg:hidden">
      <Link href="/" aria-label="На обзор">
        <Logo variant="color-white" height={28} />
      </Link>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Открыть меню"
        aria-expanded={open}
        className="-mr-2 flex size-11 cursor-pointer items-center justify-center rounded-md text-white hover:bg-white/8 focus-visible:outline-2 focus-visible:outline-orange"
      >
        <Menu className="size-6" />
      </button>

      {inBrowser
        ? createPortal(
            <AnimatePresence>
              {open ? (
                <div className="fixed inset-0 z-50" key="menu">
                  <motion.div
                    className="absolute inset-0 bg-black/60"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={transition}
                    onClick={() => setOpen(false)}
                  />
                  <motion.div
                    role="dialog"
                    aria-modal="true"
                    aria-label="Меню"
                    className="absolute inset-y-0 left-0 flex w-[min(20rem,85vw)] flex-col border-r border-white/10 bg-ink"
                    initial={{ x: '-100%' }}
                    animate={{ x: 0 }}
                    exit={{ x: '-100%' }}
                    transition={transition}
                  >
                    <div className="flex h-14 flex-none items-center justify-between px-5">
                      <Logo variant="color-white" height={28} />
                      <button
                        ref={closeRef}
                        type="button"
                        onClick={() => setOpen(false)}
                        aria-label="Закрыть меню"
                        className="-mr-2 flex size-11 cursor-pointer items-center justify-center rounded-md text-gray-400 hover:bg-white/8 hover:text-white focus-visible:outline-2 focus-visible:outline-orange"
                      >
                        <X className="size-6" />
                      </button>
                    </div>
                    <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4">
                      <NavList onNavigate={() => setOpen(false)} />
                    </div>
                    <DataStatus className="border-t border-white/10 px-5 py-5" />
                  </motion.div>
                </div>
              ) : null}
            </AnimatePresence>,
            document.body,
          )
        : null}
    </div>
  );
}
