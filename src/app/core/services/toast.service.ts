import { Injectable, signal } from '@angular/core';
import { ToastMessage } from '../models/faculty.models';

@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly toasts = signal<ToastMessage[]>([]);

  show(text: string, kind: ToastMessage['kind'] = 'info', durationMs = 4200): void {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    this.toasts.update((list) => [...list, { id, text, kind }]);

    if (durationMs > 0) {
      setTimeout(() => this.dismiss(id), durationMs);
    }
  }

  dismiss(id: string): void {
    this.toasts.update((list) => list.filter((item) => item.id !== id));
  }
}
