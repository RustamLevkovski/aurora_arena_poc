import { Component, OnInit, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuditLogRecord, CohortMemberRecord, FirebaseService } from '../../services/firebase.service';
import { LocalDbService } from '../../services/local-db.service';
import { XrayService } from '../../services/xray.service';
import { HasRoleDirective } from '../../directives/has-role.directive';
import { Question, UserRole } from '../../models/aurora.models';

type AdminTab = 'cohort' | 'questions' | 'users' | 'audit';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, HasRoleDirective],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1>Mentor &amp; Admin Workspace</h1>
          <p class="subtitle">
            Role: <strong style="color:var(--cyan);">{{ fb.userRole() }}</strong> · Cohort feedback, question review, user governance &amp; security audit logs
          </p>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button type="button" class="btn-secondary" (click)="refresh()" [disabled]="loading()">
            {{ loading() ? 'Refreshing…' : 'Refresh Data' }}
          </button>
          <button *appHasRole="['ADMIN']" type="button" class="btn-secondary" (click)="flushXrayCache()">
            Flush X-Ray Cache
          </button>
          <button *appHasRole="['ADMIN']" type="button" class="btn-primary" (click)="seedDb()" [disabled]="seeding()">
            {{ seeding() ? 'Seeding…' : 'Seed Sample Cohort' }}
          </button>
        </div>
      </div>

      @if (statusMsg()) {
        <div style="padding:10px 14px; margin-bottom:18px; border-radius:6px; background:var(--success-soft); border:1px solid rgba(52, 211, 153, 0.3); color:var(--emerald); font-size:13px;">
          {{ statusMsg() }}
        </div>
      }

      <!-- KPI Strip -->
      <div class="kpi-strip">
        <div class="kpi-cell">
          <div class="section-label">Registered Users</div>
          <div class="kpi-value">{{ registeredUsers().length }}</div>
          <div class="kpi-meta">Live Firestore /users</div>
        </div>
        <div class="kpi-cell">
          <div class="section-label">Avg Readiness</div>
          <div class="kpi-value" style="color:var(--cyan);">{{ avgReadiness() !== null ? avgReadiness() + '%' : '—' }}</div>
          <div class="kpi-meta">Across active roster</div>
        </div>
        <div class="kpi-cell">
          <div class="section-label">Questions (Draft / Pub)</div>
          <div class="kpi-value">{{ draftCount() }} / {{ publishedCount() }}</div>
          <div class="kpi-meta">Firestore /questions</div>
        </div>
        <div class="kpi-cell">
          <div class="section-label">Audit Events</div>
          <div class="kpi-value">{{ auditLogs().length }}</div>
          <div class="kpi-meta">Firestore /auditLogs</div>
        </div>
      </div>

      <!-- Role-Gated Workspace Tabs -->
      <div class="admin-tabs">
        <button type="button" (click)="activeTab.set('cohort')" [class.active]="activeTab() === 'cohort'">
          1. Cohort &amp; Mentor Feedback
        </button>
        <button type="button" (click)="activeTab.set('questions')" [class.active]="activeTab() === 'questions'">
          2. Question Review ({{ draftCount() }} Draft)
        </button>
        <button *appHasRole="['ADMIN']" type="button" (click)="activeTab.set('users')" [class.active]="activeTab() === 'users'">
          3. User &amp; Role Governance (Admin)
        </button>
        <button *appHasRole="['ADMIN']" type="button" (click)="activeTab.set('audit')" [class.active]="activeTab() === 'audit'">
          4. Security &amp; Audit Logs (Admin)
        </button>
      </div>

      <!-- TAB 1: COHORT & MENTOR FEEDBACK (MENTOR + ADMIN) -->
      @if (activeTab() === 'cohort') {
        <div style="display:flex; flex-direction:column; gap:18px;">
          @if (feedbackTarget(); as target) {
            <section class="saas-panel" style="padding:20px; border-left:3px solid var(--cyan) !important;">
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
                <div>
                  <div class="section-label">Weekly Knowledge Check &amp; Mentor Note</div>
                  <h2 style="margin:2px 0 0; font-size:15px; color:var(--text-strong);">
                    Feedback for {{ target.name }} ({{ target.email }})
                  </h2>
                </div>
                <button type="button" class="btn-ghost" (click)="feedbackTarget.set(null)">Cancel</button>
              </div>

              <div style="display:grid; grid-template-columns:160px 1fr; gap:12px; margin-bottom:12px;">
                <div>
                  <label class="saas-label">KC Score (1–5)</label>
                  <select class="saas-input" [(ngModel)]="feedbackScore">
                    <option [ngValue]="5">5 / 5 — Exceeds Bar</option>
                    <option [ngValue]="4">4 / 5 — Strong Pass</option>
                    <option [ngValue]="3.5">3.5 / 5 — Pass</option>
                    <option [ngValue]="3">3 / 5 — Needs Work</option>
                    <option [ngValue]="2">2 / 5 — Below Bar</option>
                  </select>
                </div>
                <div>
                  <label class="saas-label">Qualitative Mentor Feedback</label>
                  <input
                    class="saas-input"
                    [(ngModel)]="feedbackNote"
                    placeholder="e.g. Strong JS Core explanation; practice JWT refresh rotation before next Friday."
                  />
                </div>
              </div>

              <div style="display:flex; justify-content:flex-end;">
                <button type="button" class="btn-primary" [disabled]="!feedbackNote.trim()" (click)="submitMentorFeedback()">
                  Save Feedback to Student Profile
                </button>
              </div>
            </section>
          }

          <div class="saas-table-wrap">
            @if (combinedRoster().length > 0) {
              <table class="saas-table">
                <thead>
                  <tr>
                    <th>Student / Member</th>
                    <th>Role</th>
                    <th>Readiness</th>
                    <th>Latest Mentor Feedback</th>
                    <th style="text-align:right;">Action</th>
                  </tr>
                </thead>
                <tbody>
                  @for (m of combinedRoster(); track m.id) {
                    <tr>
                      <td>
                        <div style="font-weight:600; color:var(--text-strong);">{{ m.name }}</div>
                        <div class="mono" style="font-size:11.5px; color:var(--muted);">{{ m.email }}</div>
                      </td>
                      <td>
                        <span class="m3-pill" [class]="m.role !== 'CANDIDATE' ? 'm3-pill-primary' : 'm3-pill-neutral'">
                          {{ m.role }}
                        </span>
                      </td>
                      <td class="mono" style="font-weight:700;" [style.color]="m.readinessScore >= 75 ? 'var(--emerald)' : m.readinessScore >= 50 ? 'var(--amber)' : 'var(--muted)'">
                        {{ m.readinessScore }}%
                      </td>
                      <td style="max-width:340px;">
                        @if (m.latestMentorNote) {
                          <div style="font-size:12.5px; color:var(--text);">{{ m.latestMentorNote }}</div>
                          <div class="mono" style="font-size:11px; color:var(--cyan); margin-top:2px;">
                            KC {{ m.latestMentorScore }}/5 · by {{ m.latestMentorName }}
                          </div>
                        } @else {
                          <span style="font-size:12px; color:var(--muted);">No mentor notes yet</span>
                        }
                      </td>
                      <td style="text-align:right;">
                        <button type="button" class="btn-secondary" style="height:28px; padding:0 10px; font-size:12px;" (click)="openFeedback(m)">
                          Leave Feedback
                        </button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            } @else {
              <div style="padding:28px; text-align:center; color:var(--muted); font-size:13px;">
                No students found yet. Signed-in users appear automatically here, or Admins can click <strong>Seed Sample Cohort</strong>.
              </div>
            }
          </div>
        </div>
      }

      <!-- TAB 2: QUESTION REVIEW WORKFLOW (DRAFT -> PUBLISHED) -->
      @if (activeTab() === 'questions') {
        <div style="display:flex; flex-direction:column; gap:16px;">
          <section class="saas-panel" style="padding:18px 20px;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
              <h2 style="margin:0; font-size:14.5px; font-weight:600; color:var(--text-strong);">
                Submit New Draft Question
              </h2>
              <span class="m3-pill m3-pill-warning">Created as DRAFT</span>
            </div>
            <div style="display:grid; grid-template-columns:160px 1fr 1fr; gap:10px; margin-bottom:10px;">
              <select class="saas-input" [(ngModel)]="draftTopic">
                <option value="JS Core">JS Core</option>
                <option value="Frontend">Frontend</option>
                <option value="Backend">Backend</option>
                <option value="Databases">Databases</option>
                <option value="Security">Security</option>
              </select>
              <input class="saas-input" [(ngModel)]="draftTitle" placeholder="Plain short-answer question..." />
              <input class="saas-input" [(ngModel)]="draftAnswer" placeholder="Reference answer..." />
            </div>
            <div style="display:flex; justify-content:flex-end;">
              <button type="button" class="btn-primary" [disabled]="!draftTitle.trim() || !draftAnswer.trim()" (click)="submitDraftQuestion()">
                Save Draft to Firestore
              </button>
            </div>
          </section>

          <div class="saas-table-wrap">
            <table class="saas-table">
              <thead>
                <tr>
                  <th>Topic</th>
                  <th>Question</th>
                  <th>Status</th>
                  <th style="text-align:right;">Admin Review</th>
                </tr>
              </thead>
              <tbody>
                @for (q of firestoreQuestions(); track q.id) {
                  <tr>
                    <td><span class="m3-pill m3-pill-primary">{{ q.topic }}</span></td>
                    <td style="font-weight:500; color:var(--text-strong);">{{ q.title }}</td>
                    <td>
                      <span class="m3-pill" [class]="q.status === 'PUBLISHED' ? 'm3-pill-success' : 'm3-pill-warning'">
                        {{ q.status }}
                      </span>
                    </td>
                    <td style="text-align:right; white-space:nowrap;">
                      <ng-container *appHasRole="['ADMIN']">
                        @if (q.status === 'DRAFT') {
                          <button type="button" class="btn-primary" style="height:28px; padding:0 10px; font-size:12px; margin-right:6px;" (click)="setQuestionStatus(q, 'PUBLISHED')">
                            Publish
                          </button>
                        } @else {
                          <button type="button" class="btn-secondary" style="height:28px; padding:0 10px; font-size:12px; margin-right:6px;" (click)="setQuestionStatus(q, 'DRAFT')">
                            Unpublish
                          </button>
                        }
                        <button type="button" class="btn-danger" style="height:28px; padding:0 10px; font-size:12px;" (click)="deleteQuestion(q.id)">
                          Delete
                        </button>
                      </ng-container>
                      <span *appHasRole="['MENTOR']" style="font-size:12px; color:var(--muted);">Admin approves</span>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

      <!-- TAB 3: USER & ROLE GOVERNANCE (ADMIN ONLY) -->
      @if (activeTab() === 'users') {
        <div *appHasRole="['ADMIN']" class="saas-table-wrap">
          <table class="saas-table">
            <thead>
              <tr>
                <th>User</th>
                <th>Role Assignment</th>
                <th>Status</th>
                <th>Readiness</th>
                <th style="text-align:right;">Security Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (u of registeredUsers(); track u.id) {
                <tr>
                  <td>
                    <div style="font-weight:600; color:var(--text-strong);">{{ u.name }}</div>
                    <div class="mono" style="font-size:11.5px; color:var(--muted);">{{ u.email }}</div>
                  </td>
                  <td>
                    <select
                      class="saas-input"
                      style="width:140px; min-height:30px; padding:4px 8px; font-size:12px;"
                      [ngModel]="u.role"
                      (ngModelChange)="changeUserRole(u, $event)"
                    >
                      @for (r of roles; track r) {
                        <option [value]="r">{{ r }}</option>
                      }
                    </select>
                  </td>
                  <td>
                    <span class="m3-pill" [class]="u.locked ? 'm3-pill-error' : 'm3-pill-success'">
                      {{ u.locked ? 'Locked' : 'Active' }}
                    </span>
                  </td>
                  <td class="mono" style="font-weight:700;">{{ u.readinessScore }}%</td>
                  <td style="text-align:right; white-space:nowrap;">
                    <button type="button" class="btn-secondary" style="height:28px; padding:0 10px; font-size:12px; margin-right:6px;" (click)="toggleLock(u)">
                      {{ u.locked ? 'Unlock' : 'Lock' }}
                    </button>
                    <button type="button" class="btn-danger" style="height:28px; padding:0 10px; font-size:12px;" (click)="revokeSession(u)">
                      Revoke Session
                    </button>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="5" style="text-align:center; color:var(--muted); padding:24px;">No registered users in Firestore yet.</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }

      <!-- TAB 4: SECURITY & AUDIT LOGS (ADMIN ONLY) -->
      @if (activeTab() === 'audit') {
        <div *appHasRole="['ADMIN']" style="display:flex; flex-direction:column; gap:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <span class="subtitle">Persisted Cloud Firestore security &amp; governance audit trail</span>
            <button type="button" class="btn-secondary" style="height:32px; font-size:12px;" (click)="exportAuditJson()">
              Export Audit Logs (JSON)
            </button>
          </div>

          <div class="saas-table-wrap">
            <table class="saas-table">
              <thead>
                <tr>
                  <th>Action</th>
                  <th>Actor</th>
                  <th>Target</th>
                  <th>Details</th>
                  <th>Timestamp</th>
                </tr>
              </thead>
              <tbody>
                @for (log of auditLogs(); track log.id) {
                  <tr>
                    <td><span class="m3-pill m3-pill-primary mono">{{ log.action }}</span></td>
                    <td class="mono" style="font-size:12px;">{{ log.actorEmail }}</td>
                    <td class="mono" style="font-size:12px; color:var(--text-strong);">{{ log.target }}</td>
                    <td style="color:var(--muted);">{{ log.details }}</td>
                    <td class="mono" style="font-size:11.5px; color:var(--muted); white-space:nowrap;">
                      {{ log.createdAtIso ? log.createdAtIso.slice(0, 19).replace('T', ' ') : '—' }}
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="5" style="text-align:center; color:var(--muted); padding:24px;">
                      No audit events logged yet. Leave feedback, change a role, or publish a question to record events.
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

      <!-- Quick Role Switcher Footer for PoC Testing -->
      <section class="saas-panel" style="padding:18px 20px; margin-top:24px;">
        <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:12px;">
          <div>
            <div class="section-label">PoC Role Switcher</div>
            <div style="font-size:12.5px; color:var(--muted); margin-top:2px;">
              Switch between <strong>CANDIDATE</strong>, <strong>MENTOR</strong>, and <strong>ADMIN</strong> to test role permissions live (or switch back on <a routerLink="/auth">Account</a>).
            </div>
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            @for (r of roles; track r) {
              <button type="button" [class]="fb.userRole() === r ? 'btn-primary' : 'btn-secondary'" style="height:30px; font-size:12px;" (click)="switchMyRole(r)">
                {{ r }}
              </button>
            }
          </div>
        </div>
      </section>
    </div>
  `,
  styles: [`
    .admin-tabs {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-bottom: 18px;
      padding-bottom: 12px;
      border-bottom: 1px solid var(--border);
    }
    .admin-tabs button {
      height: 34px;
      padding: 0 14px;
      border-radius: 6px;
      border: 1px solid var(--border);
      background: var(--bg-surface);
      color: var(--muted);
      font-family: inherit;
      font-size: 12.5px;
      font-weight: 600;
      cursor: pointer;
    }
    .admin-tabs button:hover {
      color: var(--text-strong);
      background: var(--bg-surface-2);
    }
    .admin-tabs button.active {
      background: var(--primary-soft);
      border-color: rgba(44, 211, 225, 0.32);
      color: var(--cyan);
    }
  `],
})
export class AdminComponent implements OnInit {
  readonly roles: UserRole[] = ['CANDIDATE', 'MENTOR', 'ADMIN'];
  readonly activeTab = signal<AdminTab>('cohort');
  readonly registeredUsers = signal<CohortMemberRecord[]>([]);
  readonly cohortMembers = signal<CohortMemberRecord[]>([]);
  readonly firestoreQuestions = signal<Question[]>([]);
  readonly auditLogs = signal<AuditLogRecord[]>([]);
  readonly loading = signal<boolean>(false);
  readonly seeding = signal<boolean>(false);
  readonly statusMsg = signal<string>('');

  // Mentor Feedback Editor
  readonly feedbackTarget = signal<CohortMemberRecord | null>(null);
  feedbackScore = 4;
  feedbackNote = '';

  // Draft Question Form
  draftTopic = 'JS Core';
  draftTitle = '';
  draftAnswer = '';

  readonly combinedRoster = computed<CohortMemberRecord[]>(() => {
    const byId = new Map<string, CohortMemberRecord>();
    for (const m of this.cohortMembers()) byId.set(m.id, m);
    for (const u of this.registeredUsers()) byId.set(u.id, u);
    return Array.from(byId.values());
  });

  readonly draftCount = computed(() => this.firestoreQuestions().filter((q) => q.status === 'DRAFT').length);
  readonly publishedCount = computed(() => this.firestoreQuestions().filter((q) => q.status !== 'DRAFT').length);

  readonly avgReadiness = computed<number | null>(() => {
    const list = this.combinedRoster();
    if (!list.length) return null;
    return Math.round(list.reduce((sum, m) => sum + m.readinessScore, 0) / list.length);
  });

  constructor(
    public readonly fb: FirebaseService,
    private readonly db: LocalDbService,
    private readonly xray: XrayService,
  ) {}

  async ngOnInit(): Promise<void> {
    await this.refresh();
  }

  async refresh(): Promise<void> {
    this.loading.set(true);
    try {
      const [users, cohort, qs, logs] = await Promise.all([
        this.fb.loadAllRegisteredUsers(),
        this.fb.loadCohortMembers(),
        this.fb.loadFirestoreQuestions(),
        this.fb.loadAuditLogs(),
      ]);
      this.registeredUsers.set(users);
      this.cohortMembers.set(cohort);
      this.firestoreQuestions.set(qs);
      this.auditLogs.set(logs);
    } finally {
      this.loading.set(false);
    }
  }

  openFeedback(member: CohortMemberRecord): void {
    this.feedbackTarget.set(member);
    this.feedbackScore = member.latestMentorScore || 4;
    this.feedbackNote = member.latestMentorNote || '';
  }

  async submitMentorFeedback(): Promise<void> {
    const target = this.feedbackTarget();
    if (!target || !this.feedbackNote.trim()) return;
    await this.fb.saveMentorFeedback(target.id, target.name, Number(this.feedbackScore), this.feedbackNote.trim());
    this.statusMsg.set(`Saved KC ${this.feedbackScore}/5 feedback for ${target.name}.`);
    this.feedbackTarget.set(null);
    this.feedbackNote = '';
    await this.refresh();
  }

  async submitDraftQuestion(): Promise<void> {
    if (!this.draftTitle.trim() || !this.draftAnswer.trim()) return;
    const q: Question = {
      id: `q-draft-${Date.now().toString(36)}`,
      topic: this.draftTopic,
      difficulty: 'Easy',
      type: 'OPEN_ENDED',
      title: this.draftTitle.trim(),
      referenceAnswer: this.draftAnswer.trim(),
      rubricKeywords: [],
      status: 'DRAFT',
    };
    await this.fb.saveQuestionToFirestore(q);
    await this.fb.writeAuditLog('QUESTION_DRAFTED', q.id, q.title);
    this.draftTitle = '';
    this.draftAnswer = '';
    this.statusMsg.set('Draft question submitted to Firestore for Admin approval.');
    await this.refresh();
  }

  async setQuestionStatus(q: Question, status: 'DRAFT' | 'PUBLISHED'): Promise<void> {
    await this.fb.updateQuestionStatus(q.id, status);
    await this.db.syncQuestionsFromFirestore();
    this.statusMsg.set(`Question "${q.title}" is now ${status}.`);
    await this.refresh();
  }

  async deleteQuestion(id: string): Promise<void> {
    this.db.deleteQuestion(id);
    await this.fb.writeAuditLog('QUESTION_DELETED', id, 'Deleted from Question Bank');
    this.statusMsg.set(`Deleted question ${id}.`);
    await this.refresh();
  }

  async changeUserRole(user: CohortMemberRecord, role: UserRole): Promise<void> {
    await this.fb.updateUserRole(user.id, role);
    await this.fb.revokeUserSession(user.id, user.email);
    this.xray.emitLocal({
      method: 'PATCH',
      path: `/users/${user.id.slice(0, 8)}/role`,
      status: 200,
      durationMs: 70,
      badge: `ROLE → ${role}`,
      severity: 'warning',
      details: `Updated ${user.email} to ${role} & revoked active session in RTDB`,
    });
    this.statusMsg.set(`Updated ${user.name} to ${role} and revoked session in RTDB.`);
    await this.refresh();
  }

  async toggleLock(user: CohortMemberRecord): Promise<void> {
    const nextLocked = !user.locked;
    await this.fb.setUserLocked(user.id, nextLocked);
    this.statusMsg.set(`${user.name} account ${nextLocked ? 'locked' : 'unlocked'}.`);
    await this.refresh();
  }

  async revokeSession(user: CohortMemberRecord): Promise<void> {
    await this.fb.revokeUserSession(user.id, user.email);
    this.xray.emitLocal({
      method: 'POST',
      path: `/auth/revoke/${user.id.slice(0, 8)}`,
      status: 200,
      durationMs: 45,
      badge: 'SESSION REVOKED',
      severity: 'alert',
      details: `Revoked tokens for ${user.email} in Realtime DB`,
    });
    this.statusMsg.set(`Revoked active session for ${user.email}.`);
    await this.refresh();
  }

  flushXrayCache(): void {
    this.xray.flushCache();
    void this.fb.writeAuditLog('CACHE_FLUSHED', 'xray/events', 'Admin cleared telemetry cache');
    this.statusMsg.set('X-Ray telemetry cache flushed.');
  }

  exportAuditJson(): void {
    const blob = new Blob([JSON.stringify(this.auditLogs(), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aurora-audit-logs-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async seedDb(): Promise<void> {
    this.seeding.set(true);
    this.statusMsg.set('');
    try {
      const res = await this.fb.seedMockDataToFirebase(this.db.questions());
      this.statusMsg.set(`Seeded ${res.questions} questions & ${res.members} sample cohort members.`);
      await this.refresh();
    } catch (err: any) {
      this.statusMsg.set(err?.message || 'Failed to seed Firebase DB.');
    } finally {
      this.seeding.set(false);
    }
  }

  async switchMyRole(role: UserRole): Promise<void> {
    const user = this.fb.firebaseUser();
    if (!user) return;
    await this.fb.updateUserRole(user.uid, role);
    this.db.setCurrentUser({ ...this.db.currentUser(), role });
    this.statusMsg.set(`Your active role is now ${role}.`);
    if (role === 'MENTOR' && (this.activeTab() === 'users' || this.activeTab() === 'audit')) {
      this.activeTab.set('cohort');
    }
    await this.refresh();
  }
}
