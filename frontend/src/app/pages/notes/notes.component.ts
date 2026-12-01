import { Component, computed, effect, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { FirebaseService } from '../../services/firebase.service';

interface StudyNote {
  id: number;
  tag: string;
  style: 'paper' | 'sticky';
  title: string;
  date: string;
  body: string;
  code?: string;
}

const STORAGE_KEY = 'aurora_study_notes_v1';

const DEFAULT_NOTES: StudyNote[] = [
  {
    id: 1,
    tag: 'angular',
    style: 'paper',
    title: 'OnPush + Signals Rule of Thumb',
    date: 'Nov 29',
    body: 'With ChangeDetectionStrategy.OnPush, Angular only re-checks a view on @Input ref change, template event, async pipe emission, or Signal read update. Never mutate nested objects in place.',
    code: 'readonly filtered = computed(() => this.items().filter(i => i.active));',
  },
  {
    id: 2,
    tag: 'rxjs',
    style: 'sticky',
    title: 'Mapping Operators Cheat Sheet',
    date: 'Nov 28',
    body: 'switchMap = cancel previous (search inputs). exhaustMap = ignore new until current completes (login/submit). concatMap = queue in order. mergeMap = run in parallel.',
  },
  {
    id: 3,
    tag: 'architecture',
    style: 'paper',
    title: 'JWT Storage Security Pattern',
    date: 'Nov 26',
    body: 'Keep short-lived Access Token (15m) strictly in memory. Store rotating Refresh Token in HttpOnly + Secure + SameSite=Strict cookie + Double-Submit CSRF header.',
  },
  {
    id: 4,
    tag: 'interview-tips',
    style: 'sticky',
    title: 'Whiteboard Pacing Reminder',
    date: 'Nov 25',
    body: 'Always clarify constraints first (scale, latency, consistency) before drawing boxes. State trade-offs out loud!',
  },
];

@Component({
  selector: 'app-notes',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <div class="font-hand" style="font-size:18px; color:var(--brown);">Digital Notebook &amp; Sticky Notes · Saved in localStorage</div>
          <h1>Personal Notes</h1>
        </div>
        <button class="btn-ink" (click)="showComposer.set(!showComposer())">
          {{ showComposer() ? 'Close Composer' : '+ New Note' }}
        </button>
      </div>

      @if (showComposer()) {
        <div class="paper-card" style="padding:20px; margin-bottom:20px;">
          <div class="font-hand" style="font-size:18px; font-weight:700; margin-bottom:10px;">✎ Write a New Study Note</div>
          <div style="display:grid; grid-template-columns:1fr 160px 140px; gap:10px; margin-bottom:10px;">
            <input [(ngModel)]="draftTitle" placeholder="Note title..." class="note-input" />
            <select [(ngModel)]="draftTag" class="note-input">
              <option value="angular">#angular</option>
              <option value="rxjs">#rxjs</option>
              <option value="architecture">#architecture</option>
              <option value="interview-tips">#interview-tips</option>
            </select>
            <select [(ngModel)]="draftStyle" class="note-input">
              <option value="paper">Notebook Page</option>
              <option value="sticky">Sticky Note</option>
            </select>
          </div>
          <textarea [(ngModel)]="draftBody" rows="3" placeholder="Key takeaway or interview tip..." class="note-input" style="width:100%; box-sizing:border-box; margin-bottom:10px;"></textarea>
          <div style="display:flex; justify-content:flex-end;">
            <button class="btn-ink" (click)="saveNote()">Save to Notebook</button>
          </div>
        </div>
      }

      <div style="display:flex; flex-wrap:wrap; gap:8px; margin-bottom:20px;">
        @for (tag of tags; track tag) {
          <button
            (click)="selectedTag.set(tag)"
            class="tag-btn"
            [class.active]="selectedTag() === tag"
          >
            #{{ tag }}
          </button>
        }
      </div>

      <div class="notes-grid">
        @for (n of filteredNotes(); track n.id) {
          <article [class]="n.style === 'sticky' ? 'sticky-note note-card tilted' : 'paper-card bg-ruled-paper note-card'">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
              <span class="mono" style="font-size:11.5px; padding:2px 8px; border-radius:5px; background:rgba(255,253,247,0.85); border:1px solid var(--border);">#{{ n.tag }}</span>
              <span class="font-hand" style="font-size:15px; color:var(--brown);">{{ n.date }}</span>
            </div>
            <h3 style="margin:0 0 8px; font-size:16px; font-weight:700;">{{ n.title }}</h3>
            <p style="margin:0; font-size:13px; line-height:1.6;">{{ n.body }}</p>
            @if (n.code) {
              <pre class="chalk-code" style="margin:12px 0 0;">{{ n.code }}</pre>
            }
          </article>
        }
      </div>
    </div>
  `,
  styles: [`
    .notes-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
      gap: 20px;
    }
    .note-card {
      padding: 22px;
    }
    .tilted {
      transform: rotate(-0.8deg);
    }
    .tag-btn {
      padding: 6px 14px;
      border-radius: 999px;
      border: 1.5px solid rgba(128, 107, 88, 0.4);
      background: var(--paper);
      color: var(--charcoal);
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .tag-btn.active {
      background: var(--charcoal);
      color: var(--paper);
      border-color: var(--charcoal);
    }
    .note-input {
      padding: 9px 12px;
      border-radius: 8px;
      border: 1.5px solid rgba(128, 107, 88, 0.45);
      background: var(--cream);
      color: var(--charcoal);
      font-family: inherit;
      font-size: 13px;
    }
  `],
})
export class NotesComponent {
  readonly tags = ['all', 'angular', 'rxjs', 'architecture', 'interview-tips'];
  readonly selectedTag = signal('all');
  readonly showComposer = signal(false);

  draftTitle = '';
  draftTag = 'angular';
  draftStyle: 'paper' | 'sticky' = 'sticky';
  draftBody = '';

  readonly notes = signal<StudyNote[]>(this.loadNotes());

  readonly filteredNotes = computed(() => {
    const t = this.selectedTag();
    return t === 'all' ? this.notes() : this.notes().filter((n) => n.tag === t);
  });

  constructor(private readonly fb: FirebaseService) {
    effect(() => {
      if (this.fb.firebaseUser()) {
        void this.fb.loadNotes().then((remote) => {
          if (remote && remote.length > 0) {
            this.notes.set(remote);
          }
        });
      }
    });
  }

  saveNote(): void {
    if (!this.draftTitle.trim() || !this.draftBody.trim()) return;
    const next: StudyNote = {
      id: Date.now(),
      tag: this.draftTag,
      style: this.draftStyle,
      title: this.draftTitle.trim(),
      date: 'Just now',
      body: this.draftBody.trim(),
    };
    const updated = [next, ...this.notes()];
    this.notes.set(updated);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch {}
    void this.fb.saveNote(next);
    this.draftTitle = '';
    this.draftBody = '';
    this.showComposer.set(false);
  }

  private loadNotes(): StudyNote[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}
    return DEFAULT_NOTES;
  }
}
