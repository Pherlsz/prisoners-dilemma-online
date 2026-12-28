import React, { useEffect, useRef } from 'react';

interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  ariaLabel: string;
  children: React.ReactNode;
  maxWidthClass?: string;
  dismissible?: boolean;
}

/**
 * Accessible native <dialog> modal with showModal(), light-dismiss (closedby="any" + Safari fallback),
 * and backdrop scroll containment.
 */
export const ModalDialog: React.FC<ModalDialogProps> = ({
  open,
  onClose,
  ariaLabel,
  children,
  maxWidthClass = 'max-w-[380px]',
  dismissible = true
}) => {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      onClose();
    };

    const handleCancel = (e: Event) => {
      if (!dismissible) {
        e.preventDefault();
      }
    };

    dialog.addEventListener('close', handleClose);
    dialog.addEventListener('cancel', handleCancel);

    // Light-dismiss fallback for browsers without native HTMLDialogElement.prototype.closedBy (e.g. Safari)
    let cleanupFallback: (() => void) | undefined;
    if (dismissible && !('closedBy' in HTMLDialogElement.prototype)) {
      let pressedOutside = false;
      const isOutside = (e: PointerEvent) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      const onDown = (e: PointerEvent) => {
        pressedOutside = isOutside(e);
      };
      const onUp = (e: PointerEvent) => {
        if (pressedOutside && isOutside(e) && dialog.open) {
          dialog.close();
        }
      };
      dialog.addEventListener('pointerdown', onDown);
      dialog.addEventListener('pointerup', onUp);
      cleanupFallback = () => {
        dialog.removeEventListener('pointerdown', onDown);
        dialog.removeEventListener('pointerup', onUp);
      };
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
      dialog.removeEventListener('cancel', handleCancel);
      cleanupFallback?.();
    };
  }, [onClose, dismissible]);

  return (
    <dialog
      ref={ref}
      aria-label={ariaLabel}
      {...({ closedby: dismissible ? 'any' : 'none' } as Record<string, string>)}
      className={`native-modal w-[calc(100%-2rem)] ${maxWidthClass} p-0 bg-transparent border-0 m-auto overflow-visible`}
    >
      <div className="ink-card p-5 sm:p-6 lg:p-7 max-h-[90dvh] overflow-y-auto bg-[#FDF9F2] relative text-[#2D2A26]">
        {children}
      </div>
    </dialog>
  );
};
