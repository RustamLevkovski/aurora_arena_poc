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
          <div class="stat-val">{{ db.readinessScore() }}%</div>
          <div class="font-hand" style="font-size:15px; color:var(--brown);">Target ≥ 75% Interview Ready</div>
        </div>
        <div class="paper-card stat-box">
          <div class="section-label">Sessions Logged</div>
          <div class="stat-val">{{ db.quizAttempts().length + db.pressureSessions().length }}</div>
          <div class="font-hand" style="font-size:15px; color:var(--brown);">{{ db.quizAttempts().length }} Quizzes · {{ db.pressureSessions().length }} Pressure Room</div>
        </div>
        <div class="sticky-note stat-box" style="transform:rotate(0.8deg);">
          <div class="font-hand" style="font-size:18px; font-weight:700;">Focus Areas This Week:</div>
          <div style="font-size:12.5px; margin-top:6px; display:flex; flex-direction:column; gap:4px;">
            @for (w of weakestAreas(); track w.topic) {
              <div>• {{ w.topic }} — <strong>{{ w.score }}%</strong></div>
            }
          </div>
        </div>
      </div>

      <div class="analytics-grid">
        <div class="paper-card" style="padding:22px;">
          <h2 style="margin:0 0 16px; font-size:16px; font-weight:700;">Performance by Technology</h2>
          <div style="display:flex; flex-direction:column; gap:14px;">
            @for (t of db.topicScores(); track t.topic) {
              <div>
                <div style="display:flex; justify-content:space-between; font-size:13px; font-weight:600; margin-bottom:5px;">
                  <span>{{ t.topic }}</span>
                  <span class="mono" style="color:var(--brown);">{{ t.score }}%</span>
                </div>
                <div class="sketch-track" style="height:12px;">
                  <div
                    style="height:100%;"
                    [style.width.%]="t.score"
                    [style.background]="t.score >= 75 ? '#00B894' : t.score >= 55 ? '#00B4D8' : '#E74C3C'"
                  ></div>
                </div>
              </div>
            }
          </div>
        </div>

        <div class="paper-card" style="padding:22px;">
          <h2 style="margin:0 0 14px; font-size:16px; font-weight:700;">Readiness Growth (Weeks 1–6)</h2>
          <div class="bg-graph-paper" style="border:1px solid var(--border); border-radius:10px; padding:16px;">
            <svg viewBox="0 0 280 150" style="width:100%; height:auto;" fill="none">
              <polyline points="20,125 68,108 116,96 164,74 212,60 260,38" stroke="#00B4D8" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
              <circle cx="20" cy="125" r="5" fill="#E74C3C" stroke="#0B1220" stroke-width="1.5"/>
              <circle cx="68" cy="108" r="5" fill="#F39C12" stroke="#0B1220" stroke-width="1.5"/>
              <circle cx="116" cy="96" r="5" fill="#6C5CE7" stroke="#0B1220" stroke-width="1.5"/>
              <circle cx="164" cy="74" r="5" fill="#00B4D8" stroke="#0B1220" stroke-width="1.5"/>
              <circle cx="212" cy="60" r="5" fill="#00B894" stroke="#0B1220" stroke-width="1.5"/>
              <circle cx="260" cy="38" r="5" fill="#00B894" stroke="#0B1220" stroke-width="1.5"/>
            </svg>
            <div class="mono" style="display:flex; justify-content:space-between; font-size:11px; color:var(--brown); padding:0 6px;">
              <span>W1</span><span>W2</span><span>W3</span><span>W4</span><span>W5</span><span>W6</span>
            </div>
          </div>
          <p class="font-hand" style="font-size:16px; color:var(--brown); margin:12px 0 0;">
            Steady upward trajectory across weekly spiral checks!
          </p>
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

  constructor(public readonly db: LocalDbService) {}
}
