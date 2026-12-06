import { Injectable, computed, inject, signal } from '@angular/core';
import { AdminSessionUser } from '../models/faculty.models';
import { FacultyApiService } from './faculty-api.service';

const ADMIN_SESSION_KEY = 'faculty_admin_session_v1';

@Injectable({ providedIn: 'root' })
export class AdminAuthService {
  private readonly api = inject(FacultyApiService);

  readonly sessionUser = signal<AdminSessionUser | null>(this.loadSession());
  readonly isAuthenticated = computed(() => this.sessionUser() !== null);

  private loadSession(): AdminSessionUser | null {
    try {
      const raw = localStorage.getItem(ADMIN_SESSION_KEY);
      return raw ? (JSON.parse(raw) as AdminSessionUser) : null;
    } catch {
      return null;
    }
  }

  private persistSession(user: AdminSessionUser | null): void {
    try {
      if (user) {
        localStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(user));
      } else {
        localStorage.removeItem(ADMIN_SESSION_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }

  async signIn(email: string, password: string): Promise<AdminSessionUser> {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      throw new Error('Please enter both your admin email and password.');
    }

    // Attempt optional WARP_Project /Auth/login if available
    try {
      const result = await this.api.login(cleanEmail, password);
      const userObj = (result['user'] || result['User'] || result) as Record<string, unknown>;
      const session: AdminSessionUser = {
        id: 'admin-api',
        name: String(userObj?.['teacher_Name'] ?? userObj?.['name'] ?? 'Faculty Administrator'),
        email: cleanEmail,
        roleLabel: 'Super Admin • API',
        mode: 'api',
      };
      this.sessionUser.set(session);
      this.persistSession(session);
      return session;
    } catch (err) {
      const status = (err as { status?: number })?.status;
      if (status === 401 || status === 400) {
        throw new Error('Invalid administrator credentials.');
      }
    }

    // Fallback when /Auth/login controller is not yet present on WARP_Project
    if (password.length < 4) {
      throw new Error('Password must be at least 4 characters for local admin session.');
    }

    const demoSession: AdminSessionUser = {
      id: 'admin-local',
      name: cleanEmail.startsWith('a.volkov') ? 'Prof. Alexander Volkov' : 'Faculty Administrator',
      email: cleanEmail,
      roleLabel: 'Academic Admin',
      mode: 'demo',
    };
    this.sessionUser.set(demoSession);
    this.persistSession(demoSession);
    return demoSession;
  }

  enterDemoAdmin(): AdminSessionUser {
    const demoSession: AdminSessionUser = {
      id: 'admin-demo',
      name: 'Faculty Administrator',
      email: 'admin@faculty.edu',
      roleLabel: 'Dean / Admin Access',
      mode: 'demo',
    };
    this.sessionUser.set(demoSession);
    this.persistSession(demoSession);
    return demoSession;
  }

  signOut(): void {
    this.sessionUser.set(null);
    this.persistSession(null);
  }
}
