import { Component, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatRadioModule } from '@angular/material/radio';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { API_BASE, LocalDbService } from '../../services/local-db.service';
import { XrayService } from '../../services/xray.service';

@Component({
  selector: 'app-quiz',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    MatCardModule,
    MatButtonModule,
    MatRadioModule,
    MatCheckboxModule,
  ],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1>Timed Quiz Mode (Test Format)</h1>
          <p class="subtitle">Single Choice (Radio) &amp; Multiple Choice (Checkbox) · Deterministic Server-Side Grading</p>
        </div>
        <div style="display:flex; gap:10px; align-items:center;">
          <span class="m3-pill m3-pill-primary mono">⏱ 04:12 remaining</span>
          @if (gradeResult()) {
            <button mat-stroked-button (click)="resetQuiz()">Retake Test</button>
          }
        </div>
      </div>

      @if (!gradeResult()) {
        <div style="display:flex; flex-direction:column; gap:16px; max-width:820px; margin:0 auto;">
          @for (q of quizQuestions(); track q.id; let i = $index) {
            <mat-card class="m3-card-elevated" style="padding:24px;">
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
                <span class="m3-pill" [class]="q.type === 'SINGLE_CHOICE' ? 'm3-pill m3-pill-primary' : 'm3-pill m3-pill-warning'">
                  {{ q.type === 'SINGLE_CHOICE' ? 'Single Choice · Pick 1' : 'Multiple Choice · Select all that apply' }}
                </span>
                <span class="m3-pill m3-pill-neutral">{{ q.topic }} · {{ q.difficulty }}</span>
              </div>

              <h3 style="margin:0 0 14px; font-size:16px; font-weight:600;">{{ i + 1 }}. {{ q.title }}</h3>

              @if (q.type === 'SINGLE_CHOICE') {
                <mat-radio-group
                  [ngModel]="singleSelections()[q.id]"
                  (ngModelChange)="setSingle(q.id, $event)"
                  style="display:flex; flex-direction:column; gap:10px;"
                >
                  @for (opt of q.options || []; track opt.id) {
                    <label class="option-card" [class.selected]="singleSelections()[q.id] === opt.id">
                      <mat-radio-button [value]="opt.id">
                        <strong>{{ opt.id }}.</strong> {{ opt.text }}
                      </mat-radio-button>
                    </label>
                  }
                </mat-radio-group>
              } @else {
                <div style="display:flex; flex-direction:column; gap:10px;">
                  @for (opt of q.options || []; track opt.id) {
                    <label class="option-card" [class.selected]="isMultiChecked(q.id, opt.id)">
                      <mat-checkbox
                        [checked]="isMultiChecked(q.id, opt.id)"
                        (change)="toggleMulti(q.id, opt.id, $event.checked)"
                      >
                        <strong>{{ opt.id }}.</strong> {{ opt.text }}
                      </mat-checkbox>
                    </label>
                  }
                </div>
              }
            </mat-card>
          }

          <div style="display:flex; justify-content:flex-end;">
            <button mat-flat-button color="primary" (click)="submitQuiz()" style="padding:0 24px; height:42px;">
              Submit Test &amp; Grade
            </button>
          </div>
        </div>
      } @else {
        <div style="max-width:820px; margin:0 auto; display:flex; flex-direction:column; gap:14px;">
          <mat-card class="m3-card-elevated" style="padding:24px; display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:16px;">
            <div style="display:flex; align-items:center; gap:16px;">
              <div style="width:68px; height:68px; border-radius:50%; border:4px solid var(--success); color:var(--success); display:flex; align-items:center; justify-content:center; font-size:18px; font-weight:700;">
                {{ gradeResult().percentage }}%
              </div>
              <div>
                <h2 style="margin:0 0 4px; font-size:17px;">Quiz Graded ({{ gradeResult().totalScore }} / {{ gradeResult().maxScore }})</h2>
                <p class="subtitle">Persisted to localStorage · Readiness Dashboard updated</p>
              </div>
            </div>
            <div style="display:flex; gap:10px;">
              <button mat-stroked-button (click)="resetQuiz()">Retake Test</button>
              <a mat-flat-button color="primary" routerLink="/dashboard">Dashboard</a>
            </div>
          </mat-card>

          @for (item of gradeResult().results; track item.questionId) {
            <mat-card class="m3-card" style="padding:20px;">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; margin-bottom:8px;">
                <strong style="font-size:14px;">{{ item.title }}</strong>
                <span [class]="item.isExact ? 'kw-hit' : 'kw-miss'">
                  {{ item.isExact ? '● Correct (+1)' : 'Score: ' + item.score }}
                </span>
              </div>
              <div style="font-size:12.5px; color:var(--muted); margin-bottom:10px;">
                Your Selection: <strong>{{ item.selectedOptionIds.join(', ') || 'None' }}</strong> ·
                Correct: <strong>{{ item.correctOptionIds.join(', ') }}</strong>
              </div>
              <div style="font-size:13px; background:var(--surface-subtle); border:1px solid var(--border); padding:12px 14px; border-radius:10px; line-height:1.5;">
                <strong>Explanation:</strong> {{ item.explanation }}
              </div>
            </mat-card>
          }
        </div>
      }
    </div>
  `,
})
export class QuizComponent {
  readonly quizQuestions = computed(() =>
    this.db
      .questions()
      .filter((q) => q.type === 'SINGLE_CHOICE' || q.type === 'MULTIPLE_CHOICE'),
  );

  readonly singleSelections = signal<Record<string, string>>({});
  readonly multiSelections = signal<Record<string, string[]>>({});
  readonly gradeResult = signal<any>(null);

  constructor(
    public readonly db: LocalDbService,
    private readonly http: HttpClient,
    private readonly xray: XrayService,
  ) {}

  setSingle(qId: string, optId: string): void {
    this.singleSelections.update((m) => ({ ...m, [qId]: optId }));
  }

  isMultiChecked(qId: string, optId: string): boolean {
    return (this.multiSelections()[qId] || []).includes(optId);
  }

  toggleMulti(qId: string, optId: string, checked: boolean): void {
    this.multiSelections.update((m) => {
      const curr = new Set(m[qId] || []);
      if (checked) curr.add(optId);
      else curr.delete(optId);
      return { ...m, [qId]: Array.from(curr) };
    });
  }

  submitQuiz(): void {
    const answers = this.quizQuestions().map((q) => ({
      questionId: q.id,
      selectedOptionIds:
        q.type === 'SINGLE_CHOICE'
          ? this.singleSelections()[q.id]
            ? [this.singleSelections()[q.id]]
            : []
          : this.multiSelections()[q.id] || [],
    }));

    this.http
      .post<any>(`${API_BASE}/practice/quiz/grade`, { answers })
      .subscribe({
        next: (res) => this.applyGradeResult(res),
        error: () => {
          // Client-side deterministic grading fallback for GitHub Pages
          const results = answers.map((ans) => {
            const q = this.quizQuestions().find((item) => item.id === ans.questionId);
            const correct = [...(q?.correctOptionIds || [])].sort();
            const selected = [...ans.selectedOptionIds].sort();
            let score = 0;
            if (q?.type === 'SINGLE_CHOICE') {
              score = selected.length === 1 && selected[0] === correct[0] ? 1 : 0;
            } else if (q?.type === 'MULTIPLE_CHOICE' && correct.length > 0) {
              const exact =
                selected.length === correct.length &&
                selected.every((v, idx) => v === correct[idx]);
              if (exact) score = 1;
              else {
                const hits = selected.filter((s) => correct.includes(s)).length;
                const wrong = selected.filter((s) => !correct.includes(s)).length;
                score = Math.max(0, Number(((hits - wrong) / correct.length).toFixed(2)));
              }
            }
            return {
              questionId: ans.questionId,
              title: q?.title || '',
              selectedOptionIds: selected,
              correctOptionIds: correct,
              score,
              isExact: score === 1,
              explanation: q?.explanation || '',
            };
          });
          const totalScore = Number(results.reduce((a, b) => a + b.score, 0).toFixed(2));
          const percentage = results.length ? Math.round((totalScore / results.length) * 100) : 0;
          this.xray.emitLocal({
            method: 'POST',
            path: '/api/practice/quiz/grade',
            status: 200,
            durationMs: 9,
            badge: `GRADED ${percentage}%`,
            severity: 'success',
            details: `Deterministic test grader (${totalScore}/${results.length})`,
          });
          this.applyGradeResult({ percentage, totalScore, maxScore: results.length, results });
        },
      });
  }

  private applyGradeResult(res: any): void {
    this.gradeResult.set(res);
    this.db.saveQuizAttempt({
      id: `qa_${Date.now()}`,
      topic: 'Security',
      percentage: res.percentage,
      totalScore: res.totalScore,
      maxScore: res.maxScore,
      createdAt: new Date().toISOString(),
    });
  }

  resetQuiz(): void {
    this.gradeResult.set(null);
    this.singleSelections.set({});
    this.multiSelections.set({});
  }
}
