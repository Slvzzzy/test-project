import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { catchError, EMPTY } from 'rxjs';
import {AnnotationService} from '../../../services/annotation.service';
import {ButtonComponent} from '../button/button.component';
import {
  AnnotatableContentDirective,
  TextSelectionEvent,
  AnnotationHoverEvent,
  AnnotationClickEvent,
  AnnotationSyncEvent,
} from './annotatable-content/annotatable-content.directive';
import {AnnotationToolbarComponent} from '../annotation-toolbar/annotation-toolbar.component';
import {AnnotationFormEvent} from '../../interfaces/annotation-form-event';
import {AnnotationTooltipDirective} from './annotation-tooltip/annotation-tooltip.directive';
import {ERROR_MESSAGES} from '../../constants/error-messages';
import {ANNOTATION_COLORS} from '../../constants/annotation-colors';

const TOOLBAR_HEIGHT = 160;

@Component({
  selector: 'app-annotatable-text',
  standalone: true,
  imports: [
    ButtonComponent,
    AnnotatableContentDirective,
    AnnotationToolbarComponent,
    AnnotationTooltipDirective,
  ],
  templateUrl: './annotatable-text.component.html',
  styleUrl: './annotatable-text.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AnnotatableTextComponent {
  private readonly annotationService = inject(AnnotationService);
  private readonly destroyRef = inject(DestroyRef);

  private _selectionStart = 0;
  private _selectionEnd = 0;
  private _editingAnnotationId: string | null = null;

  readonly toolbar = viewChild<AnnotationToolbarComponent>('toolbar');

  readonly articleId = input.required<string>();
  readonly content = input.required<string>();
  readonly editable = input(false);

  readonly contentChange = output<string>();
  readonly error = output<string>();

  readonly annotations = toSignal(this.annotationService.getAnnotations(), { initialValue: [] });
  readonly colors = ANNOTATION_COLORS;

  readonly showToolbar = signal(false);
  readonly toolbarX = signal(0);
  readonly toolbarY = signal(0);
  readonly toolbarBelow = signal(false);

  readonly tooltipVisible = signal(false);
  readonly tooltipX = signal(0);
  readonly tooltipY = signal(0);
  readonly tooltipText = signal('');

  onContentChange(text: string): void {
    this.contentChange.emit(text);
  }

  onSelectionChange(event: TextSelectionEvent): void {
    this._selectionStart = event.start;
    this._selectionEnd = event.end;
    this._editingAnnotationId = null;

    this.positionToolbar(event.rect);
    this.showToolbar.set(true);
    this.toolbar()?.resetForCreate();
  }

  onAnnotationClick(event: AnnotationClickEvent): void {
    this._editingAnnotationId = event.annotation.id;

    this.positionToolbar(event.rect);
    this.showToolbar.set(true);
    this.toolbar()?.resetForEdit(event.annotation.color, event.annotation.note);
  }

  onAnnotationHover(event: AnnotationHoverEvent | null): void {
    if (this.showToolbar()) return;

    if (event) {
      this.tooltipText.set(event.annotation.note);
      this.tooltipX.set(event.rect.left + event.rect.width / 2);
      this.tooltipY.set(event.rect.top - 8);
      this.tooltipVisible.set(true);
    } else {
      this.tooltipVisible.set(false);
    }
  }

  onAnnotationSync(event: AnnotationSyncEvent): void {
    this.annotationService.syncOffsets(this.articleId(), event.updates, event.foundIds);
  }

  onAddAnnotation(event: AnnotationFormEvent): void {
    this.annotationService
      .addAnnotation(
        this.articleId(),
        this._selectionStart,
        this._selectionEnd,
        event.color,
        event.note,
      )
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        catchError(err => {
          this.error.emit(err.message || ERROR_MESSAGES.ANNOTATION_ADD_FAILED);
          return EMPTY;
        }),
      )
      .subscribe(() => {
        this.showToolbar.set(false);
        window.getSelection()?.removeAllRanges();
      });
  }

  onUpdateAnnotation(event: AnnotationFormEvent): void {
    if (!this._editingAnnotationId) return;
    this.annotationService
      .updateAnnotation(this.articleId(), this._editingAnnotationId, event.color, event.note)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        catchError(err => {
          this.error.emit(err.message || ERROR_MESSAGES.ANNOTATION_ADD_FAILED);
          return EMPTY;
        }),
      )
      .subscribe(() => {
        this._editingAnnotationId = null;
        this.showToolbar.set(false);
      });
  }

  onDeleteAnnotation(): void {
    if (!this._editingAnnotationId) return;
    this.onRemoveAnnotation(this._editingAnnotationId);
    this._editingAnnotationId = null;
    this.showToolbar.set(false);
  }

  onCancelAnnotation(): void {
    this._editingAnnotationId = null;
    this.showToolbar.set(false);
    window.getSelection()?.removeAllRanges();
  }

  onRemoveAnnotation(annotationId: string): void {
    this.annotationService
      .removeAnnotation(this.articleId(), annotationId)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        catchError(err => {
          this.error.emit(err.message || ERROR_MESSAGES.ANNOTATION_REMOVE_FAILED);
          return EMPTY;
        }),
      )
      .subscribe();
  }

  private positionToolbar(rect: DOMRect): void {
    const fitsAbove = rect.top > TOOLBAR_HEIGHT + 12;
    this.toolbarX.set(rect.left + rect.width / 2);
    this.toolbarBelow.set(!fitsAbove);
    this.toolbarY.set(fitsAbove ? rect.top - 12 : rect.bottom + 12);
    this.tooltipVisible.set(false);
  }
}
