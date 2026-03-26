import { ChangeDetectionStrategy, Component, DestroyRef, inject } from '@angular/core';
import { Router } from '@angular/router';
import { DatePipe } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ArticleService } from '../../services/article.service';
import { ButtonComponent } from '../../shared/components/button/button.component';

@Component({
  selector: 'app-article-list',
  standalone: true,
  imports: [DatePipe, ButtonComponent],
  templateUrl: './article-list.component.html',
  styleUrl: './article-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ArticleListComponent {
  private readonly articleService = inject(ArticleService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly articles = toSignal(this.articleService.getAll(), { initialValue: [] });

  onCreate(): void {
    this.router.navigate(['/articles', 'create']);
  }

  onView(id: string): void {
    this.router.navigate(['/articles', id]);
  }

  onEdit(id: string, event: Event): void {
    event.stopPropagation();
    this.router.navigate(['/articles', id, 'edit']);
  }

  onDelete(id: string, event: Event): void {
    event.stopPropagation();
    this.articleService.deleteArticle(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
  }
}
