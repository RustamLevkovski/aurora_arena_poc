import { Directive, TemplateRef, ViewContainerRef, effect, inject, input } from '@angular/core';
import { FirebaseService } from '../services/firebase.service';
import { UserRole } from '../models/aurora.models';

@Directive({
  selector: '[appHasRole]',
  standalone: true,
})
export class HasRoleDirective {
  readonly appHasRole = input.required<UserRole[]>();

  private readonly templateRef = inject(TemplateRef<unknown>);
  private readonly viewContainer = inject(ViewContainerRef);
  private readonly fb = inject(FirebaseService);
  private hasView = false;

  constructor() {
    effect(() => {
      const allowed = this.appHasRole();
      const user = this.fb.firebaseUser();
      const role = this.fb.userRole();
      const visible = Boolean(user && allowed.includes(role));

      if (visible && !this.hasView) {
        this.viewContainer.createEmbeddedView(this.templateRef);
        this.hasView = true;
      } else if (!visible && this.hasView) {
        this.viewContainer.clear();
        this.hasView = false;
      }
    });
  }
}
