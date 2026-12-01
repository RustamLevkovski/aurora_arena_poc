import { Component, HostListener, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { LocalDbService } from '../../services/local-db.service';
import { Question } from '../../models/aurora.models';

@Component({
  selector: 'app-flashcards',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, MatSnackBarModule],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1>Flashcards (Leitner Deck)</h1>
          <p class="subtitle">Active recall flip cards · Space to flip, 1/2/3 to rate Hard, Medium, or Easy</p>
        </div>
        <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
          <span class="m3-pill m3-pill-success">Mastered: {{ masteredCount() }}</span>
          <span class="m3-pill m3-pill-warning">Studying: {{ studyingCount() }}</span>
          <span class="m3-pill m3-pill-neutral">New: {{ newCount() }}</span>
        </div>
      </div>

      <!-- Deck Filter Toolbar -->
      <div class="deck-toolbar">
        <select class="saas-input" style="width:170px;" [ngModel]="topicFilter()" (ngModelChange)="onFilterChange('topic', $event)">
          <option value="ALL">All Topics</option>
          <option value="JS Core">JS Core</option>
          <option value="Frontend">Frontend</option>
          <option value="Backend">Backend</option>
          <option value="Databases">Databases</option>
          <option value="Security">Security</option>
        </select>

        <select class="saas-input" style="width:180px;" [ngModel]="statusFilter()" (ngModelChange)="onFilterChange('status', $event)">
          <option value="ALL">All Statuses</option>
          <option value="DUE">Due (New &amp; Studying)</option>
          <option value="MASTERED">Mastered Only</option>
        </select>

        <button type="button" class="btn-secondary" (click)="shuffleDeck()">Shuffle Deck</button>
        <button type="button" class="btn-secondary" (click)="restartSession()">Restart</button>
      </div>

      @if (sessionDone()) {
        <section class="saas-panel" style="max-width:680px; padding:28px; text-align:center;">
          <div class="section-label" style="margin-bottom:6px;">Session Complete</div>
          <h2 style="margin:0 0 8px; font-size:20px; font-weight:700; color:var(--text-strong);">
            Reviewed {{ reviewedInSession() }} flashcard(s)
          </h2>
          <p class="subtitle" style="margin-bottom:20px;">
            Your Leitner intervals and Readiness Score have been synced to Cloud Firestore.
          </p>
          <div style="display:flex; justify-content:center; gap:10px; flex-wrap:wrap;">
            <button type="button" class="btn-primary" (click)="restartSession()">Study Deck Again</button>
            <a routerLink="/quiz" class="btn-secondary">Take Timed Quiz</a>
            <a routerLink="/dashboard" class="btn-ghost">Back to Dashboard</a>
          </div>
        </section>
      } @else {
        @if (activeCard(); as card) {
        <div style="max-width:740px;">
          <!-- Deck Progress Bar -->
          <div style="display:flex; justify-content:space-between; align-items:center; font-size:12.5px; color:var(--muted); margin-bottom:6px;">
            <span>Card <strong style="color:var(--text-strong);">{{ currentIndex() + 1 }}</strong> of {{ deck().length }}</span>
            <span class="mono">{{ Math.round(((currentIndex() + 1) / deck().length) * 100) }}%</span>
          </div>
          <div class="sketch-track" style="margin-bottom:18px;">
            <div [style.width.%]="((currentIndex() + 1) / deck().length) * 100" style="background:var(--cyan);"></div>
          </div>

          <!-- Flip Card Container -->
          <div class="flashcard saas-panel" [class.is-flipped]="flipped()" (click)="toggleFlip()">
            <div class="fc-head">
              <div style="display:flex; gap:6px; align-items:center;">
                <span class="m3-pill m3-pill-primary">{{ card.topic }}</span>
                <span class="m3-pill m3-pill-neutral">{{ card.difficulty }}</span>
                <span
                  class="m3-pill"
                  [class]="cardStatus(card.id) === 'Mastered' ? 'm3-pill-success' : cardStatus(card.id) === 'Studying' ? 'm3-pill-warning' : 'm3-pill-neutral'"
                >
                  {{ cardStatus(card.id) }}
                </span>
              </div>
              <span class="mono" style="font-size:11px; color:var(--muted);">
                {{ flipped() ? 'ANSWER · Click to flip back' : 'QUESTION · Click or press Space' }}
              </span>
            </div>

            <div class="fc-body">
              @if (!flipped()) {
                <div class="fc-question">{{ card.title }}</div>
                <p style="font-size:12.5px; color:var(--muted); margin:16px 0 0;">
                  Say your answer out loud first, then flip the card to check against the reference answer.
                </p>
              } @else {
                <div class="section-label" style="color:var(--cyan) !important; margin-bottom:8px;">Reference Answer</div>
                <div class="fc-answer">
                  {{ card.referenceAnswer || card.explanation }}
                </div>
                @if (card.rubricKeywords?.length) {
                  <div style="margin-top:16px; display:flex; flex-wrap:wrap; gap:6px;">
                    @for (kw of card.rubricKeywords; track kw) {
                      <span class="kw-hit">{{ kw }}</span>
                    }
                  </div>
                }
              }
            </div>
          </div>

          <!-- Action Controls -->
          <div class="fc-controls">
            <div style="display:flex; gap:8px;">
              <button type="button" class="btn-secondary" [disabled]="currentIndex() === 0" (click)="prevCard()">← Prev</button>
              <button type="button" class="btn-secondary" (click)="toggleFlip()">
                {{ flipped() ? 'Show Question' : 'Flip Card (Space)' }}
              </button>
              <button type="button" class="btn-secondary" [disabled]="currentIndex() >= deck().length - 1" (click)="nextCard()">Skip →</button>
            </div>

            @if (flipped()) {
              <div style="display:flex; gap:8px; flex-wrap:wrap;">
                <button type="button" class="btn-danger" (click)="rateCurrent('Hard')">1 · Hard (1d)</button>
                <button type="button" class="btn-secondary" (click)="rateCurrent('Medium')">2 · Medium (3d)</button>
                <button type="button" class="btn-primary" (click)="rateCurrent('Easy')">3 · Easy (7d)</button>
              </div>
            }
          </div>
        </div>
        } @else {
        <div class="saas-inset" style="max-width:680px; padding:28px; text-align:center; color:var(--muted); font-size:13.5px;">
          No flashcards match your current filter. Try switching to <strong style="color:var(--text);">All Topics</strong> or <strong style="color:var(--text);">All Statuses</strong>.
        </div>
        }
      }
    </div>
  `,
  styles: [`
    .deck-toolbar {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      margin-bottom: 20px;
    }
    .flashcard {
      padding: 24px;
      min-height: 270px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      cursor: pointer;
      transition: border-color 140ms ease;
    }
    .flashcard:hover {
      border-color: rgba(44, 211, 225, 0.4) !important;
    }
    .flashcard.is-flipped {
      border-left: 3px solid var(--cyan) !important;
    }
    .fc-head {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      padding-bottom: 14px;
      border-bottom: 1px solid var(--border);
    }
    .fc-body {
      flex: 1;
      display: flex;
      flex-direction: column;
      justify-content: center;
      padding: 22px 0;
    }
    .fc-question {
      font-size: 20px;
      font-weight: 700;
      color: var(--text-strong);
      line-height: 1.4;
    }
    .fc-answer {
      font-size: 15px;
      color: var(--text-strong);
      line-height: 1.6;
    }
    .fc-controls {
      margin-top: 16px;
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
    }
  `],
})
export class FlashcardsComponent {
  readonly Math = Math;
  readonly topicFilter = signal<string>('ALL');
  readonly statusFilter = signal<string>('ALL');
  readonly shuffleSeed = signal<number>(0);
  readonly currentIndex = signal<number>(0);
  readonly flipped = signal<boolean>(false);
  readonly sessionDone = signal<boolean>(false);
  readonly reviewedInSession = signal<number>(0);

  readonly allOpenCards = computed(() =>
    this.db.questions().filter((q) => q.type === 'OPEN_ENDED'),
  );

  readonly masteredCount = computed(
    () => this.allOpenCards().filter((q) => this.cardStatus(q.id) === 'Mastered').length,
  );
  readonly studyingCount = computed(
    () => this.allOpenCards().filter((q) => this.cardStatus(q.id) === 'Studying').length,
  );
  readonly newCount = computed(
    () => this.allOpenCards().filter((q) => this.cardStatus(q.id) === 'New').length,
  );

  readonly deck = computed<Question[]>(() => {
    const topic = this.topicFilter();
    const status = this.statusFilter();
    const seed = this.shuffleSeed();

    const filtered = this.allOpenCards().filter((q) => {
      if (topic !== 'ALL' && q.topic !== topic) return false;
      const st = this.cardStatus(q.id);
      if (status === 'DUE' && st === 'Mastered') return false;
      if (status === 'MASTERED' && st !== 'Mastered') return false;
      return true;
    });

    if (seed === 0) return filtered;
    const copy = [...filtered];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = (seed * (i + 7)) % (i + 1);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  });

  readonly activeCard = computed<Question | null>(() => {
    const list = this.deck();
    if (!list.length) return null;
    const idx = Math.min(this.currentIndex(), list.length - 1);
    return list[idx] || null;
  });

  constructor(
    public readonly db: LocalDbService,
    private readonly snack: MatSnackBar,
  ) {}

  @HostListener('window:keydown', ['$event'])
  onKeyDown(ev: KeyboardEvent): void {
    const tag = (ev.target as HTMLElement)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (this.sessionDone() || !this.activeCard()) return;

    if (ev.code === 'Space') {
      ev.preventDefault();
      this.toggleFlip();
    } else if (this.flipped() && ev.key === '1') {
      this.rateCurrent('Hard');
    } else if (this.flipped() && ev.key === '2') {
      this.rateCurrent('Medium');
    } else if (this.flipped() && ev.key === '3') {
      this.rateCurrent('Easy');
    }
  }

  cardStatus(id: string): 'New' | 'Studying' | 'Mastered' {
    return this.db.flashcardProgress()[id]?.status || 'New';
  }

  onFilterChange(kind: 'topic' | 'status', value: string): void {
    if (kind === 'topic') this.topicFilter.set(value);
    else this.statusFilter.set(value);
    this.currentIndex.set(0);
    this.flipped.set(false);
    this.sessionDone.set(false);
  }

  toggleFlip(): void {
    this.flipped.update((f) => !f);
  }

  prevCard(): void {
    if (this.currentIndex() > 0) {
      this.currentIndex.update((i) => i - 1);
      this.flipped.set(false);
    }
  }

  nextCard(): void {
    if (this.currentIndex() < this.deck().length - 1) {
      this.currentIndex.update((i) => i + 1);
      this.flipped.set(false);
    }
  }

  rateCurrent(rating: 'Hard' | 'Medium' | 'Easy'): void {
    const card = this.activeCard();
    if (!card) return;
    this.db.rateFlashcard(card.id, rating);
    this.reviewedInSession.update((n) => n + 1);
    this.snack.open(`Rated "${rating}" · Synced to Firebase`, 'OK', { duration: 1800 });

    if (this.currentIndex() < this.deck().length - 1) {
      this.currentIndex.update((i) => i + 1);
      this.flipped.set(false);
    } else {
      this.sessionDone.set(true);
      this.flipped.set(false);
    }
  }

  shuffleDeck(): void {
    this.shuffleSeed.set(Math.floor(Math.random() * 1000) + 1);
    this.currentIndex.set(0);
    this.flipped.set(false);
    this.sessionDone.set(false);
  }

  restartSession(): void {
    this.currentIndex.set(0);
    this.flipped.set(false);
    this.sessionDone.set(false);
    this.reviewedInSession.set(0);
  }
}
