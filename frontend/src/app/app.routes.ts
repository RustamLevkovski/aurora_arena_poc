import { Routes } from '@angular/router';
import { PressureRoomComponent } from './pages/pressure-room/pressure-room.component';
import { DashboardComponent } from './pages/dashboard/dashboard.component';
import { QuizComponent } from './pages/quiz/quiz.component';
import { QuestionsComponent } from './pages/questions/questions.component';
import { AuthComponent } from './pages/auth/auth.component';

export const routes: Routes = [
  { path: '', redirectTo: 'pressure-room', pathMatch: 'full' },
  { path: 'pressure-room', component: PressureRoomComponent },
  { path: 'dashboard', component: DashboardComponent },
  { path: 'quiz', component: QuizComponent },
  { path: 'questions', component: QuestionsComponent },
  { path: 'auth', component: AuthComponent },
  { path: '**', redirectTo: 'pressure-room' },
];
