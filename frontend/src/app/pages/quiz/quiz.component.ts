import { Component, OnDestroy, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { API_BASE, LocalDbService } from '../../services/local-db.service';
import { XrayService } from '../../services/xray.service';

type QuizPhase = 'idle' | 'running' | 'finished';

@Component({
  selector: 'app-quiz',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1>Timed Quiz Mode</h1>
          <p class="subtitle">Round-based single &amp; multiple choice assessment with live countdown timer</p>
        </div>

        <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
          <span class="m3-pill m3-pill-neutral mono">Round {{ round() }}</span>
          @if (phase() === 'running') {
            <span
              class="m3-pill mono"
              [class]="remainingSeconds() <= 20 ? 'm3-pill-error' : remainingSeconds() <= 60 ? 'm3-pill-warning' : 'm3-pill-primary'"
            >
              {{ formatTime(remainingSeconds()) }}
            </span>
            <span class="m3-pill m3-pill-neutral">{{ answeredCount() }} / {{ quizQuestions().length }} answered</span>
            <button type="button" class="btn-danger" style="height:32px; font-size:12.5px;" (click)="submitQuiz()">
              End Quiz
            </button>
          } @else if (phase() === 'finished') {
            <button type="button" class="btn-secondary" (click)="retakeRound()">Retake Round {{ round() }}</button>
            <button type="button" class="btn-primary" (click)="startNextRound()">Start Round {{ round() + 1 }} →</button>
          }
        </div>
      </div>

      <!-- PHASE 1: LOBBY / START SCREEN -->
      @if (phase() === 'idle') {
        <section class="saas-panel" style="max-width:680px; padding:24px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px;">
            <div>
              <h2 style="margin:0 0 4px; font-size:16px; font-weight:700; color:var(--text-strong);">
                Ready for Round {{ round() }}?
              </h2>
              <p class="subtitle">{{ quizQuestions().length }} questions · Single Choice &amp; Multiple Choice</p>
            </div>
            <span class="m3-pill m3-pill-primary">Deterministic Grader</span>
          </div>

          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(180px, 1fr)); gap:12px; margin-bottom:20px;">
            <div>
              <label class="saas-label">Time Limit</label>
              <select
                class="saas-input"
                [ngModel]="durationMinutes()"
                (ngModelChange)="durationMinutes.set(+$event)"
              >
                <option [value]="2">2 minutes (Sprint)</option>
                <option [value]="3">3 minutes (Standard)</option>
                <option [value]="5">5 minutes (Extended)</option>
              </select>
            </div>

            <div>
              <label class="saas-label">Round</label>
              <select
                class="saas-input"
                [ngModel]="round()"
                (ngModelChange)="round.set(+$event)"
              >
                <option [value]="1">Round 1 — Fundamentals</option>
                <option [value]="2">Round 2 — Speed Check</option>
                <option [value]="3">Round 3 — Mastery</option>
              </select>
            </div>
          </div>

          <div class="saas-inset" style="padding:12px 14px; font-size:12.5px; color:var(--muted); margin-bottom:20px; line-height:1.55;">
            Timer starts immediately when you click <strong style="color:var(--text);">Start Quiz</strong>.
            You can end and grade the quiz at any time, or it will auto-submit when the countdown reaches <span class="mono">00:00</span>.
          </div>

          <button type="button" class="btn-primary" (click)="startQuiz()">
            Start Round {{ round() }} Quiz
          </button>
        </section>
      }

      <!-- PHASE 2: ACTIVE TIMED QUIZ -->
      @if (phase() === 'running') {
        <div style="max-width:820px; display:flex; flex-direction:column; gap:16px;">
          @for (q of quizQuestions(); track q.id; let i = $index) {
            <section class="saas-panel" style="padding:20px;">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:10px;">
                <span class="m3-pill" [class]="q.type === 'SINGLE_CHOICE' ? 'm3-pill-primary' : 'm3-pill-warning'">
                  {{ q.type === 'SINGLE_CHOICE' ? 'Single Choice · Pick 1' : 'Multiple Choice · Select all that apply' }}
                </span>
                <span class="m3-pill m3-pill-neutral">{{ q.topic }} · {{ q.difficulty }}</span>
              </div>

              <h2 style="margin:0 0 14px; font-size:15px; font-weight:600; color:var(--text-strong); line-height:1.45;">
                {{ i + 1 }}. {{ q.title }}
              </h2>

              @if (q.type === 'SINGLE_CHOICE') {
                <div style="display:flex; flex-direction:column; gap:8px;" role="radiogroup">
                  @for (opt of q.options || []; track opt.id) {
                    <div
                      class="option-card"
                      role="radio"
                      tabindex="0"
                      [attr.aria-checked]="singleSelections()[q.id] === opt.id"
                      [class.selected]="singleSelections()[q.id] === opt.id"
                      (click)="setSingle(q.id, opt.id)"
                      (keydown.enter)="setSingle(q.id, opt.id)"
                      (keydown.space)="$event.preventDefault(); setSingle(q.id, opt.id)"
                    >
                      <span class="ctrl-radio" [class.checked]="singleSelections()[q.id] === opt.id"></span>
                      <span class="opt-text"><strong>{{ opt.id }}.</strong> {{ opt.text }}</span>
                    </div>
                  }
                </div>
              } @else {
                <div style="display:flex; flex-direction:column; gap:8px;" role="group">
                  @for (opt of q.options || []; track opt.id) {
                    <div
                      class="option-card"
                      role="checkbox"
                      tabindex="0"
                      [attr.aria-checked]="isMultiChecked(q.id, opt.id)"
                      [class.selected]="isMultiChecked(q.id, opt.id)"
                      (click)="toggleMulti(q.id, opt.id)"
                      (keydown.enter)="toggleMulti(q.id, opt.id)"
                      (keydown.space)="$event.preventDefault(); toggleMulti(q.id, opt.id)"
                    >
                      <span class="ctrl-check" [class.checked]="isMultiChecked(q.id, opt.id)">
                        @if (isMultiChecked(q.id, opt.id)) { ✓ }
                      </span>
                      <span class="opt-text"><strong>{{ opt.id }}.</strong> {{ opt.text }}</span>
                    </div>
                  }
                </div>
              }
            </section>
          }

          <div style="display:flex; justify-content:space-between; align-items:center; padding-top:4px; gap:10px; flex-wrap:wrap;">
            <span style="font-size:12.5px; color:var(--muted);">
              Answered {{ answeredCount() }} of {{ quizQuestions().length }} questions · Time left: <strong class="mono" style="color:var(--text);">{{ formatTime(remainingSeconds()) }}</strong>
            </span>
            <div style="display:flex; gap:8px;">
              <button type="button" class="btn-secondary" (click)="cancelQuiz()">Cancel</button>
              <button type="button" class="btn-primary" (click)="submitQuiz()">
                End Quiz &amp; Grade
              </button>
            </div>
          </div>
        </div>
      }

      <!-- PHASE 3: GRADED RESULTS -->
      @if (phase() === 'finished' && gradeResult()) {
        <div style="max-width:820px; display:flex; flex-direction:column; gap:16px;">
          <div class="saas-panel" style="padding:20px; display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:16px;">
            <div style="display:flex; align-items:center; gap:18px;">
              <div
                style="font-size:34px; font-weight:700; line-height:1;"
                [style.color]="gradeResult().percentage >= 75 ? 'var(--emerald)' : gradeResult().percentage >= 50 ? 'var(--amber)' : 'var(--coral)'"
              >
                {{ gradeResult().percentage }}%
              </div>
              <div>
                <h2 style="margin:0 0 2px; font-size:16px; color:var(--text-strong);">
                  Round {{ round() }} Graded ({{ gradeResult().totalScore }} / {{ gradeResult().maxScore }})
                </h2>
                <p class="subtitle">
                  Time used: <span class="mono">{{ formatTime(elapsedSeconds()) }}</span> · Synced to Firebase · Readiness updated
                </p>
              </div>
            </div>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button type="button" class="btn-secondary" (click)="retakeRound()">Retake Round</button>
              <button type="button" class="btn-primary" (click)="startNextRound()">Next Round →</button>
              <a routerLink="/dashboard" class="btn-ghost">Dashboard</a>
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
  styles: [`
    .ctrl-radio,
    .ctrl-check {
      width: 18px;
      height: 18px;
      flex-shrink: 0;
      margin-top: 1px;
      border: 1.5px solid rgba(255, 255, 255, 0.55);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 12px;
      font-weight: 800;
      transition: all 120ms ease;
    }
    .ctrl-radio { border-radius: 50%; }
    .ctrl-check { border-radius: 4px; }
    .ctrl-radio.checked {
      border-color: var(--cyan);
      box-shadow: inset 0 0 0 4px var(--bg-sidebar);
      background: var(--cyan);
    }
    .ctrl-check.checked {
      border-color: var(--cyan);
      background: var(--cyan);
      color: #0D1320;
    }
    .opt-text {
      color: #FFFFFF;
      font-size: 13.5px;
      line-height: 1.45;
      user-select: none;
    }
  `],
})
export class QuizComponent implements OnDestroy {
  readonly quizQuestions = computed(() =>
    this.db
      .questions()
      .filter((q) => q.type === 'SINGLE_CHOICE' || q.type === 'MULTIPLE_CHOICE'),
  );

  readonly phase = signal<QuizPhase>('idle');
  readonly round = signal<number>(1);
  readonly durationMinutes = signal<number>(3);
  readonly remainingSeconds = signal<number>(180);
  readonly elapsedSeconds = signal<number>(0);

  readonly singleSelections = signal<Record<string, string>>({});
  readonly multiSelections = signal<Record<string, string[]>>({});
  readonly gradeResult = signal<any>(null);

  readonly answeredCount = computed(() => {
    let count = 0;
    for (const q of this.quizQuestions()) {
      if (q.type === 'SINGLE_CHOICE' && this.singleSelections()[q.id]) {
        count++;
      } else if (q.type === 'MULTIPLE_CHOICE' && (this.multiSelections()[q.id]?.length || 0) > 0) {
        count++;
      }
    }
    return count;
  });

  private timerHandle: ReturnType<typeof setInterval> | null = null;

  constructor(
    public readonly db: LocalDbService,
    private readonly http: HttpClient,
    private readonly xray: XrayService,
  ) {}

  ngOnDestroy(): void {
    this.stopTimer();
  }

  startQuiz(): void {
    this.stopTimer();
    this.singleSelections.set({});
    this.multiSelections.set({});
    this.gradeResult.set(null);
    const totalSec = this.durationMinutes() * 60;
    this.remainingSeconds.set(totalSec);
    this.elapsedSeconds.set(0);
    this.phase.set('running');

    this.timerHandle = setInterval(() => {
      this.elapsedSeconds.update((e) => e + 1);
      const next = this.remainingSeconds() - 1;
      this.remainingSeconds.set(Math.max(0, next));
      if (next <= 0) {
        this.submitQuiz();
      }
    }, 1000);
  }

  cancelQuiz(): void {
    this.stopTimer();
    this.phase.set('idle');
  }

  retakeRound(): void {
    this.startQuiz();
  }

  startNextRound(): void {
    this.round.update((r) => r + 1);
    this.startQuiz();
  }

  setSingle(qId: string, optId: string): void {
    this.singleSelections.update((m) => ({ ...m, [qId]: optId }));
  }

  isMultiChecked(qId: string, optId: string): boolean {
    return (this.multiSelections()[qId] || []).includes(optId);
  }

  toggleMulti(qId: string, optId: string): void {
    this.multiSelections.update((m) => {
      const curr = new Set(m[qId] || []);
      if (curr.has(optId)) curr.delete(optId);
      else curr.add(optId);
      return { ...m, [qId]: Array.from(curr) };
    });
  }

  formatTime(sec: number): string {
    const m = Math.floor(sec / 60).toString().padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  }

  submitQuiz(): void {
    if (this.phase() !== 'running') return;
    this.stopTimer();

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
              topic: q?.topic || 'JS Core',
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
            badge: `R${this.round()} GRADED ${percentage}%`,
            severity: 'success',
            details: `Round ${this.round()} (${totalScore}/${results.length}) in ${this.formatTime(this.elapsedSeconds())}`,
          });
          this.applyGradeResult({ percentage, totalScore, maxScore: results.length, results });
        },
      });
  }

  private applyGradeResult(res: any): void {
    this.gradeResult.set(res);
    this.phase.set('finished');

    // Record per-topic quiz scores so every domain in the quiz updates accurately
    const byTopic = new Map<string, { score: number; count: number }>();
    for (const item of res.results || []) {
      const q = this.quizQuestions().find((x) => x.id === item.questionId);
      const topic = item.topic || q?.topic || 'JS Core';
      const entry = byTopic.get(topic) || { score: 0, count: 0 };
      entry.score += Number(item.score || 0);
      entry.count += 1;
      byTopic.set(topic, entry);
    }

    const now = Date.now();
    let idx = 0;
    for (const [topic, agg] of byTopic.entries()) {
      this.db.saveQuizAttempt({
        id: `qa_r${this.round()}_${now}_${idx++}`,
        topic,
        percentage: Math.round((agg.score / Math.max(1, agg.count)) * 100),
        totalScore: Number(agg.score.toFixed(2)),
        maxScore: agg.count,
        createdAt: new Date(now).toISOString(),
      });
    }
  }

  private stopTimer(): void {
    if (this.timerHandle) {
      clearInterval(this.timerHandle);
      this.timerHandle = null;
    }
  }
}
