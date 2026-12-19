/** Erreurs de domaine explicites (pas de throw silencieux sur données invalides). */
export type DomainIssue = { code: string; message: string };

export class SermonContextError extends Error {
  readonly issues: DomainIssue[];
  constructor(issues: DomainIssue[]) {
    super(issues.map((i) => `${i.code}: ${i.message}`).join('; '));
    this.name = 'SermonContextError';
    this.issues = issues;
  }
}
