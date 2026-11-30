import { Component, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { LocalDbService } from '../../services/local-db.service';

@Component({
  selector: 'app-questions',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatCardModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatSnackBarModule,
  ],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1>Curated Question Bank &amp; Flashcards</h1>
          <p class="subtitle">Supports Open-Ended (Flashcards / Pressure Room) and Single/Multiple Choice (Timed Quiz)</p>
        </div>
      </div>

      <mat-card class="m3-card" style="padding:16px 20px; margin-bottom:18px;">
        <div style="display:flex; flex-wrap:wrap; gap:12px;">
          <mat-form-field appearance="outline" style="flex:1; min-width:220px; margin-bottom:-18px;">
            <mat-label>Search questions...</mat-label>
            <input matInput [ngModel]="search()" (ngModelChange)="search.set($event)" />
          </mat-form-field>
          <mat-form-field appearance="outline" style="width:200px; margin-bottom:-18px;">
            <mat-label>Format</mat-label>
            <mat-select [value]="typeFilter()" (selectionChange)="typeFilter.set($event.value)">
              <mat-option value="ALL">All Formats</mat-option>
              <mat-option value="OPEN_ENDED">Open-Ended</mat-option>
              <mat-option value="SINGLE_CHOICE">Single Choice</mat-option>
              <mat-option value="MULTIPLE_CHOICE">Multiple Choice</mat-option>
            </mat-select>
          </mat-form-field>
        </div>
      </mat-card>

      <div style="display:flex; flex-direction:column; gap:12px;">
        @for (q of filtered(); track q.id) {
          <mat-card class="m3-card" style="padding:20px;">
            <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:8px; margin-bottom:10px;">
              <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
                <span class="m3-pill m3-pill-primary">{{ q.topic }}</span>
                <span class="m3-pill m3-pill-neutral">
                  {{ q.type === 'OPEN_ENDED' ? 'Open-Ended' : q.type === 'SINGLE_CHOICE' ? 'Single Choice' : 'Multiple Choice' }}
                </span>
                <span class="m3-pill m3-pill-neutral">{{ q.difficulty }}</span>
              </div>
              <span
                class="m3-pill"
                [class]="mastery(q.id) === 'Mastered' ? 'm3-pill m3-pill-success' : mastery(q.id) === 'Studying' ? 'm3-pill m3-pill-warning' : 'm3-pill m3-pill-neutral'"
              >
                {{ mastery(q.id) === 'Mastered' ? '● Mastered' : mastery(q.id) === 'Studying' ? '◎ Studying' : '○ New' }}
              </span>
            </div>

            <div style="font-size:15px; font-weight:600; margin-bottom:12px; line-height:1.4;">{{ q.title }}</div>

            @if (q.type === 'OPEN_ENDED') {
              @if (revealed()[q.id]) {
                <div style="background:var(--surface-subtle); border:1px solid var(--border); border-radius:12px; padding:14px; font-size:13px; line-height:1.5; margin-bottom:12px;">
                  <strong>Reference Answer:</strong> {{ q.referenceAnswer }}
                </div>
                <div style="display:flex; gap:8px; flex-wrap:wrap;">
                  <button mat-stroked-button color="warn" (click)="rate(q.id, 'Hard')">● Hard (1d)</button>
                  <button mat-stroked-button (click)="rate(q.id, 'Medium')">◎ Medium (3d)</button>
                  <button mat-flat-button color="primary" (click)="rate(q.id, 'Easy')">○ Easy (7d)</button>
                </div>
              } @else {
                <button mat-stroked-button color="primary" (click)="reveal(q.id)">Reveal Reference Answer</button>
              }
            }
          </mat-card>
        }
      </div>
    </div>
  `,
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
    this.snack.open(`Saved "${rating}" rating to localStorage`, 'OK', { duration: 2000 });
  }
}
