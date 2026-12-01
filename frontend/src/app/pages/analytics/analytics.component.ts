import { Component, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { LocalDbService } from '../../services/local-db.service';

@Component({
  selector: 'app-analytics',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1>Progress &amp; Analytics</h1>
          <p class="subtitle">Real-time performance metrics synced with your Cloud Firestore profile</p>
        </div>
        <a routerLink="/pressure-room" class="btn-primary">Practice Weakest Area</a>
      </div>

      <div class="kpi-strip" style="grid-template-columns: repeat(3, minmax(0, 1fr));">
        <div class="kpi-cell">
          <div class="section-label">Readiness Score</div>
          <div class="kpi-value">{{ db.hasAnyProgress() ? db.readinessScore() + '%' : '—' }}</div>
          <div class="kpi-meta">{{ db.hasAnyProgress() ? 'Target ≥ 75% Interview Ready' : 'No data yet' }}</div>
        </div>
        <div class="kpi-cell">
          <div class="section-label">Sessions Logged</div>
          <div class="kpi-value">{{ db.quizAttempts().length + db.pressureSessions().length }}</div>
          <div class="kpi-meta">{{ db.quizAttempts().length }} Quizzes · {{ db.pressureSessions().length }} Pressure Room</div>
        </div>
        <div class="kpi-cell">
          <div class="section-label">Primary Focus</div>
          <div class="kpi-value" style="font-size:18px;">
            {{ db.hasAnyProgress() ? weakestAreas()[0].topic + ' (' + weakestAreas()[0].score + '%)' : '—' }}
          </div>
          <div class="kpi-meta">{{ db.hasAnyProgress() ? 'Lowest-scoring domain' : 'Complete a session to rank' }}</div>
        </div>
      </div>

      <div class="analytics-grid">
        <section class="saas-panel" style="padding:20px;">
          <h2 style="margin:0 0 16px; font-size:15px; font-weight:600; color:var(--text-strong);">Performance by Domain</h2>
          @if (db.hasAnyProgress()) {
            <div style="display:flex; flex-direction:column; gap:14px;">
              @for (t of db.topicScores(); track t.topic) {
                <div>
                  <div style="display:flex; justify-content:space-between; font-size:13px; margin-bottom:5px;">
                    <span style="font-weight:500;">{{ t.topic }}</span>
                    <span class="mono" style="font-size:12px; color:var(--muted);">{{ t.score > 0 ? t.score + '%' : '—' }}</span>
                  </div>
                  <div class="sketch-track">
                    <div
                      [style.width.%]="t.score"
                      [style.background]="t.score >= 75 ? 'var(--emerald)' : t.score >= 55 ? 'var(--cyan)' : 'var(--coral)'"
                    ></div>
                  </div>
                </div>
              }
            </div>
          } @else {
            <div class="saas-inset" style="padding:24px; text-align:center; color:var(--muted); font-size:13px; line-height:1.55;">
              No technology metrics yet (<span class="mono">null</span>).<br />
              Rate a flashcard, submit a quiz, or evaluate an answer in The Pressure Room to populate per-domain scores.
            </div>
          }
        </section>

        <section class="saas-panel" style="padding:20px;">
          <h2 style="margin:0 0 16px; font-size:15px; font-weight:600; color:var(--text-strong);">Session Score History</h2>
          @if (historyPoints().length > 0) {
            <div class="saas-inset" style="padding:16px;">
              <svg viewBox="0 0 280 150" style="width:100%; height:auto;" fill="none">
                <polyline [attr.points]="historyPolyline()" stroke="#2CD3E1" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
                @for (pt of historyPoints(); track pt.label) {
                  <circle [attr.cx]="pt.x" [attr.cy]="pt.y" r="4.5" fill="#151B28" stroke="#34D399" stroke-width="2"/>
                }
              </svg>
              <div class="mono" style="display:flex; justify-content:space-between; font-size:11px; color:var(--muted); padding:6px 6px 0;">
                @for (pt of historyPoints(); track pt.label) {
                  <span>{{ pt.label }}</span>
                }
              </div>
            </div>
          } @else {
            <div class="saas-inset" style="padding:24px; text-align:center; color:var(--muted); font-size:13px; line-height:1.55;">
              No sessions recorded yet.<br />
              Complete a Timed Quiz or Pressure Room round to plot your score progression.
            </div>
          }
        </section>
      </div>
    </div>
  `,
  styles: [`
    .analytics-grid {
      display: grid;
      grid-template-columns: 1.2fr 1fr;
      gap: 20px;
    }
    @media (max-width: 860px) {
      .analytics-grid { grid-template-columns: 1fr; }
    }
  `],
})
export class AnalyticsComponent {
  readonly weakestAreas = computed(() =>
    [...this.db.topicScores()].sort((a, b) => a.score - b.score).slice(0, 3),
  );

  readonly historyPoints = computed(() => {
    const combined = [
      ...this.db.quizAttempts().map((q) => ({ createdAt: q.createdAt, score: q.percentage })),
      ...this.db.pressureSessions().map((p) => ({ createdAt: p.createdAt, score: p.overallPercent })),
    ]
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .slice(-6);

    if (!combined.length) return [];
    const step = combined.length > 1 ? 240 / (combined.length - 1) : 0;
    return combined.map((item, idx) => ({
      label: `S${idx + 1}`,
      x: Math.round(combined.length === 1 ? 140 : 20 + idx * step),
      y: Math.round(135 - (Math.min(100, Math.max(0, item.score)) / 100) * 110),
    }));
  });

  readonly historyPolyline = computed(() =>
    this.historyPoints()
      .map((p) => `${p.x},${p.y}`)
      .join(' '),
  );

  constructor(public readonly db: LocalDbService) {}
}
