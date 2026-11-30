import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';

interface RoadmapModule {
  num: string;
  name: string;
  status: 'Completed' | 'In Progress' | 'Up Next';
  pct: number;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  questions: number;
  hours: string;
  color: string;
}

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
          <span class="m3-pill m3-pill-success">✓ Completed (4)</span>
          <span class="m3-pill m3-pill-error">✎ In Progress (4)</span>
          <span class="m3-pill m3-pill-primary">○ Up Next (3)</span>
        </div>
      </div>

      <div class="roadmap-grid">
        @for (m of modules; track m.num) {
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
      padding: 3px 8px;
      border-radius: 2px;
      font-size: 10.5px;
      font-weight: 700;
      text-transform: uppercase;
      color: #06101B;
    }
    .card-footer {
      padding-top: 12px;
      border-top: 1px solid var(--border);
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 12px;
      color: var(--muted);
    }
  `],
})
export class RoadmapComponent {
  readonly modules: RoadmapModule[] = [
    { num: '01', name: 'JavaScript Core', status: 'Completed', pct: 100, difficulty: 'Medium', questions: 18, hours: '4h', color: '#00B894' },
    { num: '02', name: 'TypeScript', status: 'Completed', pct: 100, difficulty: 'Medium', questions: 12, hours: '3h', color: '#00B894' },
    { num: '03', name: 'Browser APIs', status: 'Completed', pct: 90, difficulty: 'Easy', questions: 10, hours: '2h', color: '#00B894' },
    { num: '04', name: 'Angular', status: 'In Progress', pct: 75, difficulty: 'Hard', questions: 20, hours: '6h', color: '#00B4D8' },
    { num: '05', name: 'RxJS', status: 'In Progress', pct: 60, difficulty: 'Hard', questions: 14, hours: '4.5h', color: '#00B4D8' },
    { num: '06', name: 'HTML & CSS', status: 'Completed', pct: 100, difficulty: 'Easy', questions: 8, hours: '1.5h', color: '#00B894' },
    { num: '07', name: 'Web Performance', status: 'In Progress', pct: 45, difficulty: 'Medium', questions: 10, hours: '3h', color: '#F39C12' },
    { num: '08', name: 'Software Architecture', status: 'Up Next', pct: 20, difficulty: 'Hard', questions: 12, hours: '5h', color: '#6C5CE7' },
    { num: '09', name: 'Design Patterns', status: 'Up Next', pct: 15, difficulty: 'Medium', questions: 9, hours: '3h', color: '#6C5CE7' },
    { num: '10', name: 'Testing', status: 'Up Next', pct: 30, difficulty: 'Medium', questions: 10, hours: '2.5h', color: '#6C5CE7' },
    { num: '11', name: 'Problem Solving', status: 'In Progress', pct: 55, difficulty: 'Hard', questions: 15, hours: '5h', color: '#F39C12' },
  ];
}
