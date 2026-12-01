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
          <h1>Learning Roadmap</h1>
          <p class="subtitle">11 core engineering tracks · Progress updates automatically from your practice sessions</p>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <span class="m3-pill m3-pill-success">Completed: {{ completedCount() }}</span>
          <span class="m3-pill m3-pill-primary">In Progress: {{ inProgressCount() }}</span>
          <span class="m3-pill m3-pill-neutral">Not Started: {{ notStartedCount() }}</span>
        </div>
      </div>

      <div class="saas-table-wrap">
        <table class="saas-table">
          <thead>
            <tr>
              <th style="width:56px;">#</th>
              <th>Module</th>
              <th>Domain</th>
              <th>Difficulty</th>
              <th>Scope</th>
              <th style="min-width:170px;">Progress</th>
              <th>Status</th>
              <th style="text-align:right;">Action</th>
            </tr>
          </thead>
          <tbody>
            @for (m of modules(); track m.num) {
              <tr>
                <td class="mono" style="color:var(--muted);">{{ m.num }}</td>
                <td style="font-weight:600; color:var(--text-strong);">{{ m.name }}</td>
                <td style="color:var(--muted);">{{ m.topicKey }}</td>
                <td>
                  <span class="m3-pill" [class]="m.difficulty === 'Hard' ? 'm3-pill-warning' : 'm3-pill-neutral'">
                    {{ m.difficulty }}
                  </span>
                </td>
                <td style="color:var(--muted); white-space:nowrap;">{{ m.questions }} Q · ~{{ m.hours }}</td>
                <td>
                  <div style="display:flex; align-items:center; gap:10px;">
                    <div class="sketch-track" style="flex:1;">
                      <div [style.width.%]="m.pct" [style.background]="m.color"></div>
                    </div>
                    <span class="mono" style="font-size:12px; width:34px; text-align:right; color:var(--muted);">{{ m.pct }}%</span>
                  </div>
                </td>
                <td>
                  <span
                    class="m3-pill"
                    [class]="m.status === 'Completed' ? 'm3-pill-success' : m.status === 'In Progress' ? 'm3-pill-primary' : 'm3-pill-neutral'"
                  >
                    {{ m.status }}
                  </span>
                </td>
                <td style="text-align:right;">
                  <a routerLink="/questions" class="btn-secondary" style="height:28px; padding:0 10px; font-size:12px;">
                    Study
                  </a>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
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
