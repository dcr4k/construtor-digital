import { useSyncExternalStore } from 'react';
import type React from 'react';
import { BlockType } from '../types/builder';

export const NEW_BLOCK_DND_MIME = 'application/digit4l-new-block';
export const TEXT_NEW_PREFIX = 'd4l-new:';
export const TEXT_REORDER_PREFIX = 'd4l-reorder:';

export interface BlockDndSnapshot {
  activeNewBlock: BlockType | null;
  activeReorderIndex: number | null;
  touchDropSlot: number | null;
}

let state: BlockDndSnapshot = {
  activeNewBlock: null,
  activeReorderIndex: null,
  touchDropSlot: null,
};

let lastDragEndedAt = 0;
const listeners = new Set<() => void>();
let globalListenersAttached = false;

const emit = () => {
  listeners.forEach((l) => l());
};

const emitDeferred = () => {
  if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
    window.requestAnimationFrame(() => emit());
  } else {
    emit();
  }
};

const attachGlobalSafetyListeners = () => {
  if (globalListenersAttached || typeof window === 'undefined') return;
  globalListenersAttached = true;
  const resetOnWindowEnd = () => {
    window.setTimeout(() => {
      if (state.activeNewBlock !== null || state.activeReorderIndex !== null) {
        endBlockDrag();
      }
    }, 0);
  };
  window.addEventListener('dragend', resetOnWindowEnd, true);
  window.addEventListener('drop', resetOnWindowEnd, true);
};

export const beginNewBlockDrag = (type: BlockType) => {
  attachGlobalSafetyListeners();
  state = {
    activeNewBlock: type,
    activeReorderIndex: null,
    touchDropSlot: null,
  };
  // Defer React re-render to next animation frame so Chromium does not abort HTML5 dragstart on synchronous layout shift
  emitDeferred();
};

export const beginReorderDrag = (index: number) => {
  attachGlobalSafetyListeners();
  state = {
    activeNewBlock: null,
    activeReorderIndex: index,
    touchDropSlot: null,
  };
  // Defer React re-render to next animation frame so Chromium does not abort HTML5 dragstart on synchronous layout shift
  emitDeferred();
};

export const setTouchDropSlot = (slot: number | null) => {
  if (state.touchDropSlot === slot) return;
  state = { ...state, touchDropSlot: slot };
  emit();
};

export const endBlockDrag = () => {
  if (
    state.activeNewBlock !== null ||
    state.activeReorderIndex !== null ||
    state.touchDropSlot !== null
  ) {
    lastDragEndedAt = Date.now();
  }
  state = {
    activeNewBlock: null,
    activeReorderIndex: null,
    touchDropSlot: null,
  };
  emit();
};

export const wasJustDragging = (windowMs = 200): boolean => {
  return Date.now() - lastDragEndedAt < windowMs;
};

export const getBlockDndSnapshot = (): BlockDndSnapshot => state;

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useBlockDndState = (): BlockDndSnapshot => {
  return useSyncExternalStore(subscribe, getBlockDndSnapshot, getBlockDndSnapshot);
};

export const resolveDroppedBlock = (
  dataTransfer: DataTransfer | null | undefined,
  localDraggedIndex: number | null = null
): { newType: BlockType | null; reorderIndex: number | null } => {
  if (dataTransfer) {
    const mimeType = dataTransfer.getData(NEW_BLOCK_DND_MIME) as BlockType | '';
    if (mimeType) {
      return { newType: mimeType, reorderIndex: null };
    }
    const plain = dataTransfer.getData('text/plain') || '';
    if (plain.startsWith(TEXT_NEW_PREFIX)) {
      const parsed = plain.slice(TEXT_NEW_PREFIX.length) as BlockType;
      if (parsed) return { newType: parsed, reorderIndex: null };
    }
    if (plain.startsWith(TEXT_REORDER_PREFIX)) {
      const parsedIdx = Number.parseInt(
        plain.slice(TEXT_REORDER_PREFIX.length),
        10
      );
      if (!Number.isNaN(parsedIdx)) {
        return { newType: null, reorderIndex: parsedIdx };
      }
    }
  }

  if (state.activeNewBlock) {
    return { newType: state.activeNewBlock, reorderIndex: null };
  }
  if (state.activeReorderIndex !== null) {
    return { newType: null, reorderIndex: state.activeReorderIndex };
  }
  if (localDraggedIndex !== null) {
    return { newType: null, reorderIndex: localDraggedIndex };
  }
  return { newType: null, reorderIndex: null };
};

export const startTouchPaletteDrag = (
  e: React.PointerEvent,
  type: BlockType,
  label: string,
  onDropAt: (blockType: BlockType, insertIndex: number) => void
) => {
  if (e.pointerType !== 'touch') return;
  const startX = e.clientX;
  const startY = e.clientY;
  let started = false;
  let ghost: HTMLDivElement | null = null;
  let currentSlot: number | null = null;

  const findDropSlotAtPoint = (x: number, y: number): number | null => {
    const el = document.elementFromPoint(x, y) as HTMLElement | null;
    if (!el) return null;
    const slotEl = el.closest('[data-d4l-drop-slot]') as HTMLElement | null;
    if (slotEl) {
      const raw = slotEl.getAttribute('data-d4l-drop-slot');
      const idx = raw ? Number.parseInt(raw, 10) : NaN;
      if (!Number.isNaN(idx)) return idx;
    }
    const blockEl = el.closest('[data-d4l-block-index]') as HTMLElement | null;
    if (blockEl) {
      const raw = blockEl.getAttribute('data-d4l-block-index');
      const idx = raw ? Number.parseInt(raw, 10) : NaN;
      if (!Number.isNaN(idx)) {
        const rect = blockEl.getBoundingClientRect();
        return y > rect.top + rect.height / 2 ? idx + 1 : idx;
      }
    }
    const canvasEl = el.closest('[data-d4l-drop-canvas]') as HTMLElement | null;
    if (canvasEl) {
      const rawCount = canvasEl.getAttribute('data-d4l-block-count');
      const count = rawCount ? Number.parseInt(rawCount, 10) : 0;
      return Number.isNaN(count) ? 0 : count;
    }
    return null;
  };

  const cleanup = () => {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onCancel);
    if (ghost && ghost.parentNode) {
      ghost.parentNode.removeChild(ghost);
    }
    ghost = null;
  };

  const onMove = (ev: PointerEvent) => {
    const dx = ev.clientX - startX;
    const dy = ev.clientY - startY;
    if (!started) {
      if (Math.hypot(dx, dy) < 10) return;
      started = true;
      beginNewBlockDrag(type);
      ghost = document.createElement('div');
      ghost.textContent = `+ ${label}`;
      Object.assign(ghost.style, {
        position: 'fixed',
        left: `${ev.clientX}px`,
        top: `${ev.clientY - 28}px`,
        transform: 'translate(-50%, -50%)',
        zIndex: '9999',
        pointerEvents: 'none',
        padding: '8px 14px',
        borderRadius: '12px',
        background: '#10b981',
        color: '#020617',
        fontWeight: '700',
        fontSize: '12px',
        boxShadow: '0 10px 30px rgba(0,0,0,0.45)',
      });
      document.body.appendChild(ghost);
    }

    if (ghost) {
      ghost.style.left = `${ev.clientX}px`;
      ghost.style.top = `${ev.clientY - 28}px`;
    }
    currentSlot = findDropSlotAtPoint(ev.clientX, ev.clientY);
    setTouchDropSlot(currentSlot);
  };

  const onUp = (ev: PointerEvent) => {
    cleanup();
    if (started) {
      const finalSlot = findDropSlotAtPoint(ev.clientX, ev.clientY) ?? currentSlot;
      endBlockDrag();
      if (finalSlot !== null) {
        onDropAt(type, finalSlot);
      }
    }
  };

  const onCancel = () => {
    cleanup();
    if (started) {
      endBlockDrag();
    }
  };

  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onCancel);
};

/**
 * Universal pointer-based drag-and-drop for reordering blocks inside a vertical list.
 * Works reliably on mouse, trackpad, touch, and sandboxed iframes without HTML5 drag quirks.
 */
export const startPointerListReorder = (
  e: React.PointerEvent,
  fromIndex: number,
  label: string,
  listContainerSelector: string,
  onHoverSlotChange: (slot: number | null, draggingIndex: number | null) => void,
  onCommitReorder: (fromIndex: number, toIndex: number) => void
) => {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  // Do not hijack clicks on interactive buttons inside the row
  const targetEl = e.target as HTMLElement | null;
  if (targetEl?.closest('button, input, select, textarea, a')) return;

  const startX = e.clientX;
  const startY = e.clientY;
  let started = false;
  let ghost: HTMLDivElement | null = null;
  let currentSlot: number = fromIndex;

  const computeSlotFromY = (y: number): number => {
    const container = document.querySelector(listContainerSelector);
    if (!container) return fromIndex;
    const rows = Array.from(
      container.querySelectorAll<HTMLElement>('[data-reorder-row-idx]')
    );
    for (const row of rows) {
      const rawIdx = row.getAttribute('data-reorder-row-idx');
      const idx = rawIdx ? Number.parseInt(rawIdx, 10) : NaN;
      if (Number.isNaN(idx)) continue;
      const rect = row.getBoundingClientRect();
      const mid = rect.top + rect.height / 2;
      if (y < mid) {
        return idx;
      }
    }
    return rows.length;
  };

  const cleanup = () => {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onCancel);
    if (ghost && ghost.parentNode) {
      ghost.parentNode.removeChild(ghost);
    }
    ghost = null;
    onHoverSlotChange(null, null);
  };

  const onMove = (ev: PointerEvent) => {
    const dx = ev.clientX - startX;
    const dy = ev.clientY - startY;
    if (!started) {
      if (Math.hypot(dx, dy) < 6) return;
      started = true;
      ghost = document.createElement('div');
      ghost.textContent = `↕ ${label}`;
      Object.assign(ghost.style, {
        position: 'fixed',
        left: `${ev.clientX}px`,
        top: `${ev.clientY - 22}px`,
        transform: 'translate(-50%, -50%)',
        zIndex: '9999',
        pointerEvents: 'none',
        padding: '8px 14px',
        borderRadius: '12px',
        background: '#10b981',
        color: '#020617',
        fontWeight: '700',
        fontSize: '12px',
        boxShadow: '0 12px 28px rgba(0,0,0,0.45)',
      });
      document.body.appendChild(ghost);
    }

    if (ghost) {
      ghost.style.left = `${ev.clientX}px`;
      ghost.style.top = `${ev.clientY - 22}px`;
    }
    currentSlot = computeSlotFromY(ev.clientY);
    onHoverSlotChange(currentSlot, fromIndex);
  };

  const onUp = (ev: PointerEvent) => {
    const wasDragging = started;
    const finalSlot = wasDragging ? computeSlotFromY(ev.clientY) : currentSlot;
    cleanup();
    if (wasDragging) {
      lastDragEndedAt = Date.now();
      const adjustedTarget = finalSlot > fromIndex ? finalSlot - 1 : finalSlot;
      if (adjustedTarget !== fromIndex) {
        onCommitReorder(fromIndex, adjustedTarget);
      }
    }
  };

  const onCancel = () => {
    cleanup();
  };

  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onCancel);
};
