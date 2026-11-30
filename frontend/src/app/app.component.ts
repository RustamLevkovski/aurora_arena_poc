import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatToolbarModule } from '@angular/material/toolbar';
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
    MatToolbarModule,
    MatButtonModule,
    MatIconModule,
    MatSidenavModule,
  ],
  template: `
    <mat-sidenav-container style="min-height: 100vh; background: var(--bg);">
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
              <div
                class="xray-event-card"
                [class.alert-card]="ev.severity === 'alert'"
              >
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
                  <div style="color:#475569; margin-top:4px; font-size:12px;">{{ ev.details }}</div>
                }
                <div class="mono" style="color:var(--muted); margin-top:5px; display:flex; justify-content:space-between; font-size:11px;">
                  <span>{{ ev.timestamp }} · {{ ev.status }}</span>
                  <span>id: {{ ev.id }}</span>
                </div>
              </div>
            } @empty {
              <div style="color:var(--muted); font-size:12px; padding:14px; border:1px dashed var(--border); border-radius:12px; background:var(--surface-subtle);">
                Evaluate an answer in <strong>The Pressure Room</strong> or submit a <strong>Timed Quiz</strong> to watch live NestJS telemetry here.
              </div>
            }
          </div>
        </div>
      </mat-sidenav>

      <mat-sidenav-content style="background: var(--bg);">
        <!-- Material 3 Clean Surface Top App Bar -->
        <header class="m3-topbar">
          <div class="topbar-left">
            <a routerLink="/dashboard" class="brand-link">
              <div class="brand-logo">A</div>
              <div class="brand-text">
                <div class="brand-title">Aurora Arena</div>
                <div class="brand-sub">Material 3 · Angular</div>
              </div>
            </a>

            <nav class="nav-pills">
              <a routerLink="/auth" routerLinkActive="active" class="nav-pill">1. Auth</a>
              <a routerLink="/dashboard" routerLinkActive="active" class="nav-pill">2. Dashboard</a>
              <a routerLink="/questions" routerLinkActive="active" class="nav-pill">3. Questions</a>
              <a routerLink="/quiz" routerLinkActive="active" class="nav-pill">4. Timed Quiz</a>
              <a routerLink="/pressure-room" routerLinkActive="active" class="nav-pill">5. Pressure Room</a>
            </nav>
          </div>

          <div class="topbar-right">
            <button (click)="xray.toggle()" class="xray-toggle-btn" [class.open]="xray.isOpen()">
              <span class="status-dot" [class.active]="xray.isOpen() || xray.events().length > 0"></span>
              <span>X-Ray Mode</span>
              @if (xray.events().length > 0) {
                <span class="xray-count">{{ xray.events().length }}</span>
              }
            </button>

            <a routerLink="/auth" class="avatar-chip" [title]="db.currentUser().email + ' (' + db.currentUser().role + ')'">
              {{ initials() }}
            </a>
          </div>
        </header>

        <router-outlet></router-outlet>
      </mat-sidenav-content>
    </mat-sidenav-container>
  `,
  styles: [`
    .m3-topbar {
      position: sticky;
      top: 0;
      z-index: 30;
      height: 64px;
      padding: 0 24px;
      background: var(--surface);
      border-bottom: 1px solid var(--border);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
    }
    .topbar-left {
      display: flex;
      align-items: center;
      gap: 20px;
      min-width: 0;
    }
    .brand-link {
      display: flex;
      align-items: center;
      gap: 10px;
      text-decoration: none;
      color: var(--text);
      flex-shrink: 0;
    }
    .brand-logo {
      width: 36px;
      height: 36px;
      border-radius: 12px;
      background: var(--primary);
      color: #ffffff;
      font-weight: 700;
      font-size: 15px;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .brand-title {
      font-weight: 600;
      font-size: 14px;
      line-height: 1.2;
    }
    .brand-sub {
      font-size: 11.5px;
      color: var(--muted);
    }
    .nav-pills {
      display: flex;
      align-items: center;
      gap: 4px;
      overflow-x: auto;
    }
    .nav-pill {
      padding: 7px 14px;
      border-radius: 9999px;
      font-size: 12.5px;
      font-weight: 500;
      color: var(--muted);
      text-decoration: none;
      white-space: nowrap;
      transition: background 150ms ease, color 150ms ease;
    }
    .nav-pill:hover {
      background: rgba(15, 23, 42, 0.05);
      color: var(--text);
    }
    .nav-pill.active {
      background: var(--primary-soft);
      color: var(--primary);
      font-weight: 600;
    }
    .topbar-right {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-shrink: 0;
    }
    .xray-toggle-btn {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      padding: 7px 14px;
      border-radius: 9999px;
      border: 1px solid var(--border);
      background: var(--surface);
      color: var(--text);
      font-size: 12.5px;
      font-weight: 500;
      cursor: pointer;
      transition: border-color 150ms ease, background 150ms ease;
    }
    .xray-toggle-btn:hover, .xray-toggle-btn.open {
      border-color: var(--primary);
      background: var(--primary-soft);
      color: var(--primary);
    }
    .xray-count {
      background: var(--primary);
      color: #fff;
      font-size: 11px;
      padding: 1px 6px;
      border-radius: 9999px;
      font-weight: 600;
    }
    .status-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: var(--muted);
      display: inline-block;
    }
    .status-dot.active {
      background: var(--success);
    }
    .avatar-chip {
      width: 36px;
      height: 36px;
      border-radius: 50%;
      background: var(--primary-soft);
      color: var(--primary);
      border: 1px solid rgba(37, 99, 235, 0.25);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 12px;
      font-weight: 700;
      text-decoration: none;
    }
    .xray-sidenav {
      width: 390px;
      max-width: 92vw;
      background: var(--surface);
      border-left: 1px solid var(--border);
    }
    .xray-header {
      padding: 14px 16px;
      border-bottom: 1px solid var(--border);
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .xray-body {
      padding: 16px;
    }
    .xray-event-card {
      padding: 11px 13px;
      border-radius: 12px;
      border: 1px solid var(--border);
      background: var(--surface-subtle);
    }
    .xray-event-card.alert-card {
      border-color: var(--error);
      background: var(--error-soft);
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
