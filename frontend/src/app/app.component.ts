import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSidenavModule } from '@angular/material/sidenav';
import { LocalDbService } from './services/local-db.service';
import { XrayService } from './services/xray.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatButtonModule,
    MatIconModule,
    MatSidenavModule,
  ],
  template: `
    <mat-sidenav-container class="notebook-shell-container">
      <!-- X-Ray / Architect Mode Slide-Over Drawer -->
      <mat-sidenav
        position="end"
        mode="over"
        [opened]="xray.isOpen()"
        (closedStart)="xray.isOpen.set(false)"
        class="xray-sidenav"
      >
        <div class="xray-header">
          <div style="display:flex; align-items:center; gap:8px;">
            <span class="status-dot active"></span>
            <strong style="font-size:14px;">X-Ray / Architect Mode</strong>
          </div>
          <div style="display:flex; align-items:center; gap:6px;">
            <button mat-stroked-button (click)="xray.flushCache()" style="height:30px; font-size:12px;">
              Flush Cache
            </button>
            <button mat-icon-button (click)="xray.toggle()">
              <mat-icon>close</mat-icon>
            </button>
          </div>
        </div>

        <div class="xray-body">
          <div class="section-label" style="margin-bottom:10px;">
            Live Request Waterfall (SSE Stream)
          </div>

          <div style="display:flex; flex-direction:column; gap:10px;">
            @for (ev of xray.events(); track ev.id + ev.timestamp) {
              <div class="xray-event-card" [class.alert-card]="ev.severity === 'alert'">
                <div class="mono" style="display:flex; justify-content:space-between; font-weight:600; gap:8px; font-size:12px;">
                  <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                    {{ ev.method }} {{ ev.path }}
                  </span>
                  <span
                    style="white-space:nowrap;"
                    [style.color]="ev.severity === 'alert' ? 'var(--error)' : ev.severity === 'warning' ? 'var(--warning)' : 'var(--success)'"
                  >
                    {{ ev.badge }}
                  </span>
                </div>
                @if (ev.details) {
                  <div style="color:var(--brown); margin-top:4px; font-size:12px;">{{ ev.details }}</div>
                }
                <div class="mono" style="color:var(--muted); margin-top:5px; display:flex; justify-content:space-between; font-size:11px;">
                  <span>{{ ev.timestamp }} · {{ ev.status }}</span>
                  <span>id: {{ ev.id }}</span>
                </div>
              </div>
            } @empty {
              <div class="sticky-note" style="padding:14px; font-size:12.5px;">
                Evaluate an answer in <strong>Practice Mode</strong> or submit a <strong>Timed Quiz</strong> to watch live telemetry events here.
              </div>
            }
          </div>
        </div>
      </mat-sidenav>

      <mat-sidenav-content class="bg-graph-paper">
        <div class="notebook-layout">
          <!-- Left Notebook Index Sidebar -->
          <aside class="notebook-sidebar">
            <div>
              <a routerLink="/dashboard" class="brand-block">
                <div class="brand-emblem">
                  <svg viewBox="0 0 36 36" width="22" height="22" fill="none">
                    <path d="M18 5L29 29H23.6L18 16.4L12.4 29H7L18 5Z" fill="#FFFDF7"/>
                    <path d="M11 23C14 20.8 22 20.8 25 23" stroke="#E8A477" stroke-width="2.4" stroke-linecap="round"/>
                  </svg>
                </div>
                <div>
                  <div class="brand-title">Aurora Arena</div>
                  <div class="font-hand brand-sub">Study Notebook · Angular</div>
                </div>
              </a>

              <nav class="sidebar-nav">
                <a routerLink="/dashboard" routerLinkActive="active" class="sidebar-tab">
                  <span>Dashboard</span>
                  <span class="font-hand tab-meta">Home</span>
                </a>
                <a routerLink="/roadmap" routerLinkActive="active" class="sidebar-tab">
                  <span>Learning Roadmap</span>
                  <span class="mono tab-meta">11</span>
                </a>
                <a routerLink="/questions" routerLinkActive="active" class="sidebar-tab">
                  <span>Interview Questions</span>
                  <span class="mono tab-meta">{{ db.questions().length }}</span>
                </a>
                <a routerLink="/pressure-room" routerLinkActive="active" class="sidebar-tab">
                  <span>Practice Mode</span>
                  <span class="ai-chip">AI</span>
                </a>
                <a routerLink="/quiz" routerLinkActive="active" class="sidebar-tab">
                  <span>Timed Quiz</span>
                  <span class="font-hand tab-meta">Test</span>
                </a>
                <a routerLink="/analytics" routerLinkActive="active" class="sidebar-tab">
                  <span>Progress &amp; Analytics</span>
                  <span class="mono tab-meta">{{ db.readinessScore() }}%</span>
                </a>
                <a routerLink="/notes" routerLinkActive="active" class="sidebar-tab">
                  <span>Personal Notes</span>
                  <span class="font-hand tab-meta">✎</span>
                </a>
                <div class="sidebar-divider"></div>
                <a routerLink="/auth" routerLinkActive="active" class="sidebar-tab">
                  <span>Profile &amp; Auth</span>
                  <span class="mono tab-meta">{{ db.currentUser().role }}</span>
                </a>
              </nav>
            </div>

            <div class="sidebar-sticky">
              <div class="sticky-note" style="padding:14px; transform:rotate(-1deg);">
                <div class="font-hand" style="font-size:16px; font-weight:700;">★ 9-Day Study Streak!</div>
                <div style="font-size:12px; color:#5C4E41; margin-top:4px; line-height:1.4;">
                  Readiness is <strong>{{ db.readinessScore() }}%</strong>. Complete 1 Practice Mode round to boost weak areas.
                </div>
              </div>
            </div>
          </aside>

          <!-- Main Desk Area -->
          <div class="notebook-main">
            <header class="notebook-topbar">
              <div class="topbar-left">
                <span class="font-hand" style="font-size:19px; color:var(--brown);">
                  Aurora Arena · Technical Interview Study Notebook
                </span>
              </div>
              <div class="topbar-right">
                <span class="readiness-pill">
                  <span class="status-dot active"></span>
                  Readiness: {{ db.readinessScore() }}%
                </span>
                <button (click)="xray.toggle()" class="xray-toggle-btn" [class.open]="xray.isOpen()">
                  <span class="status-dot" [class.active]="xray.isOpen() || xray.events().length > 0"></span>
                  <span>X-Ray</span>
                  @if (xray.events().length > 0) {
                    <span class="xray-count">{{ xray.events().length }}</span>
                  }
                </button>
                <a routerLink="/auth" class="avatar-chip" [title]="db.currentUser().email + ' (' + db.currentUser().role + ')'">
                  {{ initials() }}
                </a>
              </div>
            </header>

            <main class="notebook-content">
              <router-outlet></router-outlet>
            </main>
          </div>
        </div>
      </mat-sidenav-content>
    </mat-sidenav-container>
  `,
  styles: [`
    .notebook-shell-container {
      min-height: 100vh;
      background: var(--cream);
    }
    .notebook-layout {
      display: flex;
      min-height: 100vh;
    }
    .notebook-sidebar {
      width: 252px;
      flex-shrink: 0;
      background: #EFE9D8;
      border-right: 1.5px solid rgba(128, 107, 88, 0.32);
      padding: 20px 16px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 24px;
    }
    .brand-block {
      display: flex;
      align-items: center;
      gap: 11px;
      text-decoration: none;
      color: var(--charcoal);
      padding-bottom: 16px;
      margin-bottom: 16px;
      border-bottom: 1.5px dashed rgba(128, 107, 88, 0.35);
    }
    .brand-emblem {
      width: 38px;
      height: 38px;
      border-radius: 10px;
      background: var(--charcoal);
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .brand-title {
      font-weight: 800;
      font-size: 15.5px;
      line-height: 1.15;
    }
    .brand-sub {
      font-size: 14px;
      color: var(--brown);
      line-height: 1.1;
    }
    .sidebar-nav {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .sidebar-tab {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 9px 12px;
      border-radius: 9px;
      font-size: 13.5px;
      font-weight: 500;
      color: #5C4E41;
      text-decoration: none;
      border: 1.5px solid transparent;
      transition: all 140ms ease;
    }
    .sidebar-tab:hover {
      background: rgba(255, 253, 247, 0.65);
      color: var(--charcoal);
    }
    .sidebar-tab.active {
      background: var(--paper);
      color: var(--charcoal);
      font-weight: 700;
      border-color: rgba(128, 107, 88, 0.42);
      border-left: 5px solid var(--orange);
      box-shadow: 2px 2px 0 rgba(128, 107, 88, 0.12);
    }
    .tab-meta {
      font-size: 12px;
      color: var(--brown);
    }
    .ai-chip {
      padding: 1px 6px;
      border-radius: 5px;
      background: rgba(232, 164, 119, 0.42);
      font-size: 10.5px;
      font-weight: 700;
      color: var(--charcoal);
    }
    .sidebar-divider {
      margin: 10px 0;
      border-top: 1px dashed rgba(128, 107, 88, 0.3);
    }
    .notebook-main {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
    }
    .notebook-topbar {
      position: sticky;
      top: 0;
      z-index: 20;
      height: 58px;
      padding: 0 24px;
      background: rgba(255, 253, 247, 0.92);
      backdrop-filter: blur(8px);
      border-bottom: 1px solid rgba(128, 107, 88, 0.25);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .topbar-right {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .readiness-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 5px 12px;
      border-radius: 999px;
      background: rgba(168, 181, 160, 0.32);
      border: 1px solid rgba(128, 107, 88, 0.3);
      font-size: 12px;
      font-weight: 600;
    }
    .xray-toggle-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 12px;
      border-radius: 8px;
      border: 1.5px solid rgba(128, 107, 88, 0.45);
      background: var(--paper);
      color: var(--charcoal);
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .xray-toggle-btn:hover, .xray-toggle-btn.open {
      background: var(--yellow);
      border-color: var(--charcoal);
    }
    .xray-count {
      background: var(--charcoal);
      color: var(--paper);
      font-size: 10.5px;
      padding: 1px 6px;
      border-radius: 999px;
    }
    .status-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: var(--brown);
      display: inline-block;
    }
    .status-dot.active {
      background: #4F6B46;
    }
    .avatar-chip {
      width: 34px;
      height: 34px;
      border-radius: 50%;
      background: var(--blue);
      color: var(--charcoal);
      border: 1.5px solid var(--brown);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 12px;
      font-weight: 700;
      text-decoration: none;
    }
    .notebook-content {
      flex: 1;
    }
    .xray-sidenav {
      width: 390px;
      max-width: 92vw;
      background: var(--paper);
      border-left: 1.5px solid rgba(128, 107, 88, 0.35);
    }
    .xray-header {
      padding: 14px 16px;
      border-bottom: 1px dashed rgba(128, 107, 88, 0.35);
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .xray-body {
      padding: 16px;
    }
    .xray-event-card {
      padding: 11px 13px;
      border-radius: 10px;
      border: 1px solid rgba(128, 107, 88, 0.32);
      background: var(--cream);
    }
    .xray-event-card.alert-card {
      border-color: var(--error);
      background: var(--error-soft);
    }
    @media (max-width: 960px) {
      .notebook-layout {
        flex-direction: column;
      }
      .notebook-sidebar {
        width: auto;
        border-right: none;
        border-bottom: 1.5px solid rgba(128, 107, 88, 0.32);
      }
      .sidebar-nav {
        flex-direction: row;
        flex-wrap: wrap;
      }
      .sidebar-sticky, .sidebar-divider {
        display: none;
      }
    }
  `],
})
export class AppComponent {
  constructor(
    public readonly db: LocalDbService,
    public readonly xray: XrayService,
  ) {}

  initials(): string {
    const parts = (this.db.currentUser().name || 'AK').trim().split(/\s+/);
    return parts.slice(0, 2).map((p) => p[0]?.toUpperCase() || '').join('') || 'AK';
  }
}
