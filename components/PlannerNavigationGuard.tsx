'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ModalDialog } from '@/components/ModalDialog';

type PlannerNavigationGuardValue = {
  isDirty: boolean;
  setDirty: (dirty: boolean) => void;
  requestNavigation: (href: string) => boolean;
};

const defaultGuard: PlannerNavigationGuardValue = {
  isDirty: false,
  setDirty: () => {},
  requestNavigation: () => false,
};

const PlannerNavigationGuardContext = createContext<PlannerNavigationGuardValue>(defaultGuard);

export function PlannerNavigationGuardProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const dirtyRef = useRef(false);
  const [isDirty, setIsDirty] = useState(false);
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const stayButtonRef = useRef<HTMLButtonElement>(null);
  const id = useId();

  const setDirty = useCallback((next: boolean) => {
    dirtyRef.current = next;
    setIsDirty(next);
    if (!next) setPendingHref(null);
  }, []);

  const requestNavigation = useCallback((href: string) => {
    if (!dirtyRef.current) return false;
    setPendingHref(href);
    return true;
  }, []);

  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  useEffect(() => {
    if (pendingHref !== null) {
      requestAnimationFrame(() => stayButtonRef.current?.focus());
    }
  }, [pendingHref]);

  const stayOnPlanner = useCallback(() => {
    setPendingHref(null);
  }, []);

  const confirmLeave = useCallback(() => {
    const target = pendingHref;
    dirtyRef.current = false;
    setIsDirty(false);
    setPendingHref(null);
    if (target) router.push(target);
  }, [pendingHref, router]);

  const value = useMemo(
    () => ({ isDirty, setDirty, requestNavigation }),
    [isDirty, setDirty, requestNavigation],
  );

  return (
    <PlannerNavigationGuardContext.Provider value={value}>
      {children}
      {pendingHref !== null && (
        <ModalDialog labelledBy={id + '-title'} onClose={stayOnPlanner}>
          <div className="hc-leave-dialog-card">
            <h2 id={id + '-title'}>Leave without exporting your plan?</h2>
            <p id={id + '-desc'}>
              Your planner edits stay in page memory only and are not saved in browser storage.
              Leaving this page will discard changes you have not exported as a JSON backup.
            </p>
            <div className="hc-leave-dialog-actions">
              <button
                type="button"
                ref={stayButtonRef}
                className="hc-leave-stay"
                onClick={stayOnPlanner}
              >
                Stay on planner
              </button>
              <button
                type="button"
                aria-describedby={id + '-desc'}
                className="hc-leave-confirm"
                onClick={confirmLeave}
              >
                Leave without exporting
              </button>
            </div>
          </div>
        </ModalDialog>
      )}
    </PlannerNavigationGuardContext.Provider>
  );
}

export function usePlannerDirtyGuard(dirty: boolean) {
  const { setDirty } = useContext(PlannerNavigationGuardContext);

  useEffect(() => {
    setDirty(dirty);
  }, [dirty, setDirty]);

  useEffect(() => () => {
    setDirty(false);
  }, [setDirty]);
}

export function PlannerSafeLink({
  href,
  onNavigate,
  target,
  ...rest
}: Omit<ComponentProps<typeof Link>, 'href'> & { href: string }) {
  const { requestNavigation } = useContext(PlannerNavigationGuardContext);

  return (
    <Link
      href={href}
      target={target}
      onNavigate={(event) => {
        onNavigate?.(event);
        if (href.startsWith('#') || (target && target !== '_self')) return;
        if (requestNavigation(href)) {
          event.preventDefault();
        }
      }}
      {...rest}
    />
  );
}
