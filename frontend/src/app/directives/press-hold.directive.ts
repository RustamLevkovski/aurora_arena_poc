import { Directive, EventEmitter, HostListener, Output } from '@angular/core';

@Directive({
  selector: '[appPressHold]',
  standalone: true,
})
export class PressHoldDirective {
  @Output() holdStart = new EventEmitter<void>();
  @Output() holdEnd = new EventEmitter<void>();

  private active = false;

  @HostListener('pointerdown')
  onPointerDown(): void {
    if (!this.active) {
      this.active = true;
      this.holdStart.emit();
    }
  }

  @HostListener('window:pointerup')
  onPointerUp(): void {
    if (this.active) {
      this.active = false;
      this.holdEnd.emit();
    }
  }
}
