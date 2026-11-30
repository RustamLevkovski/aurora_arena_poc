import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { API_BASE, LocalDbService } from '../../services/local-db.service';
import { UserRole } from '../../models/aurora.models';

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
    MatSelectModule,
  ],
  template: `
    <div class="page-container" style="max-width:440px; padding-top:42px;">
      <mat-card class="m3-card-elevated" style="padding:32px;">
        <div style="text-align:center; margin-bottom:22px;">
          <div style="width:48px; height:48px; border-radius:16px; background:var(--primary); color:#fff; font-weight:700; font-size:20px; display:flex; align-items:center; justify-content:center; margin:0 auto 10px;">
            A
          </div>
          <h1 style="margin:0 0 4px; font-size:20px; font-weight:600;">Welcome to Aurora Arena</h1>
          <p class="subtitle">Local PoC Sign In · No Google Auth / No AWS · localStorage DB</p>
        </div>

        <form (ngSubmit)="signIn()" style="display:flex; flex-direction:column; gap:10px;">
          <mat-form-field appearance="outline">
            <mat-label>EPAM / Work Email</mat-label>
            <input matInput name="email" [ngModel]="email()" (ngModelChange)="email.set($event)" required />
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Password (any for PoC)</mat-label>
            <input matInput type="password" name="password" value="demo1234" />
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Role (RBAC Preview)</mat-label>
            <mat-select [value]="role()" (selectionChange)="role.set($event.value)">
              <mat-option value="CANDIDATE">CANDIDATE</mat-option>
              <mat-option value="MENTOR">MENTOR</mat-option>
              <mat-option value="ADMIN">ADMIN (X-Ray Flush Enabled)</mat-option>
            </mat-select>
          </mat-form-field>

          <button mat-flat-button color="primary" type="submit" style="height:44px; margin-top:4px;">
            Sign In &amp; Open Pressure Room
          </button>
        </form>
      </mat-card>
    </div>
  `,
})
export class AuthComponent {
  readonly email = signal<string>('ana.kovalenko@epam.com');
  readonly role = signal<UserRole>('ADMIN');

  constructor(
    private readonly http: HttpClient,
    private readonly db: LocalDbService,
    private readonly router: Router,
  ) {}

  signIn(): void {
    this.http
      .post<any>(`${API_BASE}/auth/login`, {
        email: this.email(),
        role: this.role(),
      })
      .subscribe({
        next: (res) => {
          this.db.setCurrentUser({ ...res.user, accessToken: res.accessToken });
          this.router.navigateByUrl('/pressure-room');
        },
        error: () => {
          this.db.setCurrentUser({
            id: 'usr_local',
            email: this.email(),
            name: this.email().split('@')[0],
            role: this.role(),
            accessToken: 'offline_poc_token',
          });
          this.router.navigateByUrl('/pressure-room');
        },
      });
  }
}
