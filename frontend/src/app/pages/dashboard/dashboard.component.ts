import { Component, OnInit, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { LocalDbService } from '../../services/local-db.service';
import { FirebaseService } from '../../services/firebase.service';
import { GroqSttService } from '../../services/groq-stt.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1>Candidate Dashboard</h1>
          <p class="subtitle">
            {{ db.currentUser().name }} · Readiness = 20% Flashcards + 35% Timed Quiz + 45% Pressure Room
          </p>
        </div>
        <div style="display:flex; gap:8px; align-items:center;">
          <button type="button" class="btn-secondary" (click)="db.resetDb()">Reset Local Cache</button>
          <a routerLink="/pressure-room" class="btn-primary">Enter Pressure Room</a>
        </div>
      </div>

      @if (mentorFeedback(); as fbNote) {
        <div class="saas-panel" style="padding:14px 18px; margin-bottom:20px; border-left:3px solid var(--violet) !important; display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:10px;">
          <div>
            <div class="section-label" style="color:var(--violet) !important;">Latest Mentor Feedback · {{ fbNote.mentorName }}</div>
            <div style="font-size:13.5px; color:var(--text-strong); margin-top:3px;">{{ fbNote.note }}</div>
          </div>
          <span class="m3-pill m3-pill-primary mono">KC {{ fbNote.score }} / 5</span>
        </div>
      }

      <!-- Flat 4-Column KPI Strip -->
      <div class="kpi-strip">
        <div class="kpi-cell">
          <div class="section-label">Readiness Score</div>
          <div class="kpi-value" [style.color]="db.readinessScore() >= 75 ? 'var(--emerald)' : 'var(--text-strong)'">
            {{ db.hasAnyProgress() ? db.readinessScore() + '%' : '0%' }}
          </div>
          <div class="kpi-meta">
            {{ db.readinessScore() >= 75 ? 'Interview Ready (Target ≥75%)' : db.hasAnyProgress() ? db.readinessBreakdown().completedPillars + '/3 pillars active' : 'Not Started' }}
          </div>
        </div>
        <div class="kpi-cell">
          <div class="section-label">Flashcards (20%)</div>
          <div class="kpi-value">{{ db.readinessBreakdown().flashcards !== null ? db.readinessBreakdown().flashcards + '%' : '—' }}</div>
          <div class="kpi-meta">{{ flashcardCount() }} rated</div>
        </div>
        <div class="kpi-cell">
          <div class="section-label">Timed Quizzes (35%)</div>
          <div class="kpi-value">{{ db.readinessBreakdown().quiz !== null ? db.readinessBreakdown().quiz + '%' : '—' }}</div>
          <div class="kpi-meta">{{ db.quizAttempts().length }} topic scores logged</div>
        </div>
        <div class="kpi-cell">
          <div class="section-label">Pressure Room (45%)</div>
          <div class="kpi-value">{{ db.readinessBreakdown().pressure !== null ? db.readinessBreakdown().pressure + '%' : '—' }}</div>
          <div class="kpi-meta">{{ db.pressureSessions().length }} AI-evaluated rounds</div>
        </div>
      </div>

      <!-- Main 2-Column Workspace -->
      <div class="dash-grid">
        <!-- Left: Topic Competency Radar & Table -->
        <section class="saas-panel" style="padding:20px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px;">
            <div>
              <h2 style="margin:0; font-size:15px; font-weight:600; color:var(--text-strong);">Competency Breakdown</h2>
              <p class="subtitle">Updates live across 5 engineering domains</p>
            </div>
            <span class="m3-pill m3-pill-neutral">5 Domains</span>
          </div>

          <div class="radar-layout">
            <svg viewBox="0 0 300 250" style="width:250px; height:210px; flex-shrink:0;">
              <g fill="none" stroke="rgba(135, 145, 168, 0.2)" stroke-width="1">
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
                fill="rgba(44, 211, 225, 0.2)"
                stroke="#2CD3E1"
                stroke-width="2"
              />
              <g font-size="10.5" fill="#E8ECF4" font-weight="600" text-anchor="middle">
                <text x="150" y="15">JS Core</text>
                <text x="262" y="92">Frontend</text>
                <text x="224" y="226">Backend</text>
                <text x="76" y="226">Databases</text>
                <text x="38" y="92">Security</text>
              </g>
            </svg>

            <div class="domain-list">
              @for (t of db.topicScores(); track t.topic) {
                <div class="domain-row">
                  <div style="display:flex; justify-content:space-between; font-size:13px; margin-bottom:5px;">
                    <span style="font-weight:500;">{{ t.topic }}</span>
                    <span class="mono" style="font-size:12px;" [style.color]="t.score >= 75 ? 'var(--emerald)' : t.score > 0 ? 'var(--text-strong)' : 'var(--muted)'">
                      {{ t.score }}%
                    </span>
                  </div>
                  <div class="sketch-track">
                    <div
                      [style.width.%]="t.score"
                      [style.background]="t.score >= 75 ? 'var(--emerald)' : t.score >= 50 ? 'var(--cyan)' : 'var(--coral)'"
                    ></div>
                  </div>
                </div>
              }
            </div>
          </div>
        </section>

        <!-- Right: Focus Areas & Practice Actions -->
        <div style="display:flex; flex-direction:column; gap:18px;">
          <section class="saas-panel" style="padding:20px;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px; gap:8px;">
              <div>
                <h2 style="margin:0; font-size:15px; font-weight:600; color:var(--text-strong);">Focus Areas</h2>
                <p class="subtitle">Lowest-scoring domains</p>
              </div>
              <button type="button" class="btn-secondary" style="height:30px; font-size:12px;" [disabled]="generatingPlan()" (click)="generateStudyPlan()">
                {{ generatingPlan() ? 'Generating…' : studyPlan() ? 'Regenerate Plan' : 'Generate AI Plan' }}
              </button>
            </div>

            @if (db.hasAnyProgress()) {
              <div style="display:flex; flex-direction:column; gap:12px;">
                @for (t of weakestTopics(); track t.topic) {
                  <div style="display:flex; justify-content:space-between; align-items:center; padding-bottom:10px; border-bottom:1px solid var(--border);">
                    <span style="font-size:13px; font-weight:500;">{{ t.topic }}</span>
                    <span class="mono" style="font-size:12.5px; font-weight:600;" [style.color]="t.score < 55 ? 'var(--coral)' : 'var(--amber)'">
                      {{ t.score }}%
                    </span>
                  </div>
                }
              </div>
            } @else {
              <div class="saas-inset" style="padding:14px; font-size:13px; color:var(--muted); line-height:1.55;">
                No activity recorded yet for <strong style="color:var(--text);">{{ db.currentUser().name }}</strong>.
                Complete a Flashcard, Timed Quiz, or Pressure Room round to populate your readiness profile.
              </div>
            }

            @if (studyPlan(); as plan) {
              <div class="saas-inset" style="margin-top:12px; padding:12px 14px; font-size:12.5px; line-height:1.55;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                  <span class="section-label">Saved Study Plan ({{ plan.source }})</span>
                  <span class="mono" style="font-size:11px; color:var(--muted);">{{ plan.generatedAt }}</span>
                </div>
                @if (plan.summary) {
                  <div style="color:var(--text); margin-bottom:6px;">{{ plan.summary }}</div>
                }
                @for (step of plan.steps; track step; let i = $index) {
                  <div style="color:var(--muted);">{{ i + 1 }}. {{ step }}</div>
                }
              </div>
            }
          </section>

          <section class="saas-panel" style="overflow:hidden;">
            <div style="padding:14px 20px; border-bottom:1px solid var(--border);">
              <h2 style="margin:0; font-size:14px; font-weight:600; color:var(--text-strong);">Quick Practice</h2>
            </div>

            <a routerLink="/flashcards" class="action-row">
              <div>
                <div class="action-title">Flashcards (Leitner Flip Deck)</div>
                <div class="action-sub">Space to flip · 1/2/3 spaced-repetition ratings</div>
              </div>
              <span class="action-arrow">→</span>
            </a>

            <a routerLink="/quiz" class="action-row">
              <div>
                <div class="action-title">Timed Quiz Mode</div>
                <div class="action-sub">Round-based single &amp; multiple choice with timer</div>
              </div>
              <span class="action-arrow">→</span>
            </a>

            <a routerLink="/pressure-room" class="action-row">
              <div>
                <div class="action-title" style="color:var(--cyan);">The Pressure Room (Groq AI)</div>
                <div class="action-sub">Voice STT + live AI grading out of 10</div>
              </div>
              <span class="action-arrow" style="color:var(--cyan);">→</span>
            </a>

            <a routerLink="/blitz" class="action-row">
              <div>
                <div class="action-title">Live Audience Blitz Quiz</div>
                <div class="action-sub">Host or join a real-time room with live leaderboard</div>
              </div>
              <span class="action-arrow">→</span>
            </a>
          </section>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .dash-grid {
      display: grid;
      grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
      gap: 20px;
      align-items: start;
    }
    .radar-layout {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 24px;
    }
    .domain-list {
      flex: 1;
      min-width: 190px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .action-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 13px 20px;
      text-decoration: none;
      color: var(--text);
      border-bottom: 1px solid var(--border);
      transition: background-color 120ms ease;
    }
    .action-row:last-child { border-bottom: none; }
    .action-row:hover { background: var(--bg-hover); }
    .action-title { font-size: 13.5px; font-weight: 600; }
    .action-sub { font-size: 12px; color: var(--muted); margin-top: 2px; }
    .action-arrow { color: var(--muted); font-weight: 600; }
    @media (max-width: 960px) {
      .dash-grid { grid-template-columns: 1fr; }
    }
  `],
})
export class DashboardComponent implements OnInit {
  readonly generatingPlan = signal<boolean>(false);
  readonly studyPlan = signal<{ summary: string; steps: string[]; generatedAt: string; source: string } | null>(null);
  readonly mentorFeedback = signal<{ score: number; note: string; mentorName: string } | null>(null);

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
    const maxR = 98;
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

  constructor(
    public readonly db: LocalDbService,
    private readonly fb: FirebaseService,
    private readonly groq: GroqSttService,
  ) {}

  async ngOnInit(): Promise<void> {
    const [saved, fbNote] = await Promise.all([
      this.fb.loadStudyPlan(),
      this.fb.loadMyLatestMentorFeedback(),
    ]);
    if (saved) this.studyPlan.set(saved);
    if (fbNote) this.mentorFeedback.set(fbNote);
  }

  async generateStudyPlan(): Promise<void> {
    this.generatingPlan.set(true);
    const weak = this.weakestTopics();
    const weakestNames = weak.map((w) => `${w.topic} (${w.score}%)`).join(', ');
    const today = new Date().toLocaleDateString();

    try {
      if (this.groq.hasApiKey()) {
        const modelsRes = await fetch('https://api.groq.com/openai/v1/models', {
          headers: { Authorization: `Bearer ${this.groq.apiKey().trim()}` },
        });
        const modelsJson = (await modelsRes.json()) as { data?: Array<{ id: string }> };
        const chatModel = (modelsJson.data || [])
          .map((m) => m.id)
          .find((id) => !/whisper|tts|playai|guard|safeguard|orpheus|compound/i.test(id));

        if (chatModel) {
          const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${this.groq.apiKey().trim()}`,
            },
            body: JSON.stringify({
              model: chatModel,
              temperature: 0.2,
              response_format: { type: 'json_object' },
              messages: [
                {
                  role: 'system',
                  content: 'Create a short, practical 3-step technical interview study plan in simple B2 English. Return JSON: {"summary":"1 sentence","steps":["step 1","step 2","step 3"]}.',
                },
                {
                  role: 'user',
                  content: `Candidate Readiness: ${this.db.readinessScore()}%. Weakest topics: ${weakestNames}.`,
                },
              ],
            }),
          });
          if (res.ok) {
            const json = (await res.json()) as any;
            const parsed = JSON.parse(json?.choices?.[0]?.message?.content || '{}');
            const plan = {
              summary: String(parsed.summary || `Focus on ${weak[0].topic} and ${weak[1].topic} this week.`),
              steps: Array.isArray(parsed.steps) ? parsed.steps.map(String).slice(0, 3) : [],
              generatedAt: today,
              source: 'Groq AI',
            };
            this.studyPlan.set(plan);
            await this.fb.saveStudyPlan(plan);
            return;
          }
        }
      }
    } catch {
      // Fallback to rule-based plan below
    } finally {
      this.generatingPlan.set(false);
    }

    const fallbackPlan = {
      summary: `Focus on ${weak[0].topic} (${weak[0].score}%) and ${weak[1].topic} (${weak[1].score}%) to push Readiness above 75%.`,
      steps: [
        `Review all ${weak[0].topic} cards in Flashcards until rated Easy twice.`,
        `Run a 3-minute Timed Quiz round to check core fundamentals.`,
        `Record a short answer on ${weak[0].topic} in The Pressure Room and review missed keywords.`,
      ],
      generatedAt: today,
      source: 'Aurora Planner',
    };
    this.studyPlan.set(fallbackPlan);
    await this.fb.saveStudyPlan(fallbackPlan);
  }

  topicScore(name: string): number {
    return this.db.topicScores().find((t) => t.topic === name)?.score ?? 0;
  }
}
