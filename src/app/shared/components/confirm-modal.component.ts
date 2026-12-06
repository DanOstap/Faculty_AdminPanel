import { Component, EventEmitter, HostListener, Input, Output } from '@angular/core';

@Component({
  selector: 'app-confirm-modal',
  standalone: true,
  template: `
    @if (open) {
      <div class="modal-backdrop" (click)="onBackdropClick($event)">
        <div class="modal-card modal-card-sm" role="dialog" aria-modal="true">
          <h3 style="font-size: 1.08rem; font-weight: 600; margin-bottom: 0.45rem">
            {{ title }}
          </h3>
          <p
            style="
              font-size: 0.86rem;
              color: var(--ink-secondary);
              margin-bottom: 1.35rem;
              line-height: 1.55;
            "
          >
            {{ description }}
          </p>
          <div style="display: flex; gap: 0.55rem; justify-content: flex-end">
            <button type="button" class="btn" [disabled]="busy" (click)="cancelled.emit()">
              {{ cancelLabel }}
            </button>
            <button
              type="button"
              class="btn"
              [class.btn-danger-solid]="variant === 'red'"
              [class.btn-black]="variant === 'black'"
              [disabled]="busy"
              (click)="confirmed.emit()"
            >
              {{ busy ? 'Processing...' : confirmLabel }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [
    `
      .btn-danger-solid {
        background: var(--danger-accent);
        border-color: var(--danger-accent);
        color: #ffffff;
      }

      .btn-danger-solid:hover:not(:disabled) {
        background: var(--danger-accent-hover);
        border-color: var(--danger-accent-hover);
      }
    `,
  ],
})
export class ConfirmModalComponent {
  @Input() open = false;
  @Input() title = 'Confirm Action';
  @Input() description = '';
  @Input() confirmLabel = 'Confirm';
  @Input() cancelLabel = 'Cancel';
  @Input() variant: 'red' | 'black' = 'red';
  @Input() busy = false;

  @Output() confirmed = new EventEmitter<void>();
  @Output() cancelled = new EventEmitter<void>();

  @HostListener('window:keydown.escape')
  onEscape(): void {
    if (this.open && !this.busy) {
      this.cancelled.emit();
    }
  }

  onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget && !this.busy) {
      this.cancelled.emit();
    }
  }
}
