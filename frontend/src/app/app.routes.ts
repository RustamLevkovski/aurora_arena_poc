import { Routes } from '@angular/router';
import { PressureRoomComponent } from './pages/pressure-room/pressure-room.component';
import { DashboardComponent } from './pages/dashboard/dashboard.component';
import { QuizComponent } from './pages/quiz/quiz.component';
import { QuestionsComponent } from './pages/questions/questions.component';
import { FlashcardsComponent } from './pages/flashcards/flashcards.component';
import { BlitzComponent } from './pages/blitz/blitz.component';
import { AuthComponent } from './pages/auth/auth.component';
import { RoadmapComponent } from './pages/roadmap/roadmap.component';
import { AnalyticsComponent } from './pages/analytics/analytics.component';
import { NotesComponent } from './pages/notes/notes.component';
import { AdminComponent } from './pages/admin/admin.component';
import { authGuard, roleGuard } from './guards/auth.guards';

export const routes: Routes = [
  { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
  { path: 'auth', component: AuthComponent },
  { path: 'blitz', component: BlitzComponent },
  { path: 'dashboard', component: DashboardComponent, canActivate: [authGuard] },
  { path: 'roadmap', component: RoadmapComponent, canActivate: [authGuard] },
  { path: 'questions', component: QuestionsComponent, canActivate: [authGuard] },
  { path: 'flashcards', component: FlashcardsComponent, canActivate: [authGuard] },
  { path: 'pressure-room', component: PressureRoomComponent, canActivate: [authGuard] },
  { path: 'quiz', component: QuizComponent, canActivate: [authGuard] },
  { path: 'analytics', component: AnalyticsComponent, canActivate: [authGuard] },
  { path: 'notes', component: NotesComponent, canActivate: [authGuard] },
  {
    path: 'admin',
    component: AdminComponent,
    canActivate: [authGuard, roleGuard(['MENTOR', 'ADMIN'])],
  },
  { path: '**', redirectTo: 'dashboard' },
];
