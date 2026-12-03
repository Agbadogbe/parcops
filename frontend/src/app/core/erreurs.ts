import { HttpErrorResponse } from '@angular/common/http';

/** Transforme une erreur HTTP de FastAPI en message lisible. */
export function messageErreur(erreur: unknown): string {
  if (!(erreur instanceof HttpErrorResponse)) return 'Erreur inattendue.';
  if (erreur.status === 0) return "L'API ne répond pas. Est-elle démarrée ?";
  const detail = erreur.error?.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail) && detail.length) {
    return detail.map((d: { loc?: unknown[]; msg?: string }) => `${d.loc?.at(-1) ?? ''} : ${d.msg ?? ''}`).join(' · ');
  }
  return `Erreur ${erreur.status}`;
}
