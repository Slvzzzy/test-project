import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { take } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ArticleService } from '../../services/article.service';
import { AnnotationService } from '../../services/annotation.service';
import { Article } from '../../models/article.model';
import { ButtonComponent } from '../../shared/components/button/button.component';
import { AnnotatableTextComponent } from '../../shared/components/annotatable-text/annotatable-text.component';

@Component({
  selector: 'app-article-viewer',
  standalone: true,
  imports: [ButtonComponent, AnnotatableTextComponent],
  templateUrl: './article-viewer.component.html',
  styleUrl: './article-viewer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ArticleViewerComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly articleService = inject(ArticleService);
  private readonly annotationService = inject(AnnotationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly article = signal<Article | null>(null);
  readonly isLoading = signal(true);
  readonly error = signal('');

  ngOnInit(): void {
    const articleId = this.route.snapshot.paramMap.get('id');
    if (!articleId) {
      this.router.navigate(['/']);
      return;
    }

    this.articleService.getById(articleId).pipe(
      take(1),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(article => {
      if (article) {
        this.article.set(article);
        this.annotationService.loadForArticle(articleId);
      } else {
        this.router.navigate(['/']);
      }
      this.isLoading.set(false);
    });
  }

  onAnnotationError(message: string): void {
    this.error.set(message);
  }

  goBack(): void {
    this.router.navigate(['/']);
  }

  onEdit(): void {
    const article = this.article();
    if (article) {
      this.router.navigate(['/articles', article.id, 'edit']);
    }
  }
}
