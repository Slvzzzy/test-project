import { DestroyRef, Directive, Renderer2, effect, inject, input } from '@angular/core';
import { DOCUMENT } from '@angular/common';

@Directive({
  selector: '[appAnnotationTooltip]',
  standalone: true,
})
export class AnnotationTooltipDirective {
  readonly tooltipText = input('');
  readonly tooltipVisible = input(false);
  readonly tooltipX = input(0);
  readonly tooltipY = input(0);

  private readonly renderer = inject(Renderer2);
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private tooltipElement: HTMLElement | null = null;
  private textNode: Text | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => this.destroy());

    effect(() => {
      const visible = this.tooltipVisible();
      const text = this.tooltipText();

      if (visible && text) {
        this.show(text, this.tooltipX(), this.tooltipY());
      } else {
        this.hide();
      }
    });
  }

  private show(text: string, x: number, y: number): void {
    if (!this.tooltipElement) {
      this.create();
    }

    this.textNode!.textContent = text;
    this.renderer.setStyle(this.tooltipElement, 'left', `${x}px`);
    this.renderer.setStyle(this.tooltipElement, 'top', `${y}px`);
    this.renderer.setStyle(this.tooltipElement, 'display', 'block');
  }

  private hide(): void {
    if (this.tooltipElement) {
      this.renderer.setStyle(this.tooltipElement, 'display', 'none');
    }
  }

  private create(): void {
    this.tooltipElement = this.renderer.createElement('div');
    this.textNode = this.renderer.createText('');
    this.renderer.appendChild(this.tooltipElement, this.textNode);

    const arrow = this.renderer.createElement('div');
    this.applyStyles(arrow, {
      position: 'absolute',
      top: '100%',
      left: '50%',
      transform: 'translateX(-50%)',
      border: '6px solid transparent',
      borderTopColor: '#333',
    });
    this.renderer.appendChild(this.tooltipElement, arrow);

    this.applyStyles(this.tooltipElement!, {
      position: 'fixed',
      transform: 'translateX(-50%) translateY(-100%)',
      background: '#333',
      color: '#fff',
      padding: '6px 12px',
      borderRadius: '6px',
      fontSize: '0.85rem',
      maxWidth: '280px',
      wordBreak: 'break-word',
      pointerEvents: 'none',
      zIndex: '1000',
      whiteSpace: 'pre-wrap',
      boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
      display: 'none',
    });

    this.renderer.appendChild(this.document.body, this.tooltipElement);
  }

  private destroy(): void {
    if (this.tooltipElement) {
      this.renderer.removeChild(this.document.body, this.tooltipElement);
      this.tooltipElement = null;
      this.textNode = null;
    }
  }

  private applyStyles(element: HTMLElement, styles: Record<string, string>): void {
    for (const [key, value] of Object.entries(styles)) {
      this.renderer.setStyle(element, key, value);
    }
  }
}
