import { Component, inject } from '@angular/core';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-toast-container',
  standalone: true,
  template: `
    @if (toastService.toasts().length > 0) {
      <div class="toast-container" aria-live="polite">
        @for (item of toastService.toasts(); track item.id) {
          <div
            class="toast-item"
            [class.toast-success]="item.kind === 'success'"
            [class.toast-error]="item.kind === 'error'"
            [class.toast-warn]="item.kind === 'warn'"
          >
            <span>{{ item.text }}</span>
            <button
              type="button"
              class="toast-close"
              aria-label="Dismiss notification"
              (click)="toastService.dismiss(item.id)"
            >
              &times;
            </button>
          </div>
        }
      </div>
    }
  `,
})
export class ToastContainerComponent {
  readonly toastService = inject(ToastService);
}
