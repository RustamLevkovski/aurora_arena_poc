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
    <mat-sidenav-container class="soft-shell">
      <!-- 2020 Soft UI X-Ray / Architect Mode Drawer -->
      <mat-sidenav
        position="end"
        mode="over"
        [opened]="xray.isOpen()"
        (closedStart)="xray.isOpen.set(false)"
        class="xray-sidenav"
      >
        <div class="xray-header">
          <div>
            <div class="section-label">Architect Mode</div>
            <div class="xray-title">X-Ray</div>
          </div>
          <button (click)="xray.toggle()" class="neu-icon-btn" aria-label="Close X-Ray">✕</button>
        </div>

        <div class="xray-body">
          <button (click)="xray.flushCache()" class="flush-btn">Flush Cache</button>

          <div class="section-label" style="margin:18px 0 12px;">Live Request Waterfall</div>

          <div style="display:flex; flex-direction:column; gap:14px;">
            @for (ev of xray.events(); track ev.id + ev.timestamp) {
              <div class="xray-event-card" [class.alert-card]="ev.severity === 'alert'">
                <div class="mono" style="display:flex; justify-content:space-between; font-weight:700; gap:8px; font-size:12.5px;">
                  <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                    {{ ev.method }} {{ ev.path }}
                  </span>
                  <span
                    style="white-space:nowrap;"
                    [style.color]="ev.severity === 'alert' ? 'var(--coral)' : ev.severity === 'warning' ? 'var(--amber)' : 'var(--emerald)'"
                  >
                    {{ ev.badge }}
                  </span>
                </div>
                @if (ev.details) {
                  <div style="color:var(--muted); margin-top:4px; font-size:12px;">{{ ev.details }}</div>
                }
                <div class="mono" style="color:var(--muted); margin-top:6px; display:flex; justify-content:space-between; font-size:11px;">
                  <span>{{ ev.timestamp }} · {{ ev.status }}</span>
                  <span>id: {{ ev.id }}</span>
                </div>
              </div>
            } @empty {
              <div class="neu-in" style="padding:16px; font-size:12.5px; color:var(--muted);">
                Evaluate an answer in <strong style="color:var(--text);">Pressure Room</strong> or submit a <strong style="color:var(--text);">Timed Quiz</strong> to inspect live telemetry events.
              </div>
            }
          </div>
        </div>
      </mat-sidenav>

      <mat-sidenav-content class="soft-content">
        <div class="soft-layout">
          <!-- 2020 Collapsed Icon Sidebar -->
          <aside class="soft-sidebar">
            <div class="side-top">
              <a routerLink="/dashboard" class="brand-orb" title="Aurora Arena">
                <svg viewBox="0 0 36 36" width="24" height="24" fill="none">
                  <path d="M18 5L29 29H23.6L18 16.4L12.4 29H7L18 5Z" fill="#2CD3E1"/>
                  <path d="M11 23C14 20.8 22 20.8 25 23" stroke="#8C7CF0" stroke-width="2.6" stroke-linecap="round"/>
                </svg>
              </a>

              <nav class="side-nav">
                <a routerLink="/dashboard" routerLinkActive="active" class="side-icon" title="Dashboard">
                  <mat-icon>home</mat-icon>
                </a>
                <a routerLink="/roadmap" routerLinkActive="active" class="side-icon" title="Learning Roadmap">
                  <mat-icon>alt_route</mat-icon>
                </a>
                <a routerLink="/questions" routerLinkActive="active" class="side-icon" title="Question Bank">
                  <mat-icon>format_list_bulleted</mat-icon>
                </a>
                <a routerLink="/quiz" routerLinkActive="active" class="side-icon" title="Timed Quiz">
                  <mat-icon>timer</mat-icon>
                </a>
                <a routerLink="/pressure-room" routerLinkActive="active" class="side-icon" title="The Pressure Room">
                  <mat-icon>mic</mat-icon>
                </a>
                <a routerLink="/analytics" routerLinkActive="active" class="side-icon" title="Progress & Analytics">
                  <mat-icon>insights</mat-icon>
                </a>
                <a routerLink="/notes" routerLinkActive="active" class="side-icon" title="Personal Notes">
                  <mat-icon>sticky_note_2</mat-icon>
                </a>
                <a *appHasRole="['MENTOR', 'ADMIN']" routerLink="/admin" routerLinkActive="active" class="side-icon" title="Cohort & Firebase Admin">
                  <mat-icon>admin_panel_settings</mat-icon>
                </a>
              </nav>
            </div>

            <div class="side-bottom">
              <button (click)="xray.toggle()" class="side-icon" [class.active]="xray.isOpen()" title="X-Ray Mode">
                <mat-icon>monitor_heart</mat-icon>
              </button>
              <a routerLink="/auth" class="avatar-orb" [title]="(fb.firebaseUser()?.email || 'Sign In') + ' (' + fb.userRole() + ')'">
                {{ initials() }}
              </a>
            </div>
          </aside>

          <!-- Main Soft UI Workspace -->
          <div class="soft-main">
            <header class="soft-topbar">
              <div class="topbar-brand-mobile">
                <span class="section-label">Aurora Arena · Soft UI</span>
                @if (fb.isAuthenticated()) {
                  <span class="m3-pill m3-pill-primary" style="margin-left:10px;">Readiness {{ db.readinessScore() }}%</span>
                  <span class="m3-pill m3-pill-success" style="margin-left:8px;">{{ fb.userRole() }}</span>
                } @else {
                  <span class="m3-pill m3-pill-warning" style="margin-left:10px;">Not Signed In</span>
                }
              </div>

              <div class="topbar-actions">
                <button (click)="xray.toggle()" class="neu-pill-btn" [class.pressed]="xray.isOpen()">
                  <span class="dot" [class.live]="xray.isOpen() || xray.events().length > 0"></span>
                  <span>X-Ray</span>
                  @if (xray.events().length > 0) {
                    <span class="xray-badge">{{ xray.events().length }}</span>
                  }
                </button>
                @if (fb.isAuthenticated()) {
                  <a routerLink="/pressure-room" class="btn-ink" style="padding:8px 16px;">Practice Mode</a>
                } @else {
                  <a routerLink="/auth" class="btn-ink" style="padding:8px 16px;">Sign In</a>
                }
              </div>
            </header>

            <!-- Mobile Navigation Strip -->
            <nav class="mobile-strip">
              <a routerLink="/dashboard" routerLinkActive="pressed" class="neu-pill-btn">Dashboard</a>
              <a routerLink="/roadmap" routerLinkActive="pressed" class="neu-pill-btn">Roadmap</a>
              <a routerLink="/questions" routerLinkActive="pressed" class="neu-pill-btn">Questions</a>
              <a routerLink="/quiz" routerLinkActive="pressed" class="neu-pill-btn">Quiz</a>
              <a routerLink="/pressure-room" routerLinkActive="pressed" class="neu-pill-btn">Pressure</a>
              <a routerLink="/analytics" routerLinkActive="pressed" class="neu-pill-btn">Analytics</a>
              <a routerLink="/notes" routerLinkActive="pressed" class="neu-pill-btn">Notes</a>
              <a *appHasRole="['MENTOR', 'ADMIN']" routerLink="/admin" routerLinkActive="pressed" class="neu-pill-btn">Admin</a>
            </nav>

            <main>
              <router-outlet></router-outlet>
            </main>
          </div>
        </div>
      </mat-sidenav-content>
    </mat-sidenav-container>
  `,
  styles: [`
    .soft-shell, .soft-content {
      min-height: 100vh;
      background: var(--base);
    }
    .soft-layout {
      display: flex;
      min-height: 100vh;
    }
    .soft-sidebar {
      width: 86px;
      flex-shrink: 0;
      padding: 24px 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: space-between;
      position: sticky;
      top: 0;
      height: 100vh;
      box-sizing: border-box;
    }
    .side-top, .side-bottom, .side-nav {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 14px;
    }
    .side-top { gap: 28px; }
    .brand-orb {
      width: 48px;
      height: 48px;
      border-radius: 16px;
      background: var(--base);
      box-shadow: var(--shadow-out-sm);
      display: flex;
      align-items: center;
      justify-content: center;
      text-decoration: none;
    }
    .side-icon {
      width: 46px;
      height: 46px;
      border-radius: 14px;
      border: none;
      background: var(--base);
      color: var(--muted);
      display: flex;
      align-items: center;
      justify-content: center;
      text-decoration: none;
      cursor: pointer;
      transition: all 150ms ease;
    }
    .side-icon:hover {
      color: var(--text);
      box-shadow: var(--shadow-out-sm);
    }
    .side-icon.active {
      color: var(--cyan);
      box-shadow: var(--shadow-in);
    }
    .avatar-orb {
      width: 44px;
      height: 44px;
      border-radius: 50%;
      background: var(--base);
      box-shadow: var(--shadow-out-sm);
      color: var(--violet);
      font-size: 12px;
      font-weight: 800;
      display: flex;
      align-items: center;
      justify-content: center;
      text-decoration: none;
    }
    .soft-main {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
    }
    .soft-topbar {
      padding: 20px 32px 10px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .topbar-actions {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .neu-pill-btn {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      padding: 9px 15px;
      border-radius: 14px;
      border: none;
      background: var(--base);
      color: var(--text);
      box-shadow: var(--shadow-out-sm);
      font-size: 12.5px;
      font-weight: 700;
      text-decoration: none;
      cursor: pointer;
      white-space: nowrap;
    }
    .neu-pill-btn:hover { color: var(--cyan); }
    .neu-pill-btn.pressed {
      box-shadow: var(--shadow-in);
      color: var(--cyan);
    }
    .dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: var(--muted);
    }
    .dot.live { background: var(--emerald); }
    .xray-badge {
      background: var(--cyan);
      color: #0D1320;
      padding: 1px 6px;
      border-radius: 999px;
      font-size: 10.5px;
    }
    .mobile-strip {
      display: none;
      padding: 8px 20px 14px;
      gap: 10px;
      overflow-x: auto;
    }
    .xray-sidenav {
      width: 380px;
      max-width: 92vw;
      background: var(--base);
      box-shadow: -12px 0 30px rgba(0, 0, 0, 0.45);
      padding: 24px;
      box-sizing: border-box;
    }
    .xray-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 18px;
    }
    .xray-title {
      font-size: 22px;
      font-weight: 800;
      letter-spacing: -0.02em;
    }
    .neu-icon-btn {
      width: 40px;
      height: 40px;
      border-radius: 14px;
      border: none;
      background: var(--base);
      color: var(--text);
      box-shadow: var(--shadow-out-sm);
      cursor: pointer;
      font-weight: 700;
    }
    .flush-btn {
      width: 100%;
      padding: 12px;
      border-radius: 14px;
      border: none;
      background: var(--violet);
      color: #FFFFFF;
      font-weight: 700;
      font-size: 13px;
      box-shadow: 5px 5px 12px var(--lo), -4px -4px 10px var(--hi);
      cursor: pointer;
    }
    .xray-event-card {
      padding: 14px 16px;
      border-radius: 14px;
      background: var(--base);
      box-shadow: var(--shadow-out-sm);
    }
    .xray-event-card.alert-card {
      box-shadow: var(--shadow-out-sm), inset 3px 0 0 var(--coral);
    }
    @media (max-width: 820px) {
      .soft-sidebar { display: none; }
      .mobile-strip { display: flex; }
      .soft-topbar { padding: 16px 20px 8px; }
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
