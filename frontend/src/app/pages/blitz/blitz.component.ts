import { Component, OnDestroy, OnInit, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { FirebaseService } from '../../services/firebase.service';
import { LocalDbService } from '../../services/local-db.service';
import { Question } from '../../models/aurora.models';

interface BlitzPlayer {
  id: string;
  nickname: string;
  score: number;
  answered?: Record<string, boolean>;
}

@Component({
  selector: 'app-blitz',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1>Live Audience Blitz Quiz</h1>
          <p class="subtitle">Real-time multiplayer quiz synced via Firebase Realtime Database</p>
        </div>
        @if (roomCode()) {
          <div style="display:flex; gap:8px; align-items:center;">
            <span class="m3-pill m3-pill-primary mono">Room: {{ roomCode() }}</span>
            <button type="button" class="btn-secondary" (click)="leaveRoom()">Leave Room</button>
          </div>
        }
      </div>

      @if (!roomCode()) {
        <!-- Lobby: Host or Join -->
        <div class="blitz-grid">
          <section class="saas-panel" style="padding:22px;">
            <div class="section-label" style="margin-bottom:6px;">Host a Live Session</div>
            <h2 style="margin:0 0 8px; font-size:16px; font-weight:700; color:var(--text-strong);">Create Blitz Room</h2>
            <p class="subtitle" style="margin-bottom:18px;">
              Generate a 6-character room code and shareable link so your group can join and compete live.
            </p>
            <button type="button" class="btn-primary" (click)="hostRoom()">
              Create Live Room
            </button>
          </section>

          <section class="saas-panel" style="padding:22px;">
            <div class="section-label" style="margin-bottom:6px;">Join a Session</div>
            <h2 style="margin:0 0 12px; font-size:16px; font-weight:700; color:var(--text-strong);">Join by Room Code</h2>
            <div style="display:flex; flex-direction:column; gap:10px;">
              <div>
                <label class="saas-label">Room Code</label>
                <input class="saas-input mono" [ngModel]="joinCode()" (ngModelChange)="joinCode.set($event.toUpperCase())" placeholder="e.g. AUR42X" />
              </div>
              <div>
                <label class="saas-label">Nickname</label>
                <input class="saas-input" [ngModel]="nickname()" (ngModelChange)="nickname.set($event)" placeholder="Your display name" />
              </div>
              <button type="button" class="btn-primary" [disabled]="!joinCode().trim() || !nickname().trim()" (click)="joinRoom()">
                Join Room
              </button>
            </div>
          </section>
        </div>
      } @else {
        @if (room(); as r) {
        <div class="blitz-active-grid">
          <!-- Left: Live Question / Lobby / Final Screen -->
          <section class="saas-panel" style="padding:22px;">
            @if (r.status === 'lobby') {
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
                <span class="m3-pill m3-pill-primary">Waiting in Lobby</span>
                <span class="mono" style="font-size:12px; color:var(--muted);">Host: {{ r.hostName }}</span>
              </div>

              <div class="saas-inset" style="padding:18px; text-align:center; margin-bottom:18px;">
                <div class="section-label" style="margin-bottom:6px;">Share Room Code</div>
                <div class="mono" style="font-size:32px; font-weight:800; letter-spacing:0.12em; color:var(--cyan);">
                  {{ r.code }}
                </div>
                <div style="margin-top:10px; display:flex; justify-content:center; gap:8px; flex-wrap:wrap;">
                  <button type="button" class="btn-secondary" style="height:30px; font-size:12px;" (click)="copyInviteLink()">
                    {{ copied() ? 'Link Copied ✓' : 'Copy Invite Link' }}
                  </button>
                </div>
              </div>

              @if (isHost()) {
                <button type="button" class="btn-primary" style="width:100%;" (click)="startBlitz()">
                  Start Live Quiz ({{ blitzQuestions().length }} Questions)
                </button>
              } @else {
                <div style="font-size:13px; color:var(--muted); text-align:center;">
                  Waiting for <strong style="color:var(--text);">{{ r.hostName }}</strong> to start the quiz…
                </div>
              }
            } @else if (r.status === 'question' && currentQuestion()) {
              @if (currentQuestion(); as q) {
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
                <span class="m3-pill m3-pill-primary">Question {{ r.currentIndex + 1 }} / {{ blitzQuestions().length }}</span>
                <span class="m3-pill m3-pill-neutral">{{ q.topic }}</span>
              </div>

              <h2 style="margin:0 0 16px; font-size:16px; font-weight:700; color:var(--text-strong); line-height:1.45;">
                {{ q.title }}
              </h2>

              <div style="display:flex; flex-direction:column; gap:8px; margin-bottom:16px;">
                @for (opt of q.options || []; track opt.id) {
                  <div
                    class="option-card"
                    [class.selected]="selectedOption() === opt.id"
                    (click)="pickBlitzOption(opt.id)"
                  >
                    <span class="opt-id mono">{{ opt.id }}</span>
                    <span style="color:#FFFFFF; font-size:13.5px;">{{ opt.text }}</span>
                  </div>
                }
              </div>

              @if (!isHost()) {
                @if (hasAnsweredCurrent()) {
                  <div class="saas-inset" style="padding:10px 14px; font-size:13px; color:var(--emerald);">
                    Answer submitted! Waiting for host to advance…
                  </div>
                } @else {
                  <button type="button" class="btn-primary" [disabled]="!selectedOption()" (click)="submitBlitzAnswer()">
                    Submit Answer
                  </button>
                }
              }

              @if (isHost()) {
                <div style="display:flex; justify-content:flex-end; gap:8px; margin-top:12px;">
                  @if (r.currentIndex < blitzQuestions().length - 1) {
                    <button type="button" class="btn-primary" (click)="nextBlitzQuestion()">Next Question →</button>
                  } @else {
                    <button type="button" class="btn-primary" (click)="finishBlitz()">Show Final Leaderboard</button>
                  }
                </div>
              }
              }
            } @else {
              <div style="text-align:center; padding:18px 0;">
                <span class="m3-pill m3-pill-success" style="margin-bottom:10px;">Quiz Finished</span>
                <h2 style="margin:8px 0 6px; font-size:20px; color:var(--text-strong);">Final Leaderboard</h2>
                <p class="subtitle">Check the live rankings on the right.</p>
                @if (isHost()) {
                  <button type="button" class="btn-secondary" style="margin-top:14px;" (click)="restartBlitz()">
                    Back to Lobby
                  </button>
                }
              </div>
            }
          </section>

          <!-- Right: Live Leaderboard -->
          <section class="saas-panel" style="overflow:hidden;">
            <div style="padding:14px 18px; border-bottom:1px solid var(--border); display:flex; justify-content:space-between; align-items:center;">
              <h2 style="margin:0; font-size:14px; font-weight:600; color:var(--text-strong);">Live Leaderboard</h2>
              <span class="m3-pill m3-pill-neutral">{{ players().length }} players</span>
            </div>

            @if (players().length > 0) {
              <table class="saas-table">
                <thead>
                  <tr>
                    <th style="width:44px;">#</th>
                    <th>Player</th>
                    <th style="text-align:right;">Score</th>
                  </tr>
                </thead>
                <tbody>
                  @for (p of players(); track p.id; let idx = $index) {
                    <tr>
                      <td class="mono" style="color:var(--muted);">{{ idx + 1 }}</td>
                      <td style="font-weight:600; color:var(--text-strong);">{{ p.nickname }}</td>
                      <td class="mono" style="text-align:right; font-weight:700; color:var(--cyan);">{{ p.score }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            } @else {
              <div style="padding:24px; text-align:center; font-size:13px; color:var(--muted);">
                Waiting for players to join room <strong class="mono" style="color:var(--text);">{{ r.code }}</strong>…
              </div>
            }
          </section>
        </div>
        }
      }
    </div>
  `,
  styles: [`
    .blitz-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
      gap: 20px;
      max-width: 820px;
    }
    .blitz-active-grid {
      display: grid;
      grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
      gap: 20px;
      align-items: start;
    }
    .opt-id {
      width: 22px;
      height: 22px;
      border-radius: 4px;
      background: var(--bg-surface-2);
      border: 1px solid var(--border-strong);
      color: var(--cyan);
      font-size: 11.5px;
      font-weight: 700;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    @media (max-width: 860px) {
      .blitz-active-grid { grid-template-columns: 1fr; }
    }
  `],
})
export class BlitzComponent implements OnInit, OnDestroy {
  readonly roomCode = signal<string>('');
  readonly joinCode = signal<string>('');
  readonly nickname = signal<string>('');
  readonly isHost = signal<boolean>(false);
  readonly room = signal<any | null>(null);
  readonly selectedOption = signal<string>('');
  readonly copied = signal<boolean>(false);

  private readonly playerId = 'p_' + Math.random().toString(16).slice(2, 8);
  private unsubscribe: (() => void) | null = null;

  readonly blitzQuestions = computed<Question[]>(() =>
    this.db.questions().filter((q) => q.type === 'SINGLE_CHOICE' || q.type === 'MULTIPLE_CHOICE'),
  );

  readonly currentQuestion = computed<Question | null>(() => {
    const r = this.room();
    if (!r) return null;
    return this.blitzQuestions()[r.currentIndex || 0] || null;
  });

  readonly players = computed<BlitzPlayer[]>(() => {
    const raw = this.room()?.players as Record<string, BlitzPlayer> | undefined;
    if (!raw) return [];
    return Object.values(raw).sort((a, b) => b.score - a.score);
  });

  readonly hasAnsweredCurrent = computed<boolean>(() => {
    const r = this.room();
    if (!r) return false;
    const me = r.players?.[this.playerId];
    return Boolean(me?.answered?.[`q_${r.currentIndex || 0}`]);
  });

  constructor(
    private readonly fb: FirebaseService,
    private readonly db: LocalDbService,
    private readonly route: ActivatedRoute,
  ) {}

  ngOnInit(): void {
    this.nickname.set(this.db.currentUser().name || '');
    const codeParam = this.route.snapshot.queryParamMap.get('room');
    if (codeParam) {
      this.joinCode.set(codeParam.toUpperCase());
    }
  }

  ngOnDestroy(): void {
    this.unsubscribe?.();
  }

  async hostRoom(): Promise<void> {
    const code = 'AUR' + Math.random().toString(36).slice(2, 5).toUpperCase();
    const hostName = this.db.currentUser().name || 'Host';
    const qIds = this.blitzQuestions().map((q) => q.id);
    await this.fb.createBlitzRoom(code, hostName, qIds);
    this.isHost.set(true);
    this.connectToRoom(code);
  }

  async joinRoom(): Promise<void> {
    const code = this.joinCode().trim().toUpperCase();
    const name = this.nickname().trim();
    if (!code || !name) return;
    await this.fb.joinBlitzRoom(code, this.playerId, name);
    this.isHost.set(false);
    this.connectToRoom(code);
  }

  private connectToRoom(code: string): void {
    this.unsubscribe?.();
    this.roomCode.set(code);
    this.unsubscribe = this.fb.subscribeBlitzRoom(code, (data) => {
      const prevIdx = this.room()?.currentIndex;
      this.room.set(data);
      if (data && data.currentIndex !== prevIdx) {
        this.selectedOption.set('');
      }
    });
  }

  async startBlitz(): Promise<void> {
    await this.fb.setBlitzState(this.roomCode(), 'question', 0);
  }

  async nextBlitzQuestion(): Promise<void> {
    const next = (this.room()?.currentIndex || 0) + 1;
    await this.fb.setBlitzState(this.roomCode(), 'question', next);
  }

  async finishBlitz(): Promise<void> {
    await this.fb.setBlitzState(this.roomCode(), 'finished', this.room()?.currentIndex || 0);
  }

  async restartBlitz(): Promise<void> {
    await this.fb.setBlitzState(this.roomCode(), 'lobby', 0);
  }

  pickBlitzOption(optId: string): void {
    if (this.hasAnsweredCurrent() || this.isHost()) return;
    this.selectedOption.set(optId);
  }

  async submitBlitzAnswer(): Promise<void> {
    const q = this.currentQuestion();
    const r = this.room();
    if (!q || !r || !this.selectedOption()) return;

    const correct = (q.correctOptionIds || []).includes(this.selectedOption());
    const currentScore = Number(r.players?.[this.playerId]?.score || 0);
    const nextScore = currentScore + (correct ? 100 : 0);
    await this.fb.submitBlitzScore(r.code, this.playerId, r.currentIndex || 0, nextScore);
  }

  copyInviteLink(): void {
    const url = `${window.location.origin}/#/blitz?room=${this.roomCode()}`;
    navigator.clipboard?.writeText(url);
    this.copied.set(true);
    setTimeout(() => this.copied.set(false), 2000);
  }

  leaveRoom(): void {
    this.unsubscribe?.();
    this.unsubscribe = null;
    this.roomCode.set('');
    this.room.set(null);
    this.isHost.set(false);
    this.selectedOption.set('');
  }
}
