import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ModePreference } from '../../core/models/faculty.models';
import { AdminStoreService } from '../../core/services/admin-store.service';
import { FacultyApiService } from '../../core/services/faculty-api.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-diagnostics-page',
  standalone: true,
  imports: [FormsModule],
  template: `
    <section>
      <div class="page-header">
        <div>
          <div class="page-eyebrow">System &bull; WARP_Project</div>
          <h2>API Diagnostics</h2>
        </div>
        <div class="page-actions">
          <button
            type="button"
            class="btn btn-sm"
            [disabled]="store.isProbing()"
            (click)="store.probeEndpoints()"
          >
            {{ store.isProbing() ? 'Probing...' : 'Probe Endpoints' }}
          </button>
          <button
            type="button"
            class="btn btn-sm btn-primary"
            [disabled]="store.isSyncing()"
            (click)="store.syncWithBackend()"
          >
            Sync Dataset
          </button>
        </div>
      </div>

      <div class="diag-top-grid">
        <div class="surface-card panel-pad">
          <h3 style="font-size: 0.96rem; font-weight: 600; margin-bottom: 0.75rem">
            Connection Settings
          </h3>

          <div class="form-group">
            <label for="api-base-input">API Base Prefix</label>
            <div style="display: flex; gap: 0.45rem">
              <input
                id="api-base-input"
                type="text"
                class="form-control mono"
                [(ngModel)]="apiBaseDraft"
                placeholder="/api"
              />
              <button type="button" class="btn btn-sm btn-black" (click)="saveApiBase()">
                Apply
              </button>
            </div>
            <div class="form-hint">
              Default <code class="mono">/api</code> proxies to
              <code class="mono">http://localhost:5057</code> via
              <code class="mono">proxy.conf.json</code>.
            </div>
          </div>

          <div class="form-group" style="margin-bottom: 0">
            <label>Data Mode</label>
            <div class="filter-pills">
              <button
                type="button"
                class="filter-pill"
                [class.active-green]="store.modePreference() === 'auto'"
                (click)="setMode('auto')"
              >
                Auto (API + Demo Fallback)
              </button>
              <button
                type="button"
                class="filter-pill"
                [class.active-black]="store.modePreference() === 'demo'"
                (click)="setMode('demo')"
              >
                Force Demo Mode
              </button>
            </div>
          </div>
        </div>

        <div class="surface-card panel-pad">
          <h3 style="font-size: 0.96rem; font-weight: 600; margin-bottom: 0.75rem">
            HTTP Request Console
          </h3>

          <div style="display: flex; gap: 0.45rem; margin-bottom: 0.75rem; flex-wrap: wrap">
            <select
              class="form-control mono"
              style="width: 105px"
              aria-label="HTTP method"
              [(ngModel)]="consoleMethod"
            >
              <option value="GET">GET</option>
              <option value="POST">POST</option>
              <option value="PUT">PUT</option>
              <option value="DELETE">DELETE</option>
            </select>
            <input
              type="text"
              class="form-control mono"
              style="flex: 1; min-width: 170px"
              [(ngModel)]="consolePath"
              placeholder="/Teachers"
            />
            <button
              type="button"
              class="btn btn-sm btn-primary"
              [disabled]="consoleLoading()"
              (click)="runConsoleRequest()"
            >
              {{ consoleLoading() ? 'Sending...' : 'Send' }}
            </button>
          </div>

          @if (consoleMethod === 'POST' || consoleMethod === 'PUT') {
            <div class="form-group">
              <label for="console-body">JSON Body</label>
              <textarea
                id="console-body"
                rows="3"
                class="form-control mono"
                [(ngModel)]="consoleBody"
              ></textarea>
            </div>
          }

          @if (consoleResult()) {
            <pre class="material-pre" style="max-height: 200px; overflow: auto"><code>{{ consoleResult() }}</code></pre>
          } @else {
            <div style="font-size: 0.81rem; color: var(--ink-muted)">
              Test <code class="mono">/Teachers</code>, <code class="mono">/Students</code>,
              <code class="mono">/Notes</code>, or <code class="mono">/openapi/v1.json</code>.
            </div>
          }
        </div>
      </div>

      <div class="table-card" style="margin-top: 1.15rem">
        <div class="panel-bar">
          <div>
            <h3 style="font-size: 0.95rem; font-weight: 600">
              WARP_Project &harr; Faculty Contract Matrix
            </h3>
            <p style="font-size: 0.77rem; color: var(--ink-muted)">
              Implemented endpoints vs. planned endpoints used by Faculty
            </p>
          </div>
        </div>
        <div class="table-scroll">
          <table class="admin-table">
            <thead>
              <tr>
                <th>Group</th>
                <th>Endpoint</th>
                <th>Status in WARP_Project</th>
                <th>Probe Result</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              @for (item of store.endpointCatalog(); track item.id) {
                <tr>
                  <td>
                    <span class="legend-badge neutral">{{ item.group }}</span>
                  </td>
                  <td>
                    <span class="code-chip">{{ item.method }}</span>
                    <span class="mono" style="font-size: 0.8rem; margin-left: 0.45rem">
                      {{ item.path }}
                    </span>
                  </td>
                  <td>
                    <span
                      class="legend-badge"
                      [class.green]="item.implementedInWarp"
                      [class.amber]="!item.implementedInWarp"
                    >
                      {{ item.implementedInWarp ? 'Implemented' : 'Pending' }}
                    </span>
                  </td>
                  <td>
                    @if (item.lastStatus !== null) {
                      <span
                        class="legend-badge tabular"
                        [class.green]="item.lastStatus >= 200 && item.lastStatus < 300"
                        [class.danger]="item.lastStatus === 0 || item.lastStatus >= 400"
                      >
                        HTTP {{ item.lastStatus }}
                        @if (item.lastLatencyMs !== null) {
                          &bull; {{ item.lastLatencyMs }}ms
                        }
                      </span>
                    } @else {
                      <span style="font-size: 0.77rem; color: var(--ink-muted)">Not probed</span>
                    }
                  </td>
                  <td style="font-size: 0.8rem; color: var(--ink-secondary)">
                    {{ item.description }}
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <div class="table-card" style="margin-top: 1.15rem">
        <div class="panel-bar">
          <h3 style="font-size: 0.95rem; font-weight: 600">
            Session Audit Log ({{ api.auditLogs().length }})
          </h3>
          <button type="button" class="btn btn-xs" (click)="api.clearAuditLogs()">Clear</button>
        </div>
        <div class="table-scroll">
          <table class="admin-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Request</th>
                <th>Status</th>
                <th>Latency</th>
                <th>Detail</th>
              </tr>
            </thead>
            <tbody>
              @for (log of api.auditLogs(); track log.id) {
                <tr>
                  <td class="mono" style="font-size: 0.77rem">{{ log.timestamp }}</td>
                  <td>
                    <span class="code-chip">{{ log.method }}</span>
                    <span class="mono" style="font-size: 0.8rem; margin-left: 0.45rem">
                      {{ log.path }}
                    </span>
                  </td>
                  <td>
                    <span class="legend-badge tabular" [class.green]="log.ok" [class.danger]="!log.ok">
                      {{ log.status || 'OFFLINE' }}
                    </span>
                  </td>
                  <td class="mono tabular" style="font-size: 0.77rem">{{ log.durationMs }}ms</td>
                  <td style="font-size: 0.79rem; color: var(--ink-secondary)">{{ log.detail }}</td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="5" style="text-align: center; color: var(--ink-muted)">
                    No HTTP calls logged in this session yet.
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </section>
  `,
  styles: [
    `
      .diag-top-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 1.15rem;
      }

      @media (max-width: 960px) {
        .diag-top-grid {
          grid-template-columns: 1fr;
        }
      }

      .panel-pad {
        padding: 1.2rem;
      }

      .panel-bar {
        padding: 0.85rem 1rem;
        border-bottom: 1px solid var(--border-light);
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        flex-wrap: wrap;
      }
    `,
  ],
})
export class DiagnosticsPageComponent {
  readonly store = inject(AdminStoreService);
  readonly api = inject(FacultyApiService);
  private readonly toast = inject(ToastService);

  apiBaseDraft = this.api.apiBase();
  consoleMethod: 'GET' | 'POST' | 'PUT' | 'DELETE' = 'GET';
  consolePath = '/Teachers';
  consoleBody = '{}';
  readonly consoleLoading = signal(false);
  readonly consoleResult = signal('');

  saveApiBase(): void {
    this.api.setApiBase(this.apiBaseDraft);
    this.toast.show(`API base updated to ${this.api.apiBase()}.`, 'info');
    void this.store.syncWithBackend();
  }

  setMode(mode: ModePreference): void {
    this.store.setModePreference(mode);
  }

  async runConsoleRequest(): Promise<void> {
    if (this.consoleLoading()) return;
    this.consoleLoading.set(true);
    try {
      let parsedBody: unknown;
      if (this.consoleMethod === 'POST' || this.consoleMethod === 'PUT') {
        parsedBody = JSON.parse(this.consoleBody || '{}');
      }
      const res = await this.api.rawRequest<unknown>(
        this.consoleMethod,
        this.consolePath,
        parsedBody
      );
      this.consoleResult.set(
        `// HTTP ${res.status} (${res.durationMs}ms)\n` + JSON.stringify(res.data, null, 2)
      );
    } catch (err) {
      this.consoleResult.set(
        err instanceof Error ? `// Error: ${err.message}` : '// Request failed'
      );
    } finally {
      this.consoleLoading.set(false);
    }
  }
}
