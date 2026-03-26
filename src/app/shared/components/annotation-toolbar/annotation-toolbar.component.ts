import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { ButtonComponent } from '../button/button.component';
import { TextFieldComponent } from '../text-field/text-field.component';
import { AnnotationFormEvent } from '../../interfaces/annotation-form-event';

@Component({
  selector: 'app-annotation-toolbar',
  standalone: true,
  imports: [ButtonComponent, TextFieldComponent],
  templateUrl: './annotation-toolbar.component.html',
  styleUrl: './annotation-toolbar.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AnnotationToolbarComponent {
  readonly noteField = viewChild<ElementRef>('noteField');

  readonly visible = input(false);
  readonly positionX = input(0);
  readonly positionY = input(0);
  readonly below = input(false);
  readonly colors = input<readonly string[]>([]);

  readonly addAnnotation = output<AnnotationFormEvent>();
  readonly updateAnnotation = output<AnnotationFormEvent>();
  readonly deleteAnnotation = output<void>();
  readonly cancel = output<void>();

  readonly mode = signal<'create' | 'edit'>('create');
  readonly selectedColor = signal('');
  readonly noteText = signal('');

  selectColor(color: string): void {
    this.selectedColor.set(color);
  }

  onNoteChange(value: string): void {
    this.noteText.set(value.trim());
  }

  onAdd(): void {
    if (!this.noteText() || !this.selectedColor()) return;
    this.addAnnotation.emit({ color: this.selectedColor(), note: this.noteText() });
  }

  onUpdate(): void {
    if (!this.noteText() || !this.selectedColor()) return;
    this.updateAnnotation.emit({ color: this.selectedColor(), note: this.noteText() });
  }

  onDelete(): void {
    this.deleteAnnotation.emit();
  }

  onCancel(): void {
    this.cancel.emit();
  }

  resetForCreate(defaultColor?: string): void {
    this.mode.set('create');
    this.selectedColor.set(defaultColor ?? this.colors()[0] ?? '');
    this.noteText.set('');
    setTimeout(() => {
      const field = this.noteField()?.nativeElement;
      const textarea = field?.querySelector?.('textarea') ?? field;
      textarea?.focus?.();
    });
  }

  resetForEdit(color: string, note: string): void {
    this.mode.set('edit');
    this.selectedColor.set(color);
    this.noteText.set(note);
  }
}
