import { Component, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { LocalDbService } from '../../services/local-db.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink, MatCardModule, MatButtonModule, MatIconModule],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1>Candidate Readiness Dashboard</h1>
          <p class="subtitle">
            Welcome, {{ db.currentUser().name }} · Composite Readiness = 20% Flashcards + 35% Timed Quiz + 45% Pressure Room
          </p>
        </div>
        <div style="display:flex; gap:10px; align-items:center;">
          <span class="m3-pill m3-pill-success">● FIREBASE SYNCED</span>
          <button mat-stroked-button (click)="db.resetDb()">Reset Local Cache</button>
          <a mat-flat-button color="primary" routerLink="/pressure-room">
            Enter Pressure Room
          </a>
        </div>
      </div>

      <!-- Top Row: Readiness Score Ring + Topic Radar Chart -->
      <div class="dash-grid-top">
        <mat-card class="m3-card-elevated" style="padding:24px; display:flex; flex-direction:column; align-items:center; justify-content:space-between; text-align:center; gap:14px;">
          <div style="width:100%; display:flex; justify-content:space-between; align-items:center;">
            <span class="section-label">Readiness Score</span>
            <span class="m3-pill m3-pill-success">Target ≥75%</span>
          </div>

          <div style="position:relative; width:168px; height:168px; display:flex; align-items:center; justify-content:center;">
            <svg width="168" height="168" viewBox="0 0 120 120" style="transform: rotate(-90deg);">
              <circle cx="60" cy="60" r="50" fill="none" stroke="var(--border)" stroke-width="10" />
              <circle
                cx="60" cy="60" r="50" fill="none" stroke="var(--primary)" stroke-width="10" stroke-linecap="round"
                [attr.stroke-dasharray]="314.16"
                [attr.stroke-dashoffset]="314.16 - (314.16 * db.readinessScore()) / 100"
              />
            </svg>
            <div style="position:absolute; display:flex; flex-direction:column; align-items:center;">
              <span style="font-size:32px; font-weight:700; line-height:1.1;">{{ db.readinessScore() }}%</span>
              <span style="font-size:12px; font-weight:600; margin-top:4px;" [style.color]="db.readinessScore() >= 75 ? 'var(--success)' : db.hasAnyProgress() ? 'var(--warning)' : 'var(--muted)'">
                {{ db.readinessScore() >= 75 ? 'Interview Ready' : db.hasAnyProgress() ? 'Progressing' : 'Not Started' }}
              </span>
            </div>
          </div>

          <div style="display:grid; grid-template-columns:repeat(3,1fr); gap:8px; width:100%; padding-top:12px; border-top:1px solid var(--border); font-size:12px;">
            <div>
              <div style="color:var(--muted);">Flashcards</div>
              <strong>{{ flashcardCount() }} rated</strong>
            </div>
            <div>
              <div style="color:var(--muted);">Quizzes</div>
              <strong>{{ db.quizAttempts().length }}</strong>
            </div>
            <div>
              <div style="color:var(--muted);">Pressure Rm</div>
              <strong>{{ db.pressureSessions().length }}</strong>
            </div>
          </div>
        </mat-card>

        <!-- Topic Radar Chart Card -->
        <mat-card class="m3-card-elevated" style="padding:24px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
            <div>
              <div class="section-label">Topic Radar Chart</div>
              <div style="font-size:12px; color:var(--muted);">Updates live after Pressure Room &amp; Quiz sessions</div>
            </div>
            <span class="m3-pill m3-pill-primary">5 Active Domains</span>
          </div>

          <div style="display:flex; flex-wrap:wrap; align-items:center; gap:24px;">
            <svg viewBox="0 0 300 250" style="width:280px; height:225px; flex-shrink:0;">
              <g fill="none" stroke="rgba(135, 145, 168, 0.22)" stroke-width="1">
                <polygon points="150,25 245,94 209,206 91,206 55,94" />
                <polygon points="150,58 213,104 189,179 111,179 87,104" />
                <polygon points="150,92 182,115 170,152 130,152 118,115" />
                <line x1="150" y1="125" x2="150" y2="25" />
                <line x1="150" y1="125" x2="245" y2="94" />
                <line x1="150" y1="125" x2="209" y2="206" />
                <line x1="150" y1="125" x2="91" y2="206" />
                <line x1="150" y1="125" x2="55" y2="94" />
              </g>
              <polygon
                [attr.points]="radarPoints()"
                fill="rgba(44, 211, 225, 0.24)"
                stroke="#2CD3E1"
                stroke-width="2.4"
              />
              <g font-size="11" fill="#E8ECF4" font-weight="600" text-anchor="middle">
                <text x="150" y="15">JS Core ({{ topicScore('JS Core') }}%)</text>
                <text x="262" y="92">Frontend ({{ topicScore('Frontend') }}%)</text>
                <text x="224" y="226">Backend ({{ topicScore('Backend') }}%)</text>
                <text x="76" y="226">Databases ({{ topicScore('Databases') }}%)</text>
                <text x="38" y="92">Security ({{ topicScore('Security') }}%)</text>
              </g>
            </svg>

            <div style="flex:1; min-width:200px; display:grid; grid-template-columns:1fr 1fr; gap:10px; font-size:12.5px;">
              @for (t of db.topicScores(); track t.topic) {
                <div style="padding:10px 12px; border-radius:12px; border:1px solid var(--border); background:var(--surface-subtle);">
                  <div style="color:var(--muted); font-size:11.5px;">{{ t.topic }}</div>
                  <div style="font-weight:700; font-size:15px; margin-top:2px;" [style.color]="t.score < 55 ? 'var(--error)' : t.score >= 75 ? 'var(--success)' : 'var(--text)'">
                    {{ t.score }}%
                  </div>
                </div>
              }
            </div>
          </div>
        </mat-card>
      </div>

      <!-- Bottom Row: Weak Areas + Quick Start -->
      <div class="dash-grid-bottom">
        <mat-card class="m3-card" style="padding:24px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px; gap:10px;">
            <div>
              <h2 style="margin:0; font-size:15px; font-weight:600;">Weak Areas &amp; Study Plan</h2>
              <p class="subtitle">Auto-ranked from your lowest competency domains</p>
            </div>
            <button mat-stroked-button color="primary" (click)="showPlan.set(true)">Generate Study Plan</button>
          </div>

          @if (db.hasAnyProgress()) {
            <div style="display:flex; flex-direction:column; gap:14px;">
              @for (t of weakestTopics(); track t.topic) {
                <div>
                  <div style="display:flex; justify-content:space-between; font-size:12.5px; margin-bottom:5px;">
                    <span style="font-weight:500;">{{ t.topic }}</span>
                    <strong [style.color]="t.score < 55 ? 'var(--error)' : 'var(--warning)'">{{ t.score }}%</strong>
                  </div>
                  <div style="height:8px; border-radius:99px; background:var(--bg); overflow:hidden;">
                    <div
                      style="height:100%; border-radius:99px;"
                      [style.width.%]="t.score"
                      [style.background]="t.score < 55 ? 'var(--error)' : 'var(--warning)'"
                    ></div>
                  </div>
                </div>
              }
            </div>
          } @else {
            <div class="neu-in" style="padding:18px; font-size:13px; color:var(--muted); line-height:1.6;">
              No activity recorded yet for <strong style="color:var(--text);">{{ db.currentUser().name }}</strong>.
              Complete a <strong style="color:var(--cyan);">Flashcard</strong>, <strong style="color:var(--cyan);">Timed Quiz</strong>, or <strong style="color:var(--cyan);">Pressure Room</strong> round to populate your Readiness Score and Topic Radar.
            </div>
          }

          @if (showPlan()) {
            <div style="margin-top:16px; padding:14px; border-radius:12px; background:var(--surface-subtle); border:1px solid var(--border); font-size:12.5px; line-height:1.55;">
              <div style="font-weight:600; color:var(--primary); margin-bottom:4px;">Recommended Next Actions</div>
              <div>1. Run a <strong>Pressure Room</strong> round on <strong>{{ weakestTopics()[0].topic }}</strong> to build your baseline.</div>
              <div>2. Complete the <strong>Timed Quiz (Single &amp; Multiple Choice)</strong> for instant deterministic grading.</div>
            </div>
          }
        </mat-card>

        <mat-card class="m3-card" style="padding:24px; display:flex; flex-direction:column; gap:12px;">
          <h2 style="margin:0 0 4px; font-size:15px; font-weight:600;">Quick Start Practice</h2>

          <a routerLink="/questions" class="quick-card">
            <div>
              <div style="font-weight:600; font-size:13.5px;">Flashcards &amp; Question Bank</div>
              <div style="font-size:12px; color:var(--muted);">Open-ended recall · Leitner ratings</div>
            </div>
            <span class="m3-pill m3-pill-primary">Start →</span>
          </a>

          <a routerLink="/quiz" class="quick-card">
            <div>
              <div style="font-weight:600; font-size:13.5px;">Timed Quiz (Test Format)</div>
              <div style="font-size:12px; color:var(--muted);">Single &amp; Multiple Choice · Instant grade</div>
            </div>
            <span class="m3-pill m3-pill-primary">Start →</span>
          </a>

          <a routerLink="/pressure-room" class="quick-card featured">
            <div>
              <div style="font-weight:600; font-size:13.5px; color:var(--primary);">The Pressure Room (Voice SSE)</div>
              <div style="font-size:12px; color:var(--muted);">Live rubric scoring + dynamic follow-up</div>
            </div>
            <span class="m3-pill" style="background:var(--primary); color:#fff;">Launch</span>
          </a>
        </mat-card>
      </div>
    </div>
  `,
  styles: [`
    .dash-grid-top {
      display: grid;
      grid-template-columns: minmax(280px, 4fr) minmax(320px, 8fr);
      gap: 20px;
      margin-bottom: 20px;
    }
    .dash-grid-bottom {
      display: grid;
      grid-template-columns: minmax(300px, 7fr) minmax(280px, 5fr);
      gap: 20px;
    }
    @media (max-width: 900px) {
      .dash-grid-top, .dash-grid-bottom {
        grid-template-columns: 1fr;
      }
    }
    .quick-card {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 14px 16px;
      border-radius: 14px;
      border: 1px solid var(--border);
      text-decoration: none;
      color: var(--text);
      transition: border-color 150ms ease, background 150ms ease;
    }
    .quick-card:hover {
      border-color: var(--primary);
    }
    .quick-card.featured {
      border-color: var(--primary);
      background: rgba(37, 99, 235, 0.06);
    }
  `],
})
export class DashboardComponent {
  readonly showPlan = signal<boolean>(false);

  readonly flashcardCount = computed(
    () => Object.keys(this.db.flashcardProgress()).length,
  );

  readonly weakestTopics = computed(() =>
    [...this.db.topicScores()].sort((a, b) => a.score - b.score).slice(0, 3),
  );

  readonly radarPoints = computed(() => {
    const order = ['JS Core', 'Frontend', 'Backend', 'Databases', 'Security'];
    const cx = 150;
    const cy = 125;
    const maxR = 100;
    return order
      .map((name, idx) => {
        const angle = (-90 + idx * 72) * (Math.PI / 180);
        const score = this.topicScore(name);
        const pct = score > 0 ? Math.max(8, score) / 100 : 0.03;
        const x = Math.round(cx + Math.cos(angle) * maxR * pct);
        const y = Math.round(cy + Math.sin(angle) * maxR * pct);
        return `${x},${y}`;
      })
      .join(' ');
  });

  constructor(public readonly db: LocalDbService) {}

  topicScore(name: string): number {
    return this.db.topicScores().find((t) => t.topic === name)?.score ?? 0;
  }
}
