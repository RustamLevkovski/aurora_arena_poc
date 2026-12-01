import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { LocalDbService } from '../../services/local-db.service';
import { FirebaseService } from '../../services/firebase.service';
import { XrayService } from '../../services/xray.service';

@Component({
  selector: 'app-auth',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatCardModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
  ],
  template: `
    <div class="page-container" style="max-width:480px; padding-top:28px;">
      <mat-card class="m3-card-elevated" style="padding:32px;">
        <div style="text-align:center; margin-bottom:22px;">
          <div class="neu-sm" style="width:56px; height:56px; margin:0 auto 12px; display:flex; align-items:center; justify-content:center;">
            <svg viewBox="0 0 36 36" width="28" height="28" fill="none">
              <path d="M18 5L29 29H23.6L18 16.4L12.4 29H7L18 5Z" fill="#2CD3E1"/>
              <path d="M11 23C14 20.8 22 20.8 25 23" stroke="#8C7CF0" stroke-width="2.6" stroke-linecap="round"/>
            </svg>
          </div>
          <h1 style="margin:0 0 4px; font-size:22px; font-weight:800;">Aurora Arena</h1>
          <p class="subtitle">Firebase Auth · Cloud Firestore · Realtime DB · Storage</p>
        </div>

        <!-- Connected Services Status Strip -->
        <div style="display:flex; flex-wrap:wrap; justify-content:center; gap:6px; margin-bottom:20px;">
          <span class="m3-pill m3-pill-success">Auth</span>
          <span class="m3-pill m3-pill-primary">Firestore</span>
          <span class="m3-pill m3-pill-primary">RTDB</span>
          <span class="m3-pill m3-pill-warning">Storage (Fallback)</span>
        </div>

        @if (fb.firebaseUser(); as user) {
          <div class="neu-in" style="padding:18px; margin-bottom:18px; text-align:center;">
            @if (avatarPreview() || user.photoURL) {
              <img [src]="avatarPreview() || user.photoURL" alt="Avatar"
                   style="width:64px; height:64px; border-radius:50%; object-fit:cover; margin:0 auto 10px; display:block;" />
            }
            <div style="font-weight:800; font-size:16px;">{{ user.displayName || user.email }}</div>
            <div style="font-size:12px; color:var(--muted); margin-top:2px;">{{ user.email }}</div>
            <div class="mono" style="font-size:11px; color:var(--emerald); margin-top:6px;">
              UID: {{ user.uid.slice(0, 14) }}… · {{ fb.lastSyncStatus() }}
            </div>

            <div style="margin-top:14px; display:flex; flex-wrap:wrap; justify-content:center; gap:10px;">
              <label class="btn-paper" style="cursor:pointer;">
                Upload Avatar
                <input type="file" accept="image/*" (change)="onAvatarSelected($event)" style="display:none;" />
              </label>
              <button class="btn-ink" (click)="router.navigateByUrl('/dashboard')">Go to Dashboard</button>
              <button class="btn-paper" (click)="logout()">Sign Out</button>
            </div>
          </div>
        } @else {
          <!-- Mode Toggle -->
          <div class="neu-in" style="display:grid; grid-template-columns:1fr 1fr; padding:5px; margin-bottom:18px;">
            <button type="button" (click)="mode.set('login')"
                    style="padding:8px; border:none; border-radius:10px; font-weight:700; cursor:pointer;"
                    [style.background]="mode() === 'login' ? 'var(--base)' : 'transparent'"
                    [style.box-shadow]="mode() === 'login' ? 'var(--shadow-out-sm)' : 'none'"
                    [style.color]="mode() === 'login' ? 'var(--cyan)' : 'var(--muted)'">
              Sign In
            </button>
            <button type="button" (click)="mode.set('register')"
                    style="padding:8px; border:none; border-radius:10px; font-weight:700; cursor:pointer;"
                    [style.background]="mode() === 'register' ? 'var(--base)' : 'transparent'"
                    [style.box-shadow]="mode() === 'register' ? 'var(--shadow-out-sm)' : 'none'"
                    [style.color]="mode() === 'register' ? 'var(--cyan)' : 'var(--muted)'">
              Register
            </button>
          </div>

          @if (errorMsg()) {
            <div class="neu-in" style="padding:10px 14px; margin-bottom:14px; color:var(--coral); font-size:12.5px;">
              {{ errorMsg() }}
            </div>
          }

          <form (ngSubmit)="submitEmailAuth()" style="display:flex; flex-direction:column; gap:12px;">
            @if (mode() === 'register') {
              <mat-form-field appearance="outline">
                <mat-label>Full Name</mat-label>
                <input matInput name="name" [ngModel]="name()" (ngModelChange)="name.set($event)" required />
              </mat-form-field>
            }

            <mat-form-field appearance="outline">
              <mat-label>Email</mat-label>
              <input matInput type="email" name="email" [ngModel]="email()" (ngModelChange)="email.set($event)" required />
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>Password (min 6 chars)</mat-label>
              <input matInput type="password" name="password" [ngModel]="password()" (ngModelChange)="password.set($event)" required />
            </mat-form-field>

            <button mat-flat-button type="submit" [disabled]="busy()" style="height:44px;">
              {{ busy() ? 'Please wait…' : mode() === 'login' ? 'Sign In with Email' : 'Create Account' }}
            </button>
          </form>

          <div style="text-align:center; color:var(--muted); font-size:12px; margin:14px 0;">or</div>

          <button type="button" (click)="googleSignIn()" [disabled]="busy()" class="btn-paper" style="width:100%; justify-content:center; height:44px;">
            Continue with Google
          </button>
        }
      </mat-card>
    </div>
  `,
})
export class AuthComponent {
  readonly mode = signal<'login' | 'register'>('login');
  readonly name = signal<string>('');
  readonly email = signal<string>('');
  readonly password = signal<string>('');
  readonly busy = signal<boolean>(false);
  readonly errorMsg = signal<string>('');
  readonly avatarPreview = signal<string>(localStorage.getItem('aurora_avatar_fallback') || '');

  constructor(
    public readonly fb: FirebaseService,
    private readonly db: LocalDbService,
    private readonly xray: XrayService,
    public readonly router: Router,
  ) {}

  async submitEmailAuth(): Promise<void> {
    this.errorMsg.set('');
    this.busy.set(true);
    try {
      const user =
        this.mode() === 'register'
          ? await this.fb.registerWithEmail(this.email().trim(), this.password(), this.name())
          : await this.fb.signInWithEmail(this.email().trim(), this.password());

      this.syncLocalUser(user.uid, user.email || this.email(), user.displayName || this.name());
      this.xray.emitLocal({
        method: 'POST',
        path: '/firebase/auth/email',
        status: 200,
        durationMs: 140,
        badge: 'FIREBASE AUTH OK',
        severity: 'success',
        details: `Signed in as ${user.email}`,
      });
      await this.router.navigateByUrl('/dashboard');
    } catch (err: any) {
      this.errorMsg.set(err?.message || 'Authentication failed.');
    } finally {
      this.busy.set(false);
    }
  }

  async googleSignIn(): Promise<void> {
    this.errorMsg.set('');
    this.busy.set(true);
    try {
      const user = await this.fb.signInWithGoogle();
      this.syncLocalUser(user.uid, user.email || '', user.displayName || 'Google User');
      this.xray.emitLocal({
        method: 'POST',
        path: '/firebase/auth/google',
        status: 200,
        durationMs: 185,
        badge: 'GOOGLE OAUTH OK',
        severity: 'success',
        details: `Signed in via Google (${user.email})`,
      });
      await this.router.navigateByUrl('/dashboard');
    } catch (err: any) {
      this.errorMsg.set(err?.message || 'Google Sign-In cancelled or failed.');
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
  }

  private syncLocalUser(uid: string, email: string, name: string): void {
    this.db.setCurrentUser({
      id: uid,
      email,
      name: name || email.split('@')[0] || 'Candidate',
      role: 'CANDIDATE',
      accessToken: 'firebase_id_token',
    });
  }
}
