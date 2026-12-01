import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { CohortMemberRecord, FirebaseService } from '../../services/firebase.service';
import { LocalDbService } from '../../services/local-db.service';
import { XrayService } from '../../services/xray.service';
import { UserRole } from '../../models/aurora.models';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1>Cohort &amp; Firebase Admin</h1>
          <p class="subtitle">Protected by roleGuard(['MENTOR', 'ADMIN']) · Cloud Firestore &amp; Realtime DB controls</p>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button type="button" class="btn-secondary" (click)="refresh()" [disabled]="loading()">
            {{ loading() ? 'Refreshing…' : 'Refresh' }}
          </button>
          <button type="button" class="btn-primary" (click)="seedDb()" [disabled]="seeding()">
            {{ seeding() ? 'Seeding…' : 'Seed Mock Cohort' }}
          </button>
        </div>
      </div>

      @if (statusMsg()) {
        <div style="padding:10px 14px; margin-bottom:18px; border-radius:6px; background:var(--success-soft); border:1px solid rgba(52, 211, 153, 0.3); color:var(--emerald); font-size:13px;">
          {{ statusMsg() }}
        </div>
      }

      <div class="kpi-strip">
        <div class="kpi-cell">
          <div class="section-label">Active Role</div>
          <div class="kpi-value" style="color:var(--cyan);">{{ fb.userRole() }}</div>
          <div class="kpi-meta">RBAC enforced</div>
        </div>
        <div class="kpi-cell">
          <div class="section-label">Firestore Questions</div>
          <div class="kpi-value">{{ firestoreQuestionCount() }}</div>
          <div class="kpi-meta">/questions</div>
        </div>
        <div class="kpi-cell">
          <div class="section-label">Cohort Members</div>
          <div class="kpi-value">{{ members().length }}</div>
          <div class="kpi-meta">/cohorts/C-01/members</div>
        </div>
        <div class="kpi-cell">
          <div class="section-label">Avg Readiness</div>
          <div class="kpi-value">{{ members().length > 0 ? avgReadiness() + '%' : '—' }}</div>
          <div class="kpi-meta">RTDB presence synced</div>
        </div>
      </div>

      <div style="margin-bottom:24px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
          <h2 style="margin:0; font-size:15px; font-weight:600; color:var(--text-strong);">Cohort C-01 Roster</h2>
          <span class="m3-pill m3-pill-neutral">Firestore Live</span>
        </div>

        <div class="saas-table-wrap">
          @if (members().length > 0) {
            <table class="saas-table">
              <thead>
                <tr>
                  <th>Member</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Readiness</th>
                  <th>Weakest Topic</th>
                </tr>
              </thead>
              <tbody>
                @for (m of members(); track m.id) {
                  <tr>
                    <td style="font-weight:600; color:var(--text-strong);">{{ m.name }}</td>
                    <td class="mono" style="color:var(--muted);">{{ m.email }}</td>
                    <td>
                      <span class="m3-pill" [class]="m.role !== 'CANDIDATE' ? 'm3-pill-primary' : 'm3-pill-neutral'">
                        {{ m.role }}
                      </span>
                    </td>
                    <td class="mono" style="font-weight:700;" [style.color]="m.readinessScore >= 75 ? 'var(--emerald)' : m.readinessScore >= 65 ? 'var(--amber)' : 'var(--coral)'">
                      {{ m.readinessScore }}%
                    </td>
                    <td style="color:var(--muted);">{{ m.weakestTopic }}</td>
                  </tr>
                }
              </tbody>
            </table>
          } @else {
            <div style="padding:28px; text-align:center; color:var(--muted); font-size:13px;">
              No cohort members in Firestore yet. Click <strong style="color:var(--text);">Seed Mock Cohort</strong> above to populate sample records.
            </div>
          }
        </div>
      </div>

      <section class="saas-panel" style="padding:20px;">
        <h2 style="margin:0 0 4px; font-size:15px; font-weight:600; color:var(--text-strong);">Role Switcher (RBAC Testing)</h2>
        <p class="subtitle" style="margin-bottom:14px;">
          Switching to <strong>CANDIDATE</strong> hides this page via <code>*appHasRole</code> and blocks <code>/admin</code> via <code>roleGuard</code>. Switch back anytime on <a routerLink="/auth">Account &amp; Profile</a>.
        </p>
        <div style="display:flex; flex-wrap:wrap; gap:8px;">
          @for (r of roles; track r) {
            <button
              type="button"
              [class]="fb.userRole() === r ? 'btn-primary' : 'btn-secondary'"
              (click)="switchRole(r)"
            >
              Set Role: {{ r }}
            </button>
          }
        </div>
      </section>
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
      this.statusMsg.set(`Seeded ${res.questions} questions & ${res.members} cohort members to Cloud Firestore and RTDB.`);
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
    this.db.setCurrentUser({ ...this.db.currentUser(), role });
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
