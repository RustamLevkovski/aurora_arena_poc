import { Component, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { LocalDbService } from '../../services/local-db.service';

@Component({
  selector: 'app-questions',
  standalone: true,
  imports: [CommonModule, FormsModule, MatSnackBarModule],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1>Question Bank &amp; Flashcards</h1>
          <p class="subtitle">Plain short-answer recall questions and test items across 5 domains</p>
        </div>
        <span class="m3-pill m3-pill-neutral">{{ filtered().length }} questions</span>
      </div>

      <!-- Inline Filter Toolbar (no redundant card wrapper) -->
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
                <span class="m3-pill m3-pill-neutral">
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
    .q-row:last-child {
      border-bottom: none;
    }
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
  `],
})
export class QuestionsComponent {
  readonly search = signal<string>('');
  readonly typeFilter = signal<string>('ALL');
  readonly revealed = signal<Record<string, boolean>>({});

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
}
