import { Routes } from '@angular/router';
import { PressureRoomComponent } from './pages/pressure-room/pressure-room.component';
import { DashboardComponent } from './pages/dashboard/dashboard.component';
import { QuizComponent } from './pages/quiz/quiz.component';
import { QuestionsComponent } from './pages/questions/questions.component';
import { AuthComponent } from './pages/auth/auth.component';
import { RoadmapComponent } from './pages/roadmap/roadmap.component';
import { AnalyticsComponent } from './pages/analytics/analytics.component';
import { NotesComponent } from './pages/notes/notes.component';

export const routes: Routes = [
  { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
  { path: 'dashboard', component: DashboardComponent },
  { path: 'roadmap', component: RoadmapComponent },
  { path: 'questions', component: QuestionsComponent },
  { path: 'pressure-room', component: PressureRoomComponent },
  { path: 'quiz', component: QuizComponent },
  { path: 'analytics', component: AnalyticsComponent },
  { path: 'notes', component: NotesComponent },
  { path: 'auth', component: AuthComponent },
  { path: '**', redirectTo: 'dashboard' },
];
