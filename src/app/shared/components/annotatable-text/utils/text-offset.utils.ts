import { Renderer2 } from '@angular/core';

// Zero-width space (невидимый символ \u200B)
// Нужен, чтобы курсор нормально двигался рядом с аннотированным текстом
// и не "залипал" внутри цветного спана при наборе.
export const ZWS = '\u200B';
export const ZWS_RE = /\u200B/g;

export function getCleanText(container: HTMLElement): string {
  return (container.textContent || '').replace(ZWS_RE, '');
}

export function getCleanOffsets(
  container: HTMLElement,
  range: Range,
): { start: number; end: number } {
  const preRange = document.createRange();
  preRange.selectNodeContents(container);
  preRange.setEnd(range.startContainer, range.startOffset);
  const start = preRange.toString().replace(ZWS_RE, '').length;

  preRange.setEnd(range.endContainer, range.endOffset);
  const end = preRange.toString().replace(ZWS_RE, '').length;

  return { start, end };
}

export function getCleanCursorOffset(container: HTMLElement): number {
  const selection = window.getSelection();
  if (!selection || !selection.rangeCount) return -1;

  const range = selection.getRangeAt(0);
  if (!container.contains(range.startContainer)) return -1;

  const preRange = document.createRange();
  preRange.selectNodeContents(container);
  preRange.setEnd(range.startContainer, range.startOffset);
  return preRange.toString().replace(ZWS_RE, '').length;
}

export function setCleanCursorOffset(container: HTMLElement, offset: number): void {
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  let remaining = offset;
  let node: Text | null = null;

  while (walker.nextNode()) {
    node = walker.currentNode as Text;
    const nodeText = node.textContent || '';
    const cleanLen = nodeText.replace(ZWS_RE, '').length;

    if (cleanLen === 0) continue;

    if (remaining <= cleanLen) {
      let actualPos = 0;
      let cleanCount = 0;
      while (actualPos < nodeText.length && cleanCount < remaining) {
        if (nodeText[actualPos] !== ZWS) cleanCount++;
        actualPos++;
      }

      const range = document.createRange();
      range.setStart(node, actualPos);
      range.collapse(true);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      return;
    }
    remaining -= cleanLen;
  }

  if (node) {
    const range = document.createRange();
    range.setStart(node, node.length);
    range.collapse(true);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
  }
}

export function normalizeZws(container: HTMLElement, renderer: Renderer2): void {
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  const toRemove: Text[] = [];
  let prevWasZws = false;

  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    if (node.textContent === ZWS) {
      if (prevWasZws) {
        toRemove.push(node);
      }
      prevWasZws = true;
    } else {
      prevWasZws = false;
    }
  }

  for (const node of toRemove) {
    renderer.removeChild(container, node);
  }
}
