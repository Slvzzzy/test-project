import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, EMPTY, take } from 'rxjs';
import { ArticleService } from '../../services/article.service';
import { AnnotationService } from '../../services/annotation.service';
import { ButtonComponent } from '../../shared/components/button/button.component';
import { TextFieldComponent } from '../../shared/components/text-field/text-field.component';
import { AnnotatableTextComponent } from '../../shared/components/annotatable-text/annotatable-text.component';
import { ERROR_MESSAGES } from '../../shared/constants/error-messages';
import { STORAGE_KEYS } from '../../shared/constants/storage-keys';

@Component({
  selector: 'app-article-editor',
  standalone: true,
  imports: [ReactiveFormsModule, ButtonComponent, TextFieldComponent, AnnotatableTextComponent],
  templateUrl: './article-editor.component.html',
  styleUrl: './article-editor.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ArticleEditorComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly articleService = inject(ArticleService);
  private readonly annotationService = inject(AnnotationService);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  readonly form = this.fb.nonNullable.group({
    title: ['', Validators.required],
  });

  readonly isEdit = signal(false);
  readonly isLoading = signal(true);
  readonly isSaving = signal(false);
  readonly error = signal('');
  readonly content = signal('');
  readonly articleId = signal('');

  ngOnInit(): void {
    const routeId = this.route.snapshot.paramMap.get('id');
    if (routeId && routeId !== 'create') {
      this.isEdit.set(true);
      this.articleId.set(routeId);
      this.articleService.getById(routeId).pipe(
        take(1),
        takeUntilDestroyed(this.destroyRef),
      ).subscribe(article => {
        if (article) {
          this.form.patchValue({ title: article.title });
          this.content.set(article.content);
        } else {
          this.error.set(ERROR_MESSAGES.ARTICLE_NOT_FOUND);
        }
        this.isLoading.set(false);
      });
      this.annotationService.loadForArticle(routeId);
    } else {
      this.articleId.set(crypto.randomUUID());
      this.annotationService.loadForArticle(this.articleId());
      this.isLoading.set(false);
    }
  }

  onContentChange(text: string): void {
    this.content.set(text);
  }

  onAnnotationError(message: string): void {
    this.error.set(message);
  }

  onSave(): void {
    if (this.form.invalid || !this.content().trim() || this.isSaving()) return;

    const { title } = this.form.getRawValue();
    this.isSaving.set(true);
    this.error.set('');

    const save$ = this.isEdit()
      ? this.articleService.updateArticle(this.articleId(), title.trim(), this.content().trim())
      : this.articleService.createArticleWithId(this.articleId(), title.trim(), this.content().trim());

    save$.pipe(
      takeUntilDestroyed(this.destroyRef),
      catchError(err => {
        this.error.set(err.message || ERROR_MESSAGES.SAVE_FAILED);
        this.isSaving.set(false);
        return EMPTY;
      }),
    ).subscribe(article => {
      this.isSaving.set(false);
      this.router.navigate(['/articles', article.id]);
    });
  }

  onCancel(): void {
    if (!this.isEdit()) {
      localStorage.removeItem(`${STORAGE_KEYS.ANNOTATIONS_PREFIX}${this.articleId()}`);
    }
    this.router.navigate(['/']);
  }
}
