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

const STORAGE_PREFIX = 'aurora_study_notes_v2_';

@Component({
  selector: 'app-notes',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1>Personal Notes</h1>
          <p class="subtitle">Private study notes synced per user in Cloud Firestore</p>
        </div>
        <button type="button" class="btn-primary" (click)="showComposer.set(!showComposer())">
          {{ showComposer() ? 'Close Composer' : '+ New Note' }}
        </button>
      </div>

      @if (showComposer()) {
        <section class="saas-panel" style="padding:18px 20px; margin-bottom:20px;">
          <div style="font-size:14px; font-weight:600; color:var(--text-strong); margin-bottom:12px;">New Study Note</div>
          <div style="display:grid; grid-template-columns:1fr 160px; gap:10px; margin-bottom:10px;">
            <input [(ngModel)]="draftTitle" placeholder="Note title..." class="saas-input" />
            <select [(ngModel)]="draftTag" class="saas-input">
              <option value="angular">#angular</option>
              <option value="rxjs">#rxjs</option>
              <option value="architecture">#architecture</option>
              <option value="interview-tips">#interview-tips</option>
            </select>
          </div>
          <textarea [(ngModel)]="draftBody" rows="3" placeholder="Key takeaway or interview tip..." class="saas-input" style="margin-bottom:10px;"></textarea>
          <div style="display:flex; justify-content:flex-end; gap:8px;">
            <button type="button" class="btn-secondary" (click)="showComposer.set(false)">Cancel</button>
            <button type="button" class="btn-primary" (click)="saveNote()">Save Note</button>
          </div>
        </section>
      }

      <div style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:16px;">
        @for (tag of tags; track tag) {
          <button
            type="button"
            (click)="selectedTag.set(tag)"
            class="tag-tab"
            [class.active]="selectedTag() === tag"
          >
            #{{ tag }}
          </button>
        }
      </div>

      <div class="notes-grid">
        @for (n of filteredNotes(); track n.id) {
          <article class="saas-panel" style="padding:18px 20px;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
              <span class="m3-pill m3-pill-primary mono">#{{ n.tag }}</span>
              <div style="display:flex; align-items:center; gap:8px;">
                <span style="font-size:12px; color:var(--muted);">{{ n.date }}</span>
                <button
                  type="button"
                  (click)="deleteNote(n.id)"
                  style="background:none; border:none; color:var(--coral); font-size:11.5px; font-weight:600; cursor:pointer; padding:2px 4px;"
                >
                  Delete
                </button>
              </div>
            </div>
            <h3 style="margin:0 0 6px; font-size:15px; font-weight:600; color:var(--text-strong);">{{ n.title }}</h3>
            <p style="margin:0; font-size:13px; color:var(--text); line-height:1.55;">{{ n.body }}</p>
            @if (n.code) {
              <pre class="chalk-code" style="margin:12px 0 0;">{{ n.code }}</pre>
            }
          </article>
        } @empty {
          <div class="saas-inset" style="grid-column:1 / -1; padding:28px; text-align:center; color:var(--muted); font-size:13px;">
            No personal notes yet. Click <strong style="color:var(--text);">+ New Note</strong> to save your first note to Cloud Firestore.
          </div>
        }
      </div>
    </div>
  `,
  styles: [`
    .notes-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
      gap: 16px;
    }
    .tag-tab {
      height: 30px;
      padding: 0 11px;
      border-radius: 5px;
      border: 1px solid var(--border);
      background: transparent;
      color: var(--muted);
      font-family: inherit;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .tag-tab:hover {
      color: var(--text);
      background: var(--bg-hover);
    }
    .tag-tab.active {
      background: var(--primary-soft);
      border-color: rgba(44, 211, 225, 0.3);
      color: var(--cyan);
    }
  `],
})
export class NotesComponent {
  readonly tags = ['all', 'angular', 'rxjs', 'architecture', 'interview-tips'];
  readonly selectedTag = signal('all');
  readonly showComposer = signal(false);

  draftTitle = '';
  draftTag = 'angular';
  draftBody = '';

  readonly notes = signal<StudyNote[]>([]);

  readonly filteredNotes = computed(() => {
    const t = this.selectedTag();
    return t === 'all' ? this.notes() : this.notes().filter((n) => n.tag === t);
  });

  constructor(private readonly fb: FirebaseService) {
    effect(() => {
      const user = this.fb.firebaseUser();
      if (!user) {
        this.notes.set([]);
        return;
      }
      this.notes.set(this.loadLocalNotes(user.uid));
      void this.fb.loadNotes().then((remote) => {
        if (remote && remote.length > 0) {
          this.notes.set(remote);
          this.saveLocalNotes(user.uid, remote);
        }
      });
    });
  }

  saveNote(): void {
    if (!this.draftTitle.trim() || !this.draftBody.trim()) return;
    const next: StudyNote = {
      id: Date.now(),
      tag: this.draftTag,
      style: 'paper',
      title: this.draftTitle.trim(),
      date: 'Just now',
      body: this.draftBody.trim(),
    };
    const updated = [next, ...this.notes()];
    this.notes.set(updated);
    const uid = this.fb.firebaseUser()?.uid;
    if (uid) {
      this.saveLocalNotes(uid, updated);
    }
    void this.fb.saveNote(next);
    this.draftTitle = '';
    this.draftBody = '';
    this.showComposer.set(false);
  }

  deleteNote(id: number): void {
    const updated = this.notes().filter((n) => n.id !== id);
    this.notes.set(updated);
    const uid = this.fb.firebaseUser()?.uid;
    if (uid) {
      this.saveLocalNotes(uid, updated);
    }
    void this.fb.deleteNoteFromFirestore(id);
  }

  private loadLocalNotes(uid: string): StudyNote[] {
    try {
      const raw = localStorage.getItem(`${STORAGE_PREFIX}${uid}`);
      if (raw) return JSON.parse(raw);
    } catch {}
    return [];
  }

  private saveLocalNotes(uid: string, list: StudyNote[]): void {
    try {
      localStorage.setItem(`${STORAGE_PREFIX}${uid}`, JSON.stringify(list));
    } catch {}
  }
}
