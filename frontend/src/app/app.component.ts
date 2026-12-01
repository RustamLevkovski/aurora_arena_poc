import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSidenavModule } from '@angular/material/sidenav';
import { LocalDbService } from './services/local-db.service';
import { XrayService } from './services/xray.service';
import { FirebaseService } from './services/firebase.service';
import { HasRoleDirective } from './directives/has-role.directive';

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
    HasRoleDirective,
  ],
  template: `
    <mat-sidenav-container class="app-shell">
      <!-- X-Ray / Telemetry Inspector Drawer -->
      <mat-sidenav
        position="end"
        mode="over"
        [opened]="xray.isOpen()"
        (closedStart)="xray.isOpen.set(false)"
        class="xray-drawer"
      >
        <div class="xray-header">
          <div>
            <div class="section-label">Inspector</div>
            <div class="xray-title">X-Ray Telemetry</div>
          </div>
          <button (click)="xray.toggle()" class="icon-close-btn" aria-label="Close X-Ray">
            <mat-icon>close</mat-icon>
          </button>
        </div>

        <div class="xray-body">
          <button (click)="xray.flushCache()" class="btn-secondary" style="width:100%;">
            Clear Event Log
          </button>

          <div class="section-label" style="margin:18px 0 10px;">Request Waterfall</div>

          <div class="xray-list">
            @for (ev of xray.events(); track ev.id + ev.timestamp) {
              <div class="xray-item" [class.is-alert]="ev.severity === 'alert'">
                <div class="mono xray-row-top">
                  <span class="xray-path">{{ ev.method }} {{ ev.path }}</span>
                  <span
                    class="xray-status"
                    [style.color]="ev.severity === 'alert' ? 'var(--coral)' : ev.severity === 'warning' ? 'var(--amber)' : 'var(--emerald)'"
                  >
                    {{ ev.badge }}
                  </span>
                </div>
                @if (ev.details) {
                  <div class="xray-details">{{ ev.details }}</div>
                }
                <div class="mono xray-meta">
                  <span>{{ ev.timestamp }} · {{ ev.status }}</span>
                  <span>{{ ev.id }}</span>
                </div>
              </div>
            } @empty {
              <div class="saas-inset" style="padding:14px; font-size:12.5px; color:var(--muted);">
                Run an evaluation in <strong style="color:var(--text);">Pressure Room</strong> or submit a <strong style="color:var(--text);">Timed Quiz</strong> to inspect live API &amp; Firebase telemetry.
              </div>
            }
          </div>
        </div>
      </mat-sidenav>

      <mat-sidenav-content class="app-content">
        <div class="workspace-frame">
          <!-- 2020-Era Structured Desktop Sidebar -->
          <aside class="sidebar">
            <div class="sidebar-brand">
              <a routerLink="/dashboard" class="brand-link">
                <span class="brand-mark">
                  <svg viewBox="0 0 36 36" width="20" height="20" fill="none">
                    <path d="M18 5L29 29H23.6L18 16.4L12.4 29H7L18 5Z" fill="#2CD3E1"/>
                    <path d="M11 23C14 20.8 22 20.8 25 23" stroke="#8C7CF0" stroke-width="2.6" stroke-linecap="round"/>
                  </svg>
                </span>
                <span class="brand-text">
                  <strong>Aurora Arena</strong>
                  <span>Interview Prep</span>
                </span>
              </a>
            </div>

            <nav class="sidebar-nav" aria-label="Main navigation">
              <div class="nav-group">
                <div class="nav-group-label">Overview</div>
                <a routerLink="/dashboard" routerLinkActive="active" class="nav-item">
                  <mat-icon>dashboard</mat-icon>
                  <span>Dashboard</span>
                </a>
                <a routerLink="/roadmap" routerLinkActive="active" class="nav-item">
                  <mat-icon>alt_route</mat-icon>
                  <span>Learning Roadmap</span>
                </a>
                <a routerLink="/analytics" routerLinkActive="active" class="nav-item">
                  <mat-icon>insights</mat-icon>
                  <span>Analytics</span>
                </a>
              </div>

              <div class="nav-group">
                <div class="nav-group-label">Practice</div>
                <a routerLink="/flashcards" routerLinkActive="active" class="nav-item">
                  <mat-icon>style</mat-icon>
                  <span>Flashcards</span>
                </a>
                <a routerLink="/questions" routerLinkActive="active" class="nav-item">
                  <mat-icon>format_list_bulleted</mat-icon>
                  <span>Question Bank</span>
                </a>
                <a routerLink="/quiz" routerLinkActive="active" class="nav-item">
                  <mat-icon>timer</mat-icon>
                  <span>Timed Quiz</span>
                </a>
                <a routerLink="/pressure-room" routerLinkActive="active" class="nav-item">
                  <mat-icon>mic</mat-icon>
                  <span>Pressure Room</span>
                </a>
                <a routerLink="/blitz" routerLinkActive="active" class="nav-item">
                  <mat-icon>bolt</mat-icon>
                  <span>Live Blitz Quiz</span>
                </a>
                <a routerLink="/notes" routerLinkActive="active" class="nav-item">
                  <mat-icon>description</mat-icon>
                  <span>Personal Notes</span>
                </a>
              </div>

              <div class="nav-group" *appHasRole="['MENTOR', 'ADMIN']">
                <div class="nav-group-label">Administration</div>
                <a routerLink="/admin" routerLinkActive="active" class="nav-item">
                  <mat-icon>admin_panel_settings</mat-icon>
                  <span>Cohort &amp; Admin</span>
                </a>
              </div>
            </nav>

            <div class="sidebar-footer">
              <a routerLink="/auth" routerLinkActive="active" class="user-card">
                <span class="user-avatar">{{ initials() }}</span>
                <span class="user-meta">
                  <span class="user-name">{{ fb.firebaseUser()?.displayName || fb.firebaseUser()?.email || 'Sign In' }}</span>
                  <span class="user-role">{{ fb.isAuthenticated() ? fb.userRole() : 'Guest' }}</span>
                </span>
              </a>
            </div>
          </aside>

          <!-- Main Application Column -->
          <div class="main-column">
            <header class="topbar">
              <div class="topbar-left">
                <a routerLink="/dashboard" class="mobile-brand">Aurora Arena</a>
                @if (fb.isAuthenticated()) {
                  <span class="topbar-stat">
                    Readiness
                    <strong>{{ db.hasAnyProgress() ? db.readinessScore() + '%' : '—' }}</strong>
                  </span>
                  <span class="topbar-divider"></span>
                  <span class="m3-pill m3-pill-neutral">{{ fb.userRole() }}</span>
                } @else {
                  <span class="m3-pill m3-pill-warning">Signed Out</span>
                }
              </div>

              <div class="topbar-right">
                <button (click)="xray.toggle()" class="btn-ghost" [class.xray-active]="xray.isOpen()">
                  <span class="status-dot" [class.live]="xray.isOpen() || xray.events().length > 0"></span>
                  <span>X-Ray</span>
                  @if (xray.events().length > 0) {
                    <span class="count-chip">{{ xray.events().length }}</span>
                  }
                </button>
                @if (fb.isAuthenticated()) {
                  <a routerLink="/pressure-room" class="btn-primary">Start Practice</a>
                } @else {
                  <a routerLink="/auth" class="btn-primary">Sign In</a>
                }
              </div>
            </header>

            <!-- Tablet / Mobile Navigation Bar -->
            <nav class="mobile-nav" aria-label="Mobile navigation">
              <a routerLink="/dashboard" routerLinkActive="active" class="mobile-nav-link">Dashboard</a>
              <a routerLink="/roadmap" routerLinkActive="active" class="mobile-nav-link">Roadmap</a>
              <a routerLink="/flashcards" routerLinkActive="active" class="mobile-nav-link">Flashcards</a>
              <a routerLink="/questions" routerLinkActive="active" class="mobile-nav-link">Questions</a>
              <a routerLink="/quiz" routerLinkActive="active" class="mobile-nav-link">Quiz</a>
              <a routerLink="/pressure-room" routerLinkActive="active" class="mobile-nav-link">Pressure</a>
              <a routerLink="/blitz" routerLinkActive="active" class="mobile-nav-link">Blitz</a>
              <a routerLink="/analytics" routerLinkActive="active" class="mobile-nav-link">Analytics</a>
              <a routerLink="/notes" routerLinkActive="active" class="mobile-nav-link">Notes</a>
              <a *appHasRole="['MENTOR', 'ADMIN']" routerLink="/admin" routerLinkActive="active" class="mobile-nav-link">Admin</a>
              <a routerLink="/auth" routerLinkActive="active" class="mobile-nav-link">Account</a>
            </nav>

            <main class="main-outlet">
              <router-outlet></router-outlet>
            </main>
          </div>
        </div>
      </mat-sidenav-content>
    </mat-sidenav-container>
  `,
  styles: [`
    .app-shell, .app-content {
      min-height: 100vh;
      background: var(--bg-canvas);
    }
    .workspace-frame {
      display: flex;
      min-height: 100vh;
    }

    /* Sidebar */
    .sidebar {
      width: 232px;
      flex-shrink: 0;
      background: var(--bg-sidebar);
      border-right: 1px solid var(--border);
      display: flex;
      flex-direction: column;
      position: sticky;
      top: 0;
      height: 100vh;
    }
    .sidebar-brand {
      height: 54px;
      padding: 0 16px;
      border-bottom: 1px solid var(--border);
      display: flex;
      align-items: center;
    }
    .brand-link {
      display: flex;
      align-items: center;
      gap: 10px;
      text-decoration: none;
      color: var(--text-strong);
    }
    .brand-mark {
      width: 30px;
      height: 30px;
      border-radius: 6px;
      background: var(--bg-surface);
      border: 1px solid var(--border-strong);
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .brand-text {
      display: flex;
      flex-direction: column;
      line-height: 1.15;
    }
    .brand-text strong {
      font-size: 13.5px;
      font-weight: 700;
      letter-spacing: -0.01em;
    }
    .brand-text span {
      font-size: 11px;
      color: var(--muted);
    }

    .sidebar-nav {
      flex: 1;
      padding: 14px 10px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 18px;
    }
    .nav-group {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .nav-group-label {
      padding: 0 10px 6px;
      font-size: 10.5px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: var(--muted);
    }
    .nav-item {
      display: flex;
      align-items: center;
      gap: 10px;
      height: 34px;
      padding: 0 10px;
      border-radius: 6px;
      color: var(--muted);
      text-decoration: none;
      font-size: 13px;
      font-weight: 500;
      transition: background-color 120ms ease, color 120ms ease;
    }
    .nav-item mat-icon {
      font-size: 18px;
      width: 18px;
      height: 18px;
    }
    .nav-item:hover {
      background: var(--bg-hover);
      color: var(--text);
    }
    .nav-item.active {
      background: var(--primary-soft);
      color: var(--cyan);
      font-weight: 600;
    }

    .sidebar-footer {
      padding: 10px;
      border-top: 1px solid var(--border);
    }
    .user-card {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px;
      border-radius: 6px;
      text-decoration: none;
      color: var(--text);
      transition: background-color 120ms ease;
    }
    .user-card:hover,
    .user-card.active {
      background: var(--bg-hover);
    }
    .user-avatar {
      width: 30px;
      height: 30px;
      border-radius: 6px;
      background: var(--bg-surface-2);
      border: 1px solid var(--border-strong);
      color: var(--cyan);
      font-size: 11.5px;
      font-weight: 700;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .user-meta {
      min-width: 0;
      display: flex;
      flex-direction: column;
      line-height: 1.25;
    }
    .user-name {
      font-size: 12.5px;
      font-weight: 600;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .user-role {
      font-size: 11px;
      color: var(--muted);
    }

    /* Main Column & Topbar */
    .main-column {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
    }
    .topbar {
      height: 54px;
      padding: 0 32px;
      border-bottom: 1px solid var(--border);
      background: var(--bg-canvas);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      position: sticky;
      top: 0;
      z-index: 10;
    }
    .topbar-left,
    .topbar-right {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .mobile-brand {
      display: none;
      font-size: 14px;
      font-weight: 700;
      color: var(--text-strong);
      text-decoration: none;
      margin-right: 6px;
    }
    .topbar-stat {
      font-size: 12.5px;
      color: var(--muted);
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .topbar-stat strong {
      color: var(--text-strong);
      font-weight: 700;
    }
    .topbar-divider {
      width: 1px;
      height: 16px;
      background: var(--border);
    }
    .status-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: var(--muted);
    }
    .status-dot.live {
      background: var(--emerald);
    }
    .xray-active {
      background: var(--bg-hover);
      color: var(--text-strong);
    }
    .count-chip {
      background: var(--bg-surface-2);
      border: 1px solid var(--border-strong);
      color: var(--text);
      padding: 0 6px;
      border-radius: 4px;
      font-size: 11px;
      line-height: 1.5;
    }

    /* Mobile Navigation */
    .mobile-nav {
      display: none;
      padding: 8px 16px;
      gap: 4px;
      overflow-x: auto;
      border-bottom: 1px solid var(--border);
      background: var(--bg-sidebar);
    }
    .mobile-nav-link {
      padding: 5px 10px;
      border-radius: 5px;
      font-size: 12.5px;
      font-weight: 600;
      color: var(--muted);
      text-decoration: none;
      white-space: nowrap;
    }
    .mobile-nav-link.active {
      background: var(--primary-soft);
      color: var(--cyan);
    }

    /* X-Ray Inspector Drawer */
    .xray-drawer {
      width: 380px;
      max-width: 92vw;
      background: var(--bg-sidebar);
      border-left: 1px solid var(--border-strong);
      padding: 20px;
    }
    .xray-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding-bottom: 14px;
      margin-bottom: 16px;
      border-bottom: 1px solid var(--border);
    }
    .xray-title {
      font-size: 16px;
      font-weight: 700;
      color: var(--text-strong);
      margin-top: 2px;
    }
    .icon-close-btn {
      width: 30px;
      height: 30px;
      border-radius: 6px;
      border: 1px solid var(--border);
      background: transparent;
      color: var(--muted);
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
    }
    .icon-close-btn:hover {
      background: var(--bg-hover);
      color: var(--text);
    }
    .icon-close-btn mat-icon {
      font-size: 18px;
      width: 18px;
      height: 18px;
    }
    .xray-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .xray-item {
      padding: 10px 12px;
      border-radius: 6px;
      background: var(--bg-surface);
      border: 1px solid var(--border);
    }
    .xray-item.is-alert {
      border-left: 3px solid var(--coral);
    }
    .xray-row-top {
      display: flex;
      justify-content: space-between;
      gap: 8px;
      font-size: 12px;
      font-weight: 600;
    }
    .xray-path {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      color: var(--text-strong);
    }
    .xray-status {
      white-space: nowrap;
    }
    .xray-details {
      color: var(--muted);
      margin-top: 4px;
      font-size: 12px;
    }
    .xray-meta {
      color: var(--muted);
      margin-top: 6px;
      display: flex;
      justify-content: space-between;
      font-size: 11px;
    }

    @media (max-width: 860px) {
      .sidebar { display: none; }
      .mobile-nav { display: flex; }
      .mobile-brand { display: inline; }
      .topbar { padding: 0 16px; }
    }
  `],
})
export class AppComponent {
  constructor(
    public readonly db: LocalDbService,
    public readonly xray: XrayService,
    public readonly fb: FirebaseService,
  ) {}

  initials(): string {
    const fbUser = this.fb.firebaseUser();
    const label = fbUser?.displayName || fbUser?.email || (fbUser ? 'AU' : 'IN');
    const parts = label.trim().split(/[\s@._-]+/).filter(Boolean);
    return parts.slice(0, 2).map((p) => p[0]?.toUpperCase() || '').join('') || 'AU';
  }
}
