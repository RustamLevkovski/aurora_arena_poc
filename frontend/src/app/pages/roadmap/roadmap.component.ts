import { Component, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { LocalDbService } from '../../services/local-db.service';

interface RoadmapModule {
  num: string;
  name: string;
  topicKey: string;
  status: 'Completed' | 'In Progress' | 'Not Started';
  pct: number;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  questions: number;
  hours: string;
  color: string;
}

const BASE_MODULES: Array<Omit<RoadmapModule, 'status' | 'pct' | 'color'>> = [
  { num: '01', name: 'JavaScript Core', topicKey: 'JS Core', difficulty: 'Medium', questions: 18, hours: '4h' },
  { num: '02', name: 'TypeScript', topicKey: 'JS Core', difficulty: 'Medium', questions: 12, hours: '3h' },
  { num: '03', name: 'Browser APIs', topicKey: 'Frontend', difficulty: 'Easy', questions: 10, hours: '2h' },
  { num: '04', name: 'Angular', topicKey: 'Frontend', difficulty: 'Hard', questions: 20, hours: '6h' },
  { num: '05', name: 'RxJS', topicKey: 'Frontend', difficulty: 'Hard', questions: 14, hours: '4.5h' },
  { num: '06', name: 'NestJS & Backend', topicKey: 'Backend', difficulty: 'Medium', questions: 16, hours: '4h' },
  { num: '07', name: 'PostgreSQL & Redis', topicKey: 'Databases', difficulty: 'Hard', questions: 12, hours: '3.5h' },
  { num: '08', name: 'Security & Auth (JWT/CSRF)', topicKey: 'Security', difficulty: 'Hard', questions: 12, hours: '4h' },
  { num: '09', name: 'Software Architecture', topicKey: 'Backend', difficulty: 'Hard', questions: 12, hours: '5h' },
  { num: '10', name: 'Testing & Quality', topicKey: 'Frontend', difficulty: 'Medium', questions: 10, hours: '2.5h' },
  { num: '11', name: 'Problem Solving', topicKey: 'JS Core', difficulty: 'Hard', questions: 15, hours: '5h' },
];

@Component({
  selector: 'app-roadmap',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <div class="font-hand" style="font-size:18px; color:var(--brown);">Study Path · 11 Core Engineering Tracks</div>
          <h1>Learning Roadmap</h1>
        </div>
        <div style="display:flex; flex-wrap:wrap; gap:8px;">
          <span class="m3-pill m3-pill-success">✓ Completed ({{ completedCount() }})</span>
          <span class="m3-pill m3-pill-primary">✎ In Progress ({{ inProgressCount() }})</span>
          <span class="m3-pill m3-pill-warning">○ Not Started ({{ notStartedCount() }})</span>
        </div>
      </div>

      <div class="roadmap-grid">
        @for (m of modules(); track m.num) {
          <div class="paper-card roadmap-card">
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
              <div>
                <div class="font-hand" style="font-size:15px; color:var(--brown);">Module {{ m.num }}</div>
                <h3 style="margin:2px 0 0; font-size:16px; font-weight:700;">{{ m.name }}</h3>
              </div>
              <span class="status-tag" [style.background]="m.color">{{ m.status }}</span>
            </div>

            <div style="margin:14px 0;">
              <div style="display:flex; justify-content:space-between; font-size:12px; color:var(--brown); margin-bottom:5px;">
                <span>Progress</span>
                <strong style="color:var(--charcoal);">{{ m.pct }}%</strong>
              </div>
              <div class="sketch-track">
                <div [style.width.%]="m.pct" [style.background]="m.color" style="height:100%;"></div>
              </div>
            </div>

            <div class="card-footer">
              <span>{{ m.questions }} questions · ~{{ m.hours }}</span>
              <div style="display:flex; align-items:center; gap:8px;">
                <strong style="color:var(--charcoal);">{{ m.difficulty }}</strong>
                <a routerLink="/questions" class="btn-paper" style="padding:4px 10px; font-size:11.5px;">Study →</a>
              </div>
            </div>
          </div>
        }
      </div>
    </div>
  `,
  styles: [`
    .roadmap-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
      gap: 18px;
    }
    .roadmap-card {
      padding: 20px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    .status-tag {
      padding: 4px 10px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 700;
      color: #0D1320;
    }
    .card-footer {
      padding-top: 14px;
      border-top: 1px solid rgba(135, 145, 168, 0.14);
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 12px;
      color: var(--muted);
    }
  `],
})
export class RoadmapComponent {
  readonly modules = computed<RoadmapModule[]>(() => {
    const scoreMap = new Map(this.db.topicScores().map((t) => [t.topic, t.score]));
    return BASE_MODULES.map((m) => {
      const pct = scoreMap.get(m.topicKey) ?? 0;
      const status: RoadmapModule['status'] =
        pct >= 80 ? 'Completed' : pct > 0 ? 'In Progress' : 'Not Started';
      const color =
        status === 'Completed' ? '#34D399' : status === 'In Progress' ? '#2CD3E1' : '#8C7CF0';
      return { ...m, pct, status, color };
    });
  });

  readonly completedCount = computed(() => this.modules().filter((m) => m.status === 'Completed').length);
  readonly inProgressCount = computed(() => this.modules().filter((m) => m.status === 'In Progress').length);
  readonly notStartedCount = computed(() => this.modules().filter((m) => m.status === 'Not Started').length);

  constructor(private readonly db: LocalDbService) {}
}
