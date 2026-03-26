import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

@Component({
  selector: 'app-button',
  standalone: true,
  template: `
    <button
      type="button"
      [class]="cssClass()"
      [disabled]="disabled()"
      (click)="clicked.emit($event)"
    >
      <ng-content />
    </button>
  `,
  styleUrl: './button.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ButtonComponent {
  readonly variant = input<'default' | 'primary' | 'danger' | 'link'>('default');
  readonly size = input<'normal' | 'small'>('normal');
  readonly disabled = input(false);
  readonly clicked = output<Event>();

  readonly cssClass = computed(() => {
    const classes: string[] = [];
    if (this.variant() !== 'default') classes.push(this.variant());
    if (this.size() === 'small') classes.push('small');
    return classes.join(' ');
  });
}
