import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { FirebaseService } from '../services/firebase.service';
import { XrayService } from '../services/xray.service';
import { UserRole } from '../models/aurora.models';

export const authGuard: CanActivateFn = async (_route, state) => {
  const fb = inject(FirebaseService);
  const router = inject(Router);
  const xray = inject(XrayService);

  const user = await fb.waitForAuthReady();
  if (user) {
    return true;
  }

  xray.emitLocal({
    method: 'GUARD',
    path: state.url,
    status: 401,
    durationMs: 1,
    badge: '401 AUTH REQUIRED',
    severity: 'warning',
    details: 'Unauthenticated route access blocked by authGuard -> redirecting to /auth',
  });

  return router.createUrlTree(['/auth'], {
    queryParams: { returnUrl: state.url },
  });
};

export function roleGuard(allowedRoles: UserRole[]): CanActivateFn {
  return async (_route, state) => {
    const fb = inject(FirebaseService);
    const router = inject(Router);
    const xray = inject(XrayService);

    const user = await fb.waitForAuthReady();
    if (!user) {
      return router.createUrlTree(['/auth'], {
        queryParams: { returnUrl: state.url },
      });
    }

    const currentRole = fb.userRole();
    if (allowedRoles.includes(currentRole)) {
      return true;
    }

    xray.emitLocal({
      method: 'GUARD',
      path: state.url,
      status: 403,
      durationMs: 1,
      badge: '403 RBAC DENIED',
      severity: 'alert',
      details: `Role "${currentRole}" lacks access to ${state.url} (requires ${allowedRoles.join(' or ')})`,
    });

    return router.createUrlTree(['/dashboard'], {
      queryParams: { denied: state.url },
    });
  };
}
