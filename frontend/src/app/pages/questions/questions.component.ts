import { Component, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { LocalDbService } from '../../services/local-db.service';
import { Question } from '../../models/aurora.models';

@Component({
  selector: 'app-questions',
  standalone: true,
  imports: [CommonModule, FormsModule, MatSnackBarModule],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1>Question Bank &amp; Flashcards</h1>
          <p class="subtitle">Plain short-answer recall questions and interactive single/multiple choice practice</p>
        </div>
        <span class="m3-pill m3-pill-neutral">{{ filtered().length }} questions</span>
      </div>

      <!-- Inline Filter Toolbar -->
      <div class="filter-bar">
        <input
          type="search"
          class="saas-input"
          style="flex:1; min-width:220px;"
          placeholder="Filter by question or topic..."
          [ngModel]="search()"
          (ngModelChange)="search.set($event)"
        />
        <select
          class="saas-input"
          style="width:190px;"
          [ngModel]="typeFilter()"
          (ngModelChange)="typeFilter.set($event)"
        >
          <option value="ALL">All Formats</option>
          <option value="OPEN_ENDED">Open-Ended</option>
          <option value="SINGLE_CHOICE">Single Choice</option>
          <option value="MULTIPLE_CHOICE">Multiple Choice</option>
        </select>
      </div>

      <!-- Structured Bordered List -->
      <div class="saas-panel" style="overflow:hidden;">
        @for (q of filtered(); track q.id) {
          <div class="q-row">
            <div class="q-meta">
              <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">
                <span class="m3-pill m3-pill-primary">{{ q.topic }}</span>
                <span class="m3-pill" [class]="q.type === 'MULTIPLE_CHOICE' ? 'm3-pill-warning' : 'm3-pill-neutral'">
                  {{ q.type === 'OPEN_ENDED' ? 'Open-Ended' : q.type === 'SINGLE_CHOICE' ? 'Single Choice' : 'Multiple Choice' }}
                </span>
                <span class="m3-pill m3-pill-neutral">{{ q.difficulty }}</span>
              </div>
              <span
                class="m3-pill"
                [class]="mastery(q.id) === 'Mastered' ? 'm3-pill-success' : mastery(q.id) === 'Studying' ? 'm3-pill-warning' : 'm3-pill-neutral'"
              >
                {{ mastery(q.id) }}
              </span>
            </div>

            <div class="q-title">{{ q.title }}</div>

            @if (q.type === 'OPEN_ENDED') {
              @if (revealed()[q.id]) {
                <div class="saas-inset" style="padding:12px 14px; font-size:13px; line-height:1.55; margin-bottom:10px;">
                  <span class="section-label" style="display:block; margin-bottom:4px;">Reference Answer</span>
                  {{ q.referenceAnswer }}
                </div>
                <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
                  <span style="font-size:12px; color:var(--muted); margin-right:4px;">Rate recall:</span>
                  <button type="button" class="btn-danger" style="height:30px; font-size:12px;" (click)="rate(q.id, 'Hard')">Hard (1d)</button>
                  <button type="button" class="btn-secondary" style="height:30px; font-size:12px;" (click)="rate(q.id, 'Medium')">Medium (3d)</button>
                  <button type="button" class="btn-primary" style="height:30px; font-size:12px;" (click)="rate(q.id, 'Easy')">Easy (7d)</button>
                </div>
              } @else {
                <button type="button" class="btn-secondary" style="height:32px; font-size:12.5px;" (click)="reveal(q.id)">
                  Reveal Reference Answer
                </button>
              }
            } @else {
              <!-- Interactive Single & Multiple Choice Options -->
              <div style="display:flex; flex-direction:column; gap:7px; margin-bottom:12px;">
                @for (opt of q.options || []; track opt.id) {
                  <div
                    class="option-card"
                    tabindex="0"
                    [class.selected]="isOptionSelected(q.id, opt.id)"
                    (click)="toggleOption(q, opt.id)"
                    (keydown.enter)="toggleOption(q, opt.id)"
                    (keydown.space)="$event.preventDefault(); toggleOption(q, opt.id)"
                  >
                    <span
                      [class]="q.type === 'SINGLE_CHOICE' ? 'ctrl-radio' : 'ctrl-check'"
                      [class.checked]="isOptionSelected(q.id, opt.id)"
                    >
                      @if (q.type === 'MULTIPLE_CHOICE' && isOptionSelected(q.id, opt.id)) { ✓ }
                    </span>
                    <span class="opt-text"><strong>{{ opt.id }}.</strong> {{ opt.text }}</span>
                  </div>
                }
              </div>

              <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
                <button
                  type="button"
                  class="btn-primary"
                  style="height:32px; font-size:12.5px;"
                  [disabled]="(selectedMap()[q.id]?.length || 0) === 0"
                  (click)="checkChoice(q)"
                >
                  Check Answer
                </button>
                @if (checkedResult()[q.id]; as res) {
                  <span [class]="res.correct ? 'kw-hit' : 'kw-miss'">
                    {{ res.correct ? '✓ Correct' : '✗ Correct: ' + (q.correctOptionIds || []).join(', ') }}
                  </span>
                }
              </div>

              @if (checkedResult()[q.id] && q.explanation) {
                <div class="saas-inset" style="margin-top:10px; padding:10px 12px; font-size:12.5px; line-height:1.5;">
                  <strong>Explanation:</strong> {{ q.explanation }}
                </div>
              }
            }
          </div>
        } @empty {
          <div style="padding:28px; text-align:center; color:var(--muted); font-size:13px;">
            No questions match your filter.
          </div>
        }
      </div>
    </div>
  `,
  styles: [`
    .filter-bar {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      margin-bottom: 16px;
    }
    .q-row {
      padding: 18px 20px;
      border-bottom: 1px solid var(--border);
    }
    .q-row:last-child { border-bottom: none; }
    .q-meta {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      margin-bottom: 8px;
    }
    .q-title {
      font-size: 14.5px;
      font-weight: 600;
      color: var(--text-strong);
      margin-bottom: 12px;
      line-height: 1.45;
    }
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
export class QuestionsComponent {
  readonly search = signal<string>('');
  readonly typeFilter = signal<string>('ALL');
  readonly revealed = signal<Record<string, boolean>>({});
  readonly selectedMap = signal<Record<string, string[]>>({});
  readonly checkedResult = signal<Record<string, { correct: boolean }>>({});

  readonly filtered = computed(() => {
    const s = this.search().toLowerCase();
    const t = this.typeFilter();
    return this.db.questions().filter(
      (q) =>
        (q.title.toLowerCase().includes(s) || q.topic.toLowerCase().includes(s)) &&
        (t === 'ALL' || q.type === t),
    );
  });

  constructor(
    public readonly db: LocalDbService,
    private readonly snack: MatSnackBar,
  ) {}

  mastery(id: string): string {
    return this.db.flashcardProgress()[id]?.status || 'New';
  }

  reveal(id: string): void {
    this.revealed.update((r) => ({ ...r, [id]: true }));
  }

  rate(id: string, rating: 'Hard' | 'Medium' | 'Easy'): void {
    this.db.rateFlashcard(id, rating);
    this.snack.open(`Saved "${rating}" rating to Firebase`, 'OK', { duration: 2000 });
  }

  isOptionSelected(qId: string, optId: string): boolean {
    return (this.selectedMap()[qId] || []).includes(optId);
  }

  toggleOption(q: Question, optId: string): void {
    this.selectedMap.update((m) => {
      if (q.type === 'SINGLE_CHOICE') {
        return { ...m, [q.id]: [optId] };
      }
      const next = new Set(m[q.id] || []);
      if (next.has(optId)) next.delete(optId);
      else next.add(optId);
      return { ...m, [q.id]: Array.from(next) };
    });
  }

  checkChoice(q: Question): void {
    const selected = [...(this.selectedMap()[q.id] || [])].sort();
    const expected = [...(q.correctOptionIds || [])].sort();
    const correct =
      selected.length === expected.length &&
      selected.every((val, i) => val === expected[i]);

    this.checkedResult.update((r) => ({ ...r, [q.id]: { correct } }));
    this.db.rateFlashcard(q.id, correct ? 'Easy' : 'Hard');
  }
}
