import {
  DestroyRef,
  Directive,
  ElementRef,
  Renderer2,
  effect,
  inject,
  input,
  output,
} from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { Annotation } from '../../../../models/annotation.model';
import {
  ZWS,
  getCleanText,
  getCleanOffsets,
  getCleanCursorOffset,
  setCleanCursorOffset,
  normalizeZws,
} from '../utils/text-offset.utils';

export interface TextSelectionEvent {
  start: number;
  end: number;
  rect: DOMRect;
}

export interface AnnotationHoverEvent {
  annotation: Annotation;
  rect: DOMRect;
}

export interface AnnotationClickEvent {
  annotation: Annotation;
  rect: DOMRect;
}

export interface AnnotationSyncEvent {
  updates: Map<string, { start: number; end: number }>;
  foundIds: Set<string>;
}

@Directive({
  selector: '[appAnnotatableContent]',
  standalone: true,
  host: {
    '(input)': 'onInput()',
    '(paste)': 'onPaste($event)',
    '(cut)': 'onCut()',
    '(mouseup)': 'onMouseUp()',
  },
})
export class AnnotatableContentDirective {
  private readonly renderer = inject(Renderer2);
  private readonly elementRef = inject(ElementRef<HTMLDivElement>);
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);

  readonly content = input.required<string>();
  readonly annotations = input<Annotation[]>([]);
  readonly editable = input(false);

  readonly contentChange = output<string>();
  readonly selectionChange = output<TextSelectionEvent>();
  readonly annotationHover = output<AnnotationHoverEvent | null>();
  readonly annotationClick = output<AnnotationClickEvent>();
  readonly annotationSync = output<AnnotationSyncEvent>();

  private lastEmittedContent: string | null = null;
  private listeners: (() => void)[] = [];

  constructor() {
    this.destroyRef.onDestroy(() => this.clearListeners());

    effect(() => {
      this.renderer.setAttribute(
        this.elementRef.nativeElement,
        'contenteditable',
        String(this.editable()),
      );
    });

    effect(() => {
      const content = this.content();
      const annotations = this.annotations();

      if (
        content === this.lastEmittedContent &&
        annotations.length === this.lastRenderedAnnotationsCount
      ) {
        this.lastEmittedContent = null;
        return;
      }

      this.renderContent(content, annotations);
    });
  }

  private lastRenderedAnnotationsCount = 0;

  onInput(): void {
    const container = this.elementRef.nativeElement;
    const cleanText = getCleanText(container);
    this.lastEmittedContent = cleanText;
    this.contentChange.emit(cleanText);
    this.emitAnnotationSync(container);
  }

  onPaste(event: ClipboardEvent): void {
    event.preventDefault();
    const text = event.clipboardData?.getData('text/plain') || '';
    const selection = this.document.getSelection();
    if (!selection || !selection.rangeCount) return;

    const range = selection.getRangeAt(0);
    range.deleteContents();
    range.insertNode(this.renderer.createText(text));
    range.collapse(false);
    selection.removeAllRanges();
    selection.addRange(range);

    normalizeZws(this.elementRef.nativeElement, this.renderer);
    this.onInput();
  }

  onCut(): void {
    // Ждём завершения нативного cut, после которого браузер обновит DOM
    setTimeout(() => {
      normalizeZws(this.elementRef.nativeElement, this.renderer);
      this.onInput();
    });
  }

  onMouseUp(): void {
    const selection = this.document.getSelection();
    if (!selection || selection.isCollapsed || !selection.rangeCount) return;

    const range = selection.getRangeAt(0);
    const container = this.elementRef.nativeElement;

    if (!container.contains(range.startContainer) || !container.contains(range.endContainer)) {
      return;
    }

    const offsets = getCleanOffsets(container, range);
    if (offsets.start === offsets.end) return;

    if (this.selectionOverlapsAnnotation(offsets.start, offsets.end)) return;

    this.selectionChange.emit({
      start: offsets.start,
      end: offsets.end,
      rect: range.getBoundingClientRect(),
    });
  }

  private selectionOverlapsAnnotation(start: number, end: number): boolean {
    return this.annotations().some(
      annotation => start < annotation.endOffset && end > annotation.startOffset,
    );
  }

  private emitAnnotationSync(container: HTMLElement): void {
    const spans = container.querySelectorAll<HTMLElement>('[data-annotation-id]');
    const foundIds = new Set<string>();
    const updates = new Map<string, { start: number; end: number }>();

    spans.forEach(span => {
      const id = span.dataset['annotationId'];
      if (!id) return;
      foundIds.add(id);
      const range = this.document.createRange();
      range.selectNodeContents(span);
      updates.set(id, getCleanOffsets(container, range));
    });

    this.annotationSync.emit({ updates, foundIds });
  }

  private renderContent(text: string, annotations: Annotation[]): void {
    const container = this.elementRef.nativeElement;
    this.lastRenderedAnnotationsCount = annotations.length;

    let cursorOffset = -1;
    if (this.editable()) {
      cursorOffset = getCleanCursorOffset(container);
    }

    this.clearListeners();
    this.clearContainer(container);

    if (annotations.length === 0) {
      this.renderer.appendChild(container, this.renderer.createText(text));
    } else {
      this.renderAnnotatedText(container, text, annotations);
    }

    normalizeZws(container, this.renderer);

    if (this.editable() && cursorOffset >= 0) {
      setCleanCursorOffset(container, cursorOffset);
    }
  }

  private buildCharAnnotationMap(text: string, annotations: Annotation[]): (Annotation | null)[] {
    const charMap: (Annotation | null)[] = new Array(text.length).fill(null);
    const sorted = [...annotations].sort((first, second) => first.startOffset - second.startOffset);

    for (const annotation of sorted) {
      for (
        let idx = annotation.startOffset;
        idx < annotation.endOffset && idx < text.length;
        idx++
      ) {
        charMap[idx] = annotation;
      }
    }

    return charMap;
  }

  private renderAnnotatedText(
    container: HTMLElement,
    text: string,
    annotations: Annotation[],
  ): void {
    const charMap = this.buildCharAnnotationMap(text, annotations);

    let pos = 0;
    while (pos < text.length) {
      const annotation = charMap[pos];
      let end = pos;
      while (end < text.length && charMap[end] === annotation) {
        end++;
      }

      const segment = text.slice(pos, end);

      if (annotation) {
        this.renderer.appendChild(container, this.renderer.createText(ZWS));
        this.appendAnnotationSpan(container, segment, annotation);
        this.renderer.appendChild(container, this.renderer.createText(ZWS));
      } else {
        this.renderer.appendChild(container, this.renderer.createText(segment));
      }

      pos = end;
    }
  }

  private appendAnnotationSpan(container: HTMLElement, text: string, annotation: Annotation): void {
    const span: HTMLSpanElement = this.renderer.createElement('span');
    this.renderer.appendChild(span, this.renderer.createText(text));
    this.renderer.addClass(span, 'annotated-text');
    this.renderer.setStyle(span, 'borderBottom', `2px solid ${annotation.color}`);
    this.renderer.setAttribute(span, 'data-annotation-id', annotation.id);

    this.listeners.push(
      this.renderer.listen(span, 'mouseenter', (event: MouseEvent) => {
        this.annotationHover.emit({
          annotation,
          rect: (event.target as HTMLElement).getBoundingClientRect(),
        });
      }),
      this.renderer.listen(span, 'mouseleave', () => {
        this.annotationHover.emit(null);
      }),
      this.renderer.listen(span, 'click', (event: MouseEvent) => {
        event.stopPropagation();
        this.annotationHover.emit(null);
        this.annotationClick.emit({
          annotation,
          rect: (event.target as HTMLElement).getBoundingClientRect(),
        });
      }),
    );

    this.renderer.appendChild(container, span);
  }

  private clearContainer(container: HTMLElement): void {
    while (container.firstChild) {
      this.renderer.removeChild(container, container.firstChild);
    }
  }

  private clearListeners(): void {
    for (const unlisten of this.listeners) {
      unlisten();
    }
    this.listeners = [];
  }
}
