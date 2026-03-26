import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, map, of, tap, throwError } from 'rxjs';
import { Article } from '../models/article.model';
import { ERROR_MESSAGES } from '../shared/constants/error-messages';
import { STORAGE_KEYS } from '../shared/constants/storage-keys';

@Injectable({ providedIn: 'root' })
export class ArticleService {
  private readonly _articles$ = new BehaviorSubject<Article[]>(this.load());

  getAll(): Observable<Article[]> {
    return this._articles$.asObservable();
  }

  getById(id: string): Observable<Article | undefined> {
    return this._articles$.pipe(map(articles => articles.find(article => article.id === id)));
  }

  createArticle(title: string, content: string): Observable<Article> {
    return this.createArticleWithId(crypto.randomUUID(), title, content);
  }

  createArticleWithId(id: string, title: string, content: string): Observable<Article> {
    const article: Article = {
      id,
      title,
      content,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    return of(article).pipe(
      tap(() => this.persist([...this._articles$.value, article])),
    );
  }

  updateArticle(id: string, title: string, content: string): Observable<Article> {
    const existing = this._articles$.value.find(article => article.id === id);
    if (!existing) {
      return throwError(() => new Error(ERROR_MESSAGES.ARTICLE_NOT_FOUND));
    }
    const updated = { ...existing, title, content, updatedAt: Date.now() };
    return of(updated).pipe(
      tap(() => {
        this.persist(
          this._articles$.value.map(article => (article.id === id ? updated : article)),
        );
      }),
    );
  }

  deleteArticle(id: string): Observable<void> {
    return of(undefined).pipe(
      tap(() => {
        this.persist(this._articles$.value.filter(article => article.id !== id));
        localStorage.removeItem(`${STORAGE_KEYS.ANNOTATIONS_PREFIX}${id}`);
      }),
    );
  }

  private persist(articles: Article[]): void {
    localStorage.setItem(STORAGE_KEYS.ARTICLES, JSON.stringify(articles));
    this._articles$.next(articles);
  }

  private load(): Article[] {
    const raw = localStorage.getItem(STORAGE_KEYS.ARTICLES);
    return raw ? JSON.parse(raw) : [];
  }
}
