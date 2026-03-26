import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, of, tap, throwError } from 'rxjs';
import { Annotation } from '../models/annotation.model';
import { ERROR_MESSAGES } from '../shared/constants/error-messages';
import { STORAGE_KEYS } from '../shared/constants/storage-keys';

interface OffsetUpdate {
  start: number;
  end: number;
}

@Injectable({ providedIn: 'root' })
export class AnnotationService {
  private readonly _annotations$ = new BehaviorSubject<Annotation[]>([]);

  getAnnotations(): Observable<Annotation[]> {
    return this._annotations$.asObservable();
  }

  loadForArticle(articleId: string): void {
    const raw = localStorage.getItem(this.storageKey(articleId));
    this._annotations$.next(raw ? JSON.parse(raw) : []);
  }

  addAnnotation(
    articleId: string,
    startOffset: number,
    endOffset: number,
    color: string,
    note: string,
  ): Observable<Annotation> {
    const hasOverlap = this._annotations$.value.some(
      existing => startOffset < existing.endOffset && endOffset > existing.startOffset,
    );
    if (hasOverlap) {
      return throwError(() => new Error(ERROR_MESSAGES.ANNOTATION_OVERLAP));
    }

    const annotation: Annotation = {
      id: crypto.randomUUID(),
      articleId,
      startOffset,
      endOffset,
      color,
      note,
    };

    return of(annotation).pipe(
      tap(() => this.persist(articleId, [...this._annotations$.value, annotation])),
    );
  }

  updateAnnotation(
    articleId: string,
    annotationId: string,
    color: string,
    note: string,
  ): Observable<Annotation> {
    const existing = this._annotations$.value.find(
      annotation => annotation.id === annotationId,
    );
    if (!existing) {
      return throwError(() => new Error(ERROR_MESSAGES.ANNOTATION_REMOVE_FAILED));
    }
    const updated = { ...existing, color, note };
    return of(updated).pipe(
      tap(() => {
        const list = this._annotations$.value.map(annotation =>
          annotation.id === annotationId ? updated : annotation,
        );
        this.persist(articleId, list);
      }),
    );
  }

  removeAnnotation(articleId: string, annotationId: string): Observable<void> {
    return of(undefined).pipe(
      tap(() => {
        const filtered = this._annotations$.value.filter(
          annotation => annotation.id !== annotationId,
        );
        this.persist(articleId, filtered);
      }),
    );
  }

  syncOffsets(
    articleId: string,
    updates: Map<string, OffsetUpdate>,
    presentInDom: Set<string>,
  ): void {
    const current = this._annotations$.value;
    let changed = false;

    const updated = current
      .filter(annotation => {
        if (!presentInDom.has(annotation.id)) {
          changed = true;
          return false;
        }
        const offsets = updates.get(annotation.id);
        if (offsets && offsets.start >= offsets.end) {
          changed = true;
          return false;
        }
        return true;
      })
      .map(annotation => {
        const offsets = updates.get(annotation.id);
        if (!offsets) return annotation;
        if (annotation.startOffset === offsets.start && annotation.endOffset === offsets.end) {
          return annotation;
        }
        changed = true;
        return { ...annotation, startOffset: offsets.start, endOffset: offsets.end };
      });

    if (changed) {
      this.persist(articleId, updated);
    }
  }

  private persist(articleId: string, annotations: Annotation[]): void {
    localStorage.setItem(this.storageKey(articleId), JSON.stringify(annotations));
    this._annotations$.next(annotations);
  }

  private storageKey(articleId: string): string {
    return `${STORAGE_KEYS.ANNOTATIONS_PREFIX}${articleId}`;
  }
}
