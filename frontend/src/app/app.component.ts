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
    <mat-sidenav-container class="flat-shell">
      <!-- Solid 2015 X-Ray / Architect Mode Drawer -->
      <mat-sidenav
        position="end"
        mode="over"
        [opened]="xray.isOpen()"
        (closedStart)="xray.isOpen.set(false)"
        class="xray-sidenav"
      >
        <div class="flat-panel-head">
          <div style="display:flex; align-items:center; gap:8px;">
            <span class="status-dot active"></span>
            <span>X-Ray / Architect Mode</span>
          </div>
          <div style="display:flex; align-items:center; gap:6px;">
            <button (click)="xray.flushCache()" class="btn-mini-violet">Flush Cache</button>
            <button (click)="xray.toggle()" class="btn-close-x">✕</button>
          </div>
        </div>

        <div class="xray-body">
          <div class="section-label" style="margin-bottom:10px;">
            Live Request Waterfall (SSE Stream)
          </div>

          <div style="display:flex; flex-direction:column; gap:10px;">
            @for (ev of xray.events(); track ev.id + ev.timestamp) {
              <div class="xray-event-card" [class.alert-card]="ev.severity === 'alert'">
                <div class="mono" style="display:flex; justify-content:space-between; font-weight:700; gap:8px; font-size:12px;">
                  <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                    {{ ev.method }} {{ ev.path }}
                  </span>
                  <span
                    style="white-space:nowrap;"
                    [style.color]="ev.severity === 'alert' ? 'var(--red)' : ev.severity === 'warning' ? 'var(--amber)' : 'var(--emerald)'"
                  >
                    {{ ev.badge }}
                  </span>
                </div>
                @if (ev.details) {
                  <div style="color:var(--muted); margin-top:4px; font-size:12px;">{{ ev.details }}</div>
                }
                <div class="mono" style="color:#6B82A3; margin-top:5px; display:flex; justify-content:space-between; font-size:11px;">
                  <span>{{ ev.timestamp }} · {{ ev.status }}</span>
                  <span>id: {{ ev.id }}</span>
                </div>
              </div>
            } @empty {
              <div class="alert-2015" style="padding:12px; font-size:12px;">
                Evaluate an answer in <strong>Pressure Room</strong> or submit a <strong>Timed Quiz</strong> to inspect live telemetry events.
              </div>
            }
          </div>
        </div>
      </mat-sidenav>

      <mat-sidenav-content class="flat-content">
        <!-- Classic 2015 Solid 52px Top Navbar (3px Bottom Active Tab) -->
        <header class="flat-topbar">
          <div class="topbar-inner">
            <div class="topbar-left">
              <a routerLink="/dashboard" class="brand-block">
                <span class="brand-square">A</span>
                <span class="brand-word">AURORA <span style="color:var(--cyan);">ARENA</span></span>
              </a>

              <nav class="flat-nav">
                <a routerLink="/dashboard" routerLinkActive="active" class="top-tab">Dashboard</a>
                <a routerLink="/roadmap" routerLinkActive="active" class="top-tab">Roadmap</a>
                <a routerLink="/questions" routerLinkActive="active" class="top-tab">Questions</a>
                <a routerLink="/quiz" routerLinkActive="active" class="top-tab">Timed Quiz</a>
                <a routerLink="/pressure-room" routerLinkActive="active" class="top-tab">Pressure Room</a>
                <a routerLink="/analytics" routerLinkActive="active" class="top-tab">Analytics</a>
                <a routerLink="/notes" routerLinkActive="active" class="top-tab">Notes</a>
                <a routerLink="/auth" routerLinkActive="active" class="top-tab">Auth</a>
              </nav>
            </div>

            <div class="topbar-right">
              <button (click)="xray.toggle()" class="xray-btn" [class.open]="xray.isOpen()">
                <span class="status-dot" [class.active]="xray.isOpen() || xray.events().length > 0"></span>
                <span>X-Ray</span>
                @if (xray.events().length > 0) {
                  <span class="xray-count">{{ xray.events().length }}</span>
                }
              </button>
              <a routerLink="/auth" class="avatar-square" [title]="db.currentUser().email + ' (' + db.currentUser().role + ')'">
                {{ initials() }}
              </a>
            </div>
          </div>
        </header>

        <main>
          <router-outlet></router-outlet>
        </main>
      </mat-sidenav-content>
    </mat-sidenav-container>
  `,
  styles: [`
    .flat-shell {
      min-height: 100vh;
      background: var(--bg-page);
    }
    .flat-content {
      background: var(--bg-page);
      min-height: 100vh;
    }
    .flat-topbar {
      position: sticky;
      top: 0;
      z-index: 30;
      background: var(--bg-nav);
      border-bottom: 1px solid var(--border);
    }
    .topbar-inner {
      max-width: 1260px;
      margin: 0 auto;
      padding: 0 20px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .topbar-left {
      display: flex;
      align-items: center;
      min-width: 0;
      overflow-x: auto;
    }
    .brand-block {
      display: flex;
      align-items: center;
      gap: 10px;
      text-decoration: none;
      padding-right: 18px;
      margin-right: 6px;
      border-right: 1px solid var(--border);
      height: 52px;
      flex-shrink: 0;
    }
    .brand-square {
      width: 28px;
      height: 28px;
      border-radius: 3px;
      background: var(--cyan);
      color: #06101B;
      font-weight: 800;
      font-size: 14px;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .brand-word {
      font-weight: 800;
      font-size: 13.5px;
      letter-spacing: 0.06em;
      color: #FFFFFF;
    }
    .flat-nav {
      display: flex;
      align-items: center;
    }
    .top-tab {
      height: 52px;
      padding: 0 13px;
      display: inline-flex;
      align-items: center;
      font-size: 11.5px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--muted);
      text-decoration: none;
      border-bottom: 3px solid transparent;
      white-space: nowrap;
      box-sizing: border-box;
    }
    .top-tab:hover {
      color: #FFFFFF;
      background: rgba(255, 255, 255, 0.03);
    }
    .top-tab.active {
      color: #FFFFFF;
      border-bottom-color: var(--cyan);
      background: #101A2C;
    }
    .topbar-right {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-shrink: 0;
    }
    .xray-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 11px;
      border-radius: 3px;
      border: none;
      border-bottom: 3px solid #152136;
      background: #22314D;
      color: #EDF2F7;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      cursor: pointer;
    }
    .xray-btn:hover, .xray-btn.open {
      background: var(--cyan);
      color: #06101B;
      border-bottom-color: var(--cyan-dark);
    }
    .xray-count {
      background: #06101B;
      color: var(--cyan);
      padding: 1px 5px;
      border-radius: 2px;
      font-size: 10px;
    }
    .status-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: var(--muted);
      display: inline-block;
    }
    .status-dot.active {
      background: var(--emerald);
    }
    .avatar-square {
      width: 32px;
      height: 32px;
      border-radius: 3px;
      background: var(--violet);
      border-bottom: 3px solid var(--violet-dark);
      color: #FFFFFF;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 11.5px;
      font-weight: 800;
      text-decoration: none;
    }
    .xray-sidenav {
      width: 380px;
      max-width: 92vw;
      background: var(--bg-inset);
      border-left: 4px solid var(--cyan);
    }
    .xray-body {
      padding: 16px;
    }
    .xray-event-card {
      padding: 10px 12px;
      border-radius: 2px;
      border: 1px solid var(--border);
      border-left: 4px solid var(--emerald);
      background: var(--bg-panel);
    }
    .xray-event-card.alert-card {
      border-left-color: var(--red);
      background: #23131A;
    }
    .btn-mini-violet {
      background: var(--violet);
      color: #FFFFFF;
      border: none;
      border-bottom: 2px solid var(--violet-dark);
      border-radius: 2px;
      padding: 4px 8px;
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      cursor: pointer;
    }
    .btn-close-x {
      background: transparent;
      border: none;
      color: var(--muted);
      font-size: 14px;
      font-weight: 700;
      cursor: pointer;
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
