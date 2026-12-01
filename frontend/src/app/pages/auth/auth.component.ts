import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { LocalDbService } from '../../services/local-db.service';
import { FirebaseService } from '../../services/firebase.service';
import { XrayService } from '../../services/xray.service';
import { UserRole } from '../../models/aurora.models';

@Component({
  selector: 'app-auth',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="page-container" style="max-width:440px; padding-top:36px;">
      <section class="saas-panel" style="padding:28px;">
        <div style="margin-bottom:20px;">
          <h1 style="margin:0 0 4px; font-size:20px; font-weight:700; color:var(--text-strong);">
            {{ fb.firebaseUser() ? 'Account & Profile' : mode() === 'login' ? 'Sign in to Aurora Arena' : 'Create your account' }}
          </h1>
          <p class="subtitle">Firebase Auth · RBAC Guards · Cloud Firestore</p>
        </div>

        @if (returnUrl() && !fb.firebaseUser()) {
          <div style="padding:10px 12px; margin-bottom:14px; border-radius:6px; background:var(--warning-soft); border:1px solid rgba(251, 191, 90, 0.3); color:var(--amber); font-size:12.5px;">
            Sign in required to access <strong class="mono">{{ returnUrl() }}</strong>
          </div>
        }

        @if (infoMsg()) {
          <div style="padding:10px 12px; margin-bottom:14px; border-radius:6px; background:var(--success-soft); border:1px solid rgba(52, 211, 153, 0.3); color:var(--emerald); font-size:12.5px;">
            {{ infoMsg() }}
          </div>
        }

        @if (errorMsg()) {
          <div style="padding:10px 12px; margin-bottom:14px; border-radius:6px; background:var(--error-soft); border:1px solid rgba(255, 122, 133, 0.3); color:var(--coral); font-size:12.5px;">
            {{ errorMsg() }}
          </div>
        }

        @if (fb.firebaseUser(); as user) {
          <div class="saas-inset" style="padding:16px; margin-bottom:16px;">
            <div style="display:flex; align-items:center; gap:12px;">
              @if (avatarPreview() || user.photoURL) {
                <img [src]="avatarPreview() || user.photoURL" alt="Avatar" style="width:44px; height:44px; border-radius:6px; object-fit:cover;" />
              }
              <div style="min-width:0;">
                <div style="font-weight:600; font-size:14.5px; color:var(--text-strong);">{{ user.displayName || user.email }}</div>
                <div style="font-size:12px; color:var(--muted);">{{ user.email }}</div>
              </div>
            </div>
            <div class="mono" style="font-size:11px; color:var(--muted); margin-top:10px;">
              UID: {{ user.uid.slice(0, 14) }}… · Role: <strong style="color:var(--cyan);">{{ fb.userRole() }}</strong>
            </div>
          </div>

          <div style="margin-bottom:18px;">
            <div class="section-label" style="margin-bottom:8px;">Switch Account Role (RBAC Test)</div>
            <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:6px;">
              @for (r of roles; track r) {
                <button
                  type="button"
                  [class]="fb.userRole() === r ? 'btn-primary' : 'btn-secondary'"
                  style="height:32px; font-size:12px;"
                  (click)="switchRole(r)"
                >
                  {{ r }}
                </button>
              }
            </div>
          </div>

          <div style="display:flex; flex-wrap:wrap; gap:8px;">
            <label class="btn-secondary" style="cursor:pointer; flex:1;">
              Upload Avatar
              <input type="file" accept="image/*" (change)="onAvatarSelected($event)" style="display:none;" />
            </label>
            <button type="button" class="btn-primary" style="flex:1;" (click)="goAfterAuth()">Dashboard</button>
          </div>
          <div style="display:flex; justify-content:space-between; margin-top:12px; padding-top:12px; border-top:1px solid var(--border);">
            <button type="button" class="btn-ghost" (click)="seedMockData()" [disabled]="busy()">Seed Mock Data</button>
            <button type="button" class="btn-ghost" style="color:var(--coral);" (click)="logout()">Sign Out</button>
          </div>
        } @else {
          <!-- Segmented Auth Tabs -->
          <div class="seg-tabs">
            <button type="button" (click)="mode.set('login')" [class.active]="mode() === 'login'">Sign In</button>
            <button type="button" (click)="mode.set('register')" [class.active]="mode() === 'register'">Register</button>
          </div>

          <form (ngSubmit)="submitEmailAuth()" style="display:flex; flex-direction:column; gap:12px;">
            @if (mode() === 'register') {
              <div>
                <label class="saas-label">Full Name</label>
                <input class="saas-input" name="name" [ngModel]="name()" (ngModelChange)="name.set($event)" required />
              </div>

              <div>
                <label class="saas-label">Role</label>
                <select class="saas-input" name="role" [ngModel]="selectedRole()" (ngModelChange)="selectedRole.set($event)">
                  @for (r of roles; track r) {
                    <option [value]="r">{{ r }}</option>
                  }
                </select>
              </div>
            }

            <div>
              <label class="saas-label">Email Address</label>
              <input class="saas-input" type="email" name="email" [ngModel]="email()" (ngModelChange)="email.set($event)" required />
            </div>

            <div>
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <label class="saas-label">Password</label>
                @if (mode() === 'login') {
                  <button type="button" (click)="resetPassword()" [disabled]="busy()" style="background:none; border:none; color:var(--cyan); font-size:11.5px; cursor:pointer; padding:0 0 5px;">
                    Forgot password?
                  </button>
                }
              </div>
              <input class="saas-input" type="password" name="password" [ngModel]="password()" (ngModelChange)="password.set($event)" required />
            </div>

            <button type="submit" class="btn-primary" [disabled]="busy()" style="width:100%; margin-top:4px;">
              {{ busy() ? 'Please wait…' : mode() === 'login' ? 'Sign In' : 'Create Account' }}
            </button>
          </form>

          <div style="display:flex; align-items:center; gap:10px; margin:16px 0; color:var(--muted); font-size:12px;">
            <span style="flex:1; height:1px; background:var(--border);"></span>
            <span>or</span>
            <span style="flex:1; height:1px; background:var(--border);"></span>
          </div>

          <button type="button" (click)="googleSignIn()" [disabled]="busy()" class="btn-secondary" style="width:100%;">
            Continue with Google
          </button>
        }
      </section>
    </div>
  `,
  styles: [`
    .seg-tabs {
      display: grid;
      grid-template-columns: 1fr 1fr;
      padding: 3px;
      margin-bottom: 18px;
      border-radius: 6px;
      background: var(--bg-sidebar);
      border: 1px solid var(--border);
    }
    .seg-tabs button {
      height: 30px;
      border: none;
      border-radius: 4px;
      background: transparent;
      color: var(--muted);
      font-family: inherit;
      font-size: 12.5px;
      font-weight: 600;
      cursor: pointer;
    }
    .seg-tabs button.active {
      background: var(--bg-surface-2);
      color: var(--text-strong);
    }
  `],
})
export class AuthComponent implements OnInit {
  readonly roles: UserRole[] = ['CANDIDATE', 'MENTOR', 'ADMIN'];
  readonly mode = signal<'login' | 'register'>('login');
  readonly name = signal<string>('');
  readonly email = signal<string>('');
  readonly password = signal<string>('');
  readonly selectedRole = signal<UserRole>('CANDIDATE');
  readonly returnUrl = signal<string>('');
  readonly busy = signal<boolean>(false);
  readonly errorMsg = signal<string>('');
  readonly infoMsg = signal<string>('');
  readonly avatarPreview = signal<string>(localStorage.getItem('aurora_avatar_fallback') || '');

  constructor(
    public readonly fb: FirebaseService,
    private readonly db: LocalDbService,
    private readonly xray: XrayService,
    private readonly route: ActivatedRoute,
    public readonly router: Router,
  ) {}

  ngOnInit(): void {
    const ret = this.route.snapshot.queryParamMap.get('returnUrl');
    if (ret && ret !== '/auth') {
      this.returnUrl.set(ret);
    }
  }

  async submitEmailAuth(): Promise<void> {
    this.errorMsg.set('');
    this.infoMsg.set('');
    this.busy.set(true);
    try {
      const user =
        this.mode() === 'register'
          ? await this.fb.registerWithEmail(
              this.email().trim(),
              this.password(),
              this.name(),
              this.selectedRole(),
            )
          : await this.fb.signInWithEmail(this.email().trim(), this.password());

      this.syncLocalUser(user.uid, user.email || this.email(), user.displayName || this.name(), this.fb.userRole());
      this.xray.emitLocal({
        method: 'POST',
        path: '/firebase/auth/email',
        status: 200,
        durationMs: 140,
        badge: `AUTH OK (${this.fb.userRole()})`,
        severity: 'success',
        details: `Signed in as ${user.email}`,
      });
      await this.goAfterAuth();
    } catch (err: any) {
      this.errorMsg.set(err?.message || 'Authentication failed.');
    } finally {
      this.busy.set(false);
    }
  }

  async googleSignIn(): Promise<void> {
    this.errorMsg.set('');
    this.infoMsg.set('');
    this.busy.set(true);
    try {
      const user = await this.fb.signInWithGoogle();
      this.syncLocalUser(user.uid, user.email || '', user.displayName || 'Google User', this.fb.userRole());
      this.xray.emitLocal({
        method: 'POST',
        path: '/firebase/auth/google',
        status: 200,
        durationMs: 185,
        badge: `GOOGLE OAUTH (${this.fb.userRole()})`,
        severity: 'success',
        details: `Signed in via Google (${user.email})`,
      });
      await this.goAfterAuth();
    } catch (err: any) {
      this.errorMsg.set(err?.message || 'Google Sign-In cancelled or failed.');
    } finally {
      this.busy.set(false);
    }
  }

  async resetPassword(): Promise<void> {
    this.errorMsg.set('');
    this.infoMsg.set('');
    const targetEmail = this.email().trim();
    if (!targetEmail) {
      this.errorMsg.set('Enter your email address first.');
      return;
    }
    this.busy.set(true);
    try {
      await this.fb.sendPasswordReset(targetEmail);
      this.infoMsg.set(`Password reset email sent to ${targetEmail}.`);
    } catch (err: any) {
      this.errorMsg.set(err?.message || 'Could not send password reset email.');
    } finally {
      this.busy.set(false);
    }
  }

  async switchRole(role: UserRole): Promise<void> {
    const user = this.fb.firebaseUser();
    if (!user) return;
    this.errorMsg.set('');
    try {
      await this.fb.updateUserRole(user.uid, role);
      this.syncLocalUser(user.uid, user.email || '', user.displayName || 'Candidate', role);
      this.infoMsg.set(`Role updated to ${role} in Firestore.`);
    } catch (err: any) {
      this.errorMsg.set(err?.message || 'Failed to update role.');
    }
  }

  async seedMockData(): Promise<void> {
    this.errorMsg.set('');
    this.infoMsg.set('');
    this.busy.set(true);
    try {
      const res = await this.fb.seedMockDataToFirebase(this.db.questions());
      this.infoMsg.set(`Seeded ${res.questions} questions & ${res.members} cohort members to Firestore + RTDB.`);
    } catch (err: any) {
      this.errorMsg.set(err?.message || 'Failed to seed mock data.');
    } finally {
      this.busy.set(false);
    }
  }

  async onAvatarSelected(evt: Event): Promise<void> {
    const input = evt.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    const res = await this.fb.uploadAvatar(file);
    this.avatarPreview.set(res.url);
    this.xray.emitLocal({
      method: 'PUT',
      path: '/firebase/storage/avatar',
      status: 200,
      durationMs: 95,
      badge: res.source === 'cloud-storage' ? 'STORAGE UPLOAD' : 'LOCAL FALLBACK',
      severity: 'success',
      details: `Avatar updated (${file.name})`,
    });
  }

  async logout(): Promise<void> {
    await this.fb.signOutUser();
    this.infoMsg.set('Signed out cleanly.');
  }

  async goAfterAuth(): Promise<void> {
    await this.router.navigateByUrl(this.returnUrl() || '/dashboard');
  }

  private syncLocalUser(uid: string, email: string, name: string, role: UserRole): void {
    this.db.setCurrentUser({
      id: uid,
      email,
      name: name || email.split('@')[0] || 'Candidate',
      role,
      accessToken: 'firebase_id_token',
    });
  }
}
