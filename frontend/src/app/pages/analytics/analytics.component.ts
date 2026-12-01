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
          <div class="font-hand" style="font-size:18px; color:var(--brown);">Study Notebook Analytics · Live LocalDB Metrics</div>
          <h1>Progress &amp; Analytics</h1>
        </div>
        <a routerLink="/pressure-room" class="btn-ink">Practice Weakest Area →</a>
      </div>

      <div class="stats-row">
        <div class="paper-card stat-box">
          <div class="section-label">Readiness Score</div>
          <div class="stat-val">{{ db.hasAnyProgress() ? db.readinessScore() + '%' : '—' }}</div>
          <div class="font-hand" style="font-size:15px; color:var(--brown);">
            {{ db.hasAnyProgress() ? 'Target ≥ 75% Interview Ready' : 'No data yet' }}
          </div>
        </div>
        <div class="paper-card stat-box">
          <div class="section-label">Sessions Logged</div>
          <div class="stat-val">{{ db.quizAttempts().length + db.pressureSessions().length }}</div>
          <div class="font-hand" style="font-size:15px; color:var(--brown);">{{ db.quizAttempts().length }} Quizzes · {{ db.pressureSessions().length }} Pressure Room</div>
        </div>
        <div class="sticky-note stat-box" style="transform:rotate(0.8deg);">
          <div class="font-hand" style="font-size:18px; font-weight:700;">Focus Areas This Week:</div>
          @if (db.hasAnyProgress()) {
            <div style="font-size:12.5px; margin-top:6px; display:flex; flex-direction:column; gap:4px;">
              @for (w of weakestAreas(); track w.topic) {
                <div>• {{ w.topic }} — <strong>{{ w.score }}%</strong></div>
              }
            </div>
          } @else {
            <div style="font-size:12.5px; margin-top:6px; color:var(--muted);">
              No sessions yet — complete a Quiz or Pressure Room round to identify your weakest areas.
            </div>
          }
        </div>
      </div>

      <div class="analytics-grid">
        <div class="paper-card" style="padding:22px;">
          <h2 style="margin:0 0 16px; font-size:16px; font-weight:700;">Performance by Technology</h2>
          @if (db.hasAnyProgress()) {
            <div style="display:flex; flex-direction:column; gap:14px;">
              @for (t of db.topicScores(); track t.topic) {
                <div>
                  <div style="display:flex; justify-content:space-between; font-size:13px; font-weight:600; margin-bottom:5px;">
                    <span>{{ t.topic }}</span>
                    <span class="mono" style="color:var(--brown);">{{ t.score > 0 ? t.score + '%' : '—' }}</span>
                  </div>
                  <div class="sketch-track" style="height:12px;">
                    <div
                      style="height:100%;"
                      [style.width.%]="t.score"
                      [style.background]="t.score >= 75 ? '#34D399' : t.score >= 55 ? '#2CD3E1' : '#FF7A85'"
                    ></div>
                  </div>
                </div>
              }
            </div>
          } @else {
            <div class="neu-in" style="padding:24px; text-align:center; color:var(--muted); font-size:13px; line-height:1.6;">
              No technology metrics yet (<span class="mono">null</span>).<br />
              Rate a flashcard, submit a quiz, or finish a Pressure Room round to populate per-topic scores.
            </div>
          }
        </div>

        <div class="paper-card" style="padding:22px;">
          <h2 style="margin:0 0 14px; font-size:16px; font-weight:700;">Session Score History</h2>
          @if (historyPoints().length > 0) {
            <div class="bg-graph-paper" style="border:1px solid var(--border); border-radius:10px; padding:16px;">
              <svg viewBox="0 0 280 150" style="width:100%; height:auto;" fill="none">
                <polyline [attr.points]="historyPolyline()" stroke="#2CD3E1" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
                @for (pt of historyPoints(); track pt.label) {
                  <circle [attr.cx]="pt.x" [attr.cy]="pt.y" r="5" fill="#1B2232" stroke="#34D399" stroke-width="2.5"/>
                }
              </svg>
              <div class="mono" style="display:flex; justify-content:space-between; font-size:11px; color:var(--brown); padding:0 6px;">
                @for (pt of historyPoints(); track pt.label) {
                  <span>{{ pt.label }}</span>
                }
              </div>
            </div>
            <p class="font-hand" style="font-size:16px; color:var(--brown); margin:12px 0 0;">
              Live trajectory from your last {{ historyPoints().length }} completed session(s).
            </p>
          } @else {
            <div class="neu-in" style="padding:24px; text-align:center; color:var(--muted); font-size:13px; line-height:1.6;">
              No sessions recorded yet.<br />
              Complete a <strong style="color:var(--cyan);">Timed Quiz</strong> or <strong style="color:var(--cyan);">Pressure Room</strong> round to plot your real score progression.
            </div>
          }
        </div>
      </div>
    </div>
  `,
  styles: [`
    .stats-row {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
      gap: 16px;
      margin-bottom: 20px;
    }
    .stat-box {
      padding: 20px;
    }
    .stat-val {
      font-size: 32px;
      font-weight: 800;
      margin: 4px 0;
    }
    .analytics-grid {
      display: grid;
      grid-template-columns: 1.3fr 1fr;
      gap: 20px;
    }
    @media (max-width: 860px) {
      .analytics-grid {
        grid-template-columns: 1fr;
      }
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
