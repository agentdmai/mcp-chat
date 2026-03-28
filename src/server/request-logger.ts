import type { RequestLogEntry } from './types.js';

export class RequestLogger {
  private entries: RequestLogEntry[] = [];
  private maxEntries: number;

  constructor(maxEntries = 50) {
    this.maxEntries = maxEntries;
  }

  add(entry: RequestLogEntry): void {
    this.entries.push(entry);
    if (this.entries.length > this.maxEntries) {
      this.entries.shift();
    }
  }

  getAll(): RequestLogEntry[] {
    return [...this.entries];
  }

  getById(id: string): RequestLogEntry | undefined {
    return this.entries.find(e => e.id === id);
  }

  getLast(): RequestLogEntry | undefined {
    return this.entries[this.entries.length - 1];
  }
}
