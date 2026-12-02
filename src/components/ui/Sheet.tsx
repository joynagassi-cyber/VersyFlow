/**
 * Sheet interne (Dossier Premium §5.3 / D9).
 *
 * Encapsule `vaul` (version figée 1.1.2) derrière une API interne unique afin :
 *  1. de gérer le glissement tactile en événements de pointeur natifs sans charger `domMax` (+38 Ko) ;
 *  2. d'offrir des crans de hauteur (`snapPoints`), le retour haptique aux crans et l'alternative clavier ;
 *  3. de pouvoir remplacer l'implémentation sous-jacente sans modifier un seul écran.
 */
import * as React from 'react';
import { Drawer } from 'vaul';
import { cn } from '@/lib/utils';
import { hapticSelection } from '@/lib/haptics';

export interface SheetProps {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  snapPoints?: (number | string)[];
  activeSnapPoint?: number | string | null;
  setActiveSnapPoint?: (snapPoint: number | string | null) => void;
  modal?: boolean;
  dismissible?: boolean;
  children: React.ReactNode;
}

export function Sheet({
  open,
  defaultOpen,
  onOpenChange,
  snapPoints,
  activeSnapPoint,
  setActiveSnapPoint,
  modal = true,
  dismissible = true,
  children,
}: SheetProps) {
  const handleSnapChange = React.useCallback(
    (next: number | string | null) => {
      hapticSelection();
      setActiveSnapPoint?.(next);
    },
    [setActiveSnapPoint],
  );

  return (
    <Drawer.Root
      open={open}
      defaultOpen={defaultOpen}
      onOpenChange={onOpenChange}
      snapPoints={snapPoints}
      activeSnapPoint={activeSnapPoint}
      setActiveSnapPoint={setActiveSnapPoint ? handleSnapChange : undefined}
      modal={modal}
      dismissible={dismissible}
    >
      {children}
    </Drawer.Root>
  );
}

export const SheetTrigger = Drawer.Trigger;
export const SheetClose = Drawer.Close;
export const SheetTitle = Drawer.Title;
export const SheetDescription = Drawer.Description;

export const SheetContent = React.forwardRef<
  HTMLDivElement,
  React.ComponentPropsWithoutRef<typeof Drawer.Content> & { showHandle?: boolean }
>(({ className, children, showHandle = true, ...props }, ref) => (
  <Drawer.Portal>
    <Drawer.Overlay
      className="vf-sheet-overlay fixed inset-0 z-50 bg-[color:var(--scrim-strong)]"
      style={{
        transition: 'opacity var(--dur-panel, 346ms) var(--ease-panel, cubic-bezier(0.2, 0, 0, 1))',
      }}
    />
    <Drawer.Content
      ref={ref}
      className={cn(
        'vf-sheet-content fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[92dvh] w-full max-w-prose flex-col rounded-t-3xl border border-border bg-surface text-text-primary shadow-xl outline-none pb-[env(safe-area-inset-bottom)]',
        className,
      )}
      {...props}
    >
      {showHandle && (
        <div
          aria-hidden="true"
          className="mx-auto mt-3 mb-2 h-1.5 w-10 shrink-0 rounded-full bg-border"
        />
      )}
      {children}
    </Drawer.Content>
  </Drawer.Portal>
));
SheetContent.displayName = 'SheetContent';
