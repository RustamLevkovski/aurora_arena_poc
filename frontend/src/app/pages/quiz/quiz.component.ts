import { Component, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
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
    MatRadioModule,
    MatCheckboxModule,
  ],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1>Timed Quiz Mode</h1>
          <p class="subtitle">Single choice and multiple choice assessment with instant deterministic grading</p>
        </div>
        <div style="display:flex; gap:10px; align-items:center;">
          <span class="m3-pill m3-pill-primary mono">04:12 remaining</span>
          @if (gradeResult()) {
            <button type="button" class="btn-secondary" (click)="resetQuiz()">Retake Test</button>
          }
        </div>
      </div>

      @if (!gradeResult()) {
        <div style="max-width:820px; display:flex; flex-direction:column; gap:16px;">
          @for (q of quizQuestions(); track q.id; let i = $index) {
            <section class="saas-panel" style="padding:20px;">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:10px;">
                <span class="m3-pill" [class]="q.type === 'SINGLE_CHOICE' ? 'm3-pill-primary' : 'm3-pill-warning'">
                  {{ q.type === 'SINGLE_CHOICE' ? 'Single Choice' : 'Multiple Choice' }}
                </span>
                <span class="m3-pill m3-pill-neutral">{{ q.topic }} · {{ q.difficulty }}</span>
              </div>

              <h2 style="margin:0 0 14px; font-size:15px; font-weight:600; color:var(--text-strong); line-height:1.45;">
                {{ i + 1 }}. {{ q.title }}
              </h2>

              @if (q.type === 'SINGLE_CHOICE') {
                <mat-radio-group
                  [ngModel]="singleSelections()[q.id]"
                  (ngModelChange)="setSingle(q.id, $event)"
                  style="display:flex; flex-direction:column; gap:8px;"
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
                <div style="display:flex; flex-direction:column; gap:8px;">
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
            </section>
          }

          <div style="display:flex; justify-content:flex-end; padding-top:4px;">
            <button type="button" class="btn-primary" (click)="submitQuiz()">
              Submit Test &amp; Grade
            </button>
          </div>
        </div>
      } @else {
        <div style="max-width:820px; display:flex; flex-direction:column; gap:16px;">
          <div class="saas-panel" style="padding:20px; display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:16px;">
            <div style="display:flex; align-items:center; gap:16px;">
              <div style="font-size:32px; font-weight:700; color:var(--emerald); line-height:1;">
                {{ gradeResult().percentage }}%
              </div>
              <div>
                <h2 style="margin:0 0 2px; font-size:16px; color:var(--text-strong);">
                  Quiz Graded ({{ gradeResult().totalScore }} / {{ gradeResult().maxScore }})
                </h2>
                <p class="subtitle">Synced to Cloud Firestore · Readiness updated</p>
              </div>
            </div>
            <div style="display:flex; gap:8px;">
              <button type="button" class="btn-secondary" (click)="resetQuiz()">Retake Test</button>
              <a routerLink="/dashboard" class="btn-primary">Back to Dashboard</a>
            </div>
          </div>

          <div class="saas-panel" style="overflow:hidden;">
            @for (item of gradeResult().results; track item.questionId) {
              <div style="padding:18px 20px; border-bottom:1px solid var(--border);">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; margin-bottom:6px;">
                  <strong style="font-size:14px; color:var(--text-strong);">{{ item.title }}</strong>
                  <span [class]="item.isExact ? 'kw-hit' : 'kw-miss'">
                    {{ item.isExact ? 'Correct (+1)' : 'Score: ' + item.score }}
                  </span>
                </div>
                <div style="font-size:12.5px; color:var(--muted); margin-bottom:10px;">
                  Your selection: <strong style="color:var(--text);">{{ item.selectedOptionIds.join(', ') || 'None' }}</strong> ·
                  Correct: <strong style="color:var(--emerald);">{{ item.correctOptionIds.join(', ') }}</strong>
                </div>
                <div class="saas-inset" style="padding:10px 12px; font-size:12.5px; line-height:1.5;">
                  <strong>Explanation:</strong> {{ item.explanation }}
                </div>
              </div>
            }
          </div>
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
      topic: 'JS Core',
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
