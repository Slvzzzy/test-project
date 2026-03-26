import { Routes } from '@angular/router';
import { ArticleListComponent } from './components/article-list/article-list.component';
import { ArticleEditorComponent } from './components/article-editor/article-editor.component';
import { ArticleViewerComponent } from './components/article-viewer/article-viewer.component';

export const routes: Routes = [
  { path: '', component: ArticleListComponent },
  { path: 'articles/create', component: ArticleEditorComponent },
  { path: 'articles/:id', component: ArticleViewerComponent },
  { path: 'articles/:id/edit', component: ArticleEditorComponent },
  { path: '**', redirectTo: '' },
];
