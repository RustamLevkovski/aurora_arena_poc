import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { CohortMemberRecord, FirebaseService } from '../../services/firebase.service';
import { LocalDbService } from '../../services/local-db.service';
import { XrayService } from '../../services/xray.service';
import { UserRole } from '../../models/aurora.models';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [CommonModule, RouterLink, MatCardModule, MatButtonModule],
  template: `
    <div class="page-container">
      <div style="display:flex; flex-wrap:wrap; align-items:flex-end; justify-content:space-between; gap:14px; margin-bottom:24px;">
        <div>
          <span class="section-label">RBAC Protected · MENTOR &amp; ADMIN Only</span>
          <h1 style="margin:6px 0 4px; font-size:28px; font-weight:800; letter-spacing:-0.02em;">Cohort &amp; Firebase Admin</h1>
          <p class="subtitle">Live Cloud Firestore cohort roster, question bank sync, and mock data seeder.</p>
        </div>

        <div style="display:flex; flex-wrap:wrap; gap:10px;">
          <button type="button" class="btn-paper" (click)="refresh()" [disabled]="loading()">
            {{ loading() ? 'Refreshing…' : 'Refresh from Firestore' }}
          </button>
          <button type="button" class="btn-ink" (click)="seedDb()" [disabled]="seeding()">
            {{ seeding() ? 'Seeding Firebase…' : 'Seed Mock Data to Firestore & RTDB' }}
          </button>
        </div>
      </div>

      @if (statusMsg()) {
        <div class="neu-in" style="padding:12px 16px; margin-bottom:20px; color:var(--emerald); font-size:13px; font-weight:600;">
          {{ statusMsg() }}
        </div>
      }

      <!-- KPI Strip -->
      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(210px, 1fr)); gap:18px; margin-bottom:24px;">
        <mat-card class="m3-card-elevated" style="padding:20px;">
          <div class="section-label">Current Role</div>
          <div style="font-size:24px; font-weight:800; color:var(--cyan); margin-top:6px;">{{ fb.userRole() }}</div>
          <div style="font-size:12px; color:var(--muted); margin-top:4px;">Enforced by roleGuard &amp; *appHasRole</div>
        </mat-card>

        <mat-card class="m3-card-elevated" style="padding:20px;">
          <div class="section-label">Firestore Questions</div>
          <div style="font-size:24px; font-weight:800; color:var(--violet); margin-top:6px;">{{ firestoreQuestionCount() }}</div>
          <div style="font-size:12px; color:var(--muted); margin-top:4px;">Collection: /questions</div>
        </mat-card>

        <mat-card class="m3-card-elevated" style="padding:20px;">
          <div class="section-label">Cohort C-01 Members</div>
          <div style="font-size:24px; font-weight:800; color:var(--emerald); margin-top:6px;">{{ members().length }}</div>
          <div style="font-size:12px; color:var(--muted); margin-top:4px;">Collection: /cohorts/C-01/members</div>
        </mat-card>

        <mat-card class="m3-card-elevated" style="padding:20px;">
          <div class="section-label">Avg Readiness</div>
          <div style="font-size:24px; font-weight:800; color:var(--amber); margin-top:6px;">
            {{ members().length > 0 ? avgReadiness() + '%' : '—' }}
          </div>
          <div style="font-size:12px; color:var(--muted); margin-top:4px;">RTDB presence synced</div>
        </mat-card>
      </div>

      <!-- Cohort Table -->
      <mat-card class="m3-card-elevated" style="padding:24px; margin-bottom:24px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px;">
          <div>
            <div class="section-label">Cohort C-01 Roster</div>
            <h2 style="margin:4px 0 0; font-size:18px; font-weight:800;">Candidates &amp; Mentors in Cloud Firestore</h2>
          </div>
          <span class="m3-pill m3-pill-primary">Live Sync</span>
        </div>

        @if (members().length > 0) {
          <div style="overflow-x:auto;">
            <table style="width:100%; border-collapse:collapse; font-size:13.5px;">
              <thead>
                <tr style="text-align:left; color:var(--muted); font-size:11.5px; text-transform:uppercase; letter-spacing:0.06em;">
                  <th style="padding:10px 12px;">Member</th>
                  <th style="padding:10px 12px;">Email</th>
                  <th style="padding:10px 12px;">Role</th>
                  <th style="padding:10px 12px;">Readiness</th>
                  <th style="padding:10px 12px;">Weakest Topic</th>
                </tr>
              </thead>
              <tbody>
                @for (m of members(); track m.id) {
                  <tr style="border-top:1px solid rgba(255,255,255,0.06);">
                    <td style="padding:12px; font-weight:700;">{{ m.name }}</td>
                    <td style="padding:12px; color:var(--muted);" class="mono">{{ m.email }}</td>
                    <td style="padding:12px;">
                      <span class="m3-pill" [class.m3-pill-primary]="m.role !== 'CANDIDATE'" [class.m3-pill-success]="m.role === 'CANDIDATE'">
                        {{ m.role }}
                      </span>
                    </td>
                    <td style="padding:12px; font-weight:800;" [style.color]="m.readinessScore >= 75 ? 'var(--emerald)' : m.readinessScore >= 65 ? 'var(--amber)' : 'var(--coral)'">
                      {{ m.readinessScore }}%
                    </td>
                    <td style="padding:12px; color:var(--muted);">{{ m.weakestTopic }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        } @else {
          <div class="neu-in" style="padding:20px; text-align:center; color:var(--muted); font-size:13px;">
            No cohort members found in Firestore yet. Click <strong style="color:var(--text);">Seed Mock Data to Firestore &amp; RTDB</strong> above.
          </div>
        }
      </mat-card>

      <!-- Live RBAC Tester -->
      <mat-card class="m3-card-elevated" style="padding:24px;">
        <div class="section-label">Authorization Tester</div>
        <h2 style="margin:4px 0 6px; font-size:18px; font-weight:800;">Switch Your Account Role in Firestore</h2>
        <p class="subtitle" style="margin-bottom:16px;">
          Switching to <strong>CANDIDATE</strong> will hide the Admin sidebar item via <code>*appHasRole</code> and block <code>/admin</code> via <code>roleGuard</code>. You can switch back anytime on the <a routerLink="/auth" style="color:var(--cyan);">Auth &amp; Profile</a> page.
        </p>

        <div style="display:flex; flex-wrap:wrap; gap:10px;">
          @for (r of roles; track r) {
            <button
              type="button"
              [class]="fb.userRole() === r ? 'btn-ink' : 'btn-paper'"
              (click)="switchRole(r)"
            >
              Set Role: {{ r }}
            </button>
          }
        </div>
      </mat-card>
    </div>
  `,
})
export class AdminComponent implements OnInit {
  readonly roles: UserRole[] = ['CANDIDATE', 'MENTOR', 'ADMIN'];
  readonly members = signal<CohortMemberRecord[]>([]);
  readonly firestoreQuestionCount = signal<number>(0);
  readonly loading = signal<boolean>(false);
  readonly seeding = signal<boolean>(false);
  readonly statusMsg = signal<string>('');

  constructor(
    public readonly fb: FirebaseService,
    private readonly db: LocalDbService,
    private readonly xray: XrayService,
  ) {}

  async ngOnInit(): Promise<void> {
    await this.refresh();
  }

  avgReadiness(): number {
    const list = this.members();
    if (!list.length) return 0;
    return Math.round(list.reduce((sum, m) => sum + m.readinessScore, 0) / list.length);
  }

  async refresh(): Promise<void> {
    this.loading.set(true);
    try {
      const [cohort, qs] = await Promise.all([
        this.fb.loadCohortMembers(),
        this.fb.loadFirestoreQuestions(),
      ]);
      this.members.set(cohort);
      this.firestoreQuestionCount.set(qs.length);
    } finally {
      this.loading.set(false);
    }
  }

  async seedDb(): Promise<void> {
    this.seeding.set(true);
    this.statusMsg.set('');
    try {
      const res = await this.fb.seedMockDataToFirebase(this.db.questions());
      this.statusMsg.set(
        `Seeded ${res.questions} questions & ${res.members} cohort members into Cloud Firestore and Realtime Database.`,
      );
      this.xray.emitLocal({
        method: 'POST',
        path: '/firebase/seed',
        status: 201,
        durationMs: 148,
        badge: 'DB SEEDED',
        severity: 'success',
        details: `${res.questions} questions & ${res.members} cohort members written to Firestore + RTDB`,
      });
      await this.refresh();
    } catch (err: any) {
      this.statusMsg.set(err?.message || 'Failed to seed Firebase DB.');
    } finally {
      this.seeding.set(false);
    }
  }

  async switchRole(role: UserRole): Promise<void> {
    const user = this.fb.firebaseUser();
    if (!user) return;
    await this.fb.updateUserRole(user.uid, role);
    this.db.setCurrentUser({
      ...this.db.currentUser(),
      role,
    });
    this.statusMsg.set(`Account role updated to ${role} in Firestore (/users/${user.uid}).`);
    this.xray.emitLocal({
      method: 'PATCH',
      path: `/users/${user.uid.slice(0, 8)}/role`,
      status: 200,
      durationMs: 65,
      badge: `ROLE: ${role}`,
      severity: 'info',
      details: `Updated Firestore RBAC role to ${role}`,
    });
  }
}
