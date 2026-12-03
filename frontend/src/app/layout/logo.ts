import { Component } from '@angular/core';

/** Marque de ParcOps : trois unités d'une baie de serveurs. */
@Component({
  selector: 'app-logo',
  template: `
    <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
      <rect x="1" y="2" width="20" height="5" rx="1.5" fill="currentColor" />
      <rect x="1" y="8.5" width="20" height="5" rx="1.5" fill="currentColor" opacity="0.55" />
      <rect x="1" y="15" width="20" height="5" rx="1.5" fill="currentColor" opacity="0.25" />
      <circle cx="17.5" cy="4.5" r="1" fill="#fff" />
    </svg>
    <span>ParcOps</span>
  `,
  host: { class: 'logo' },
})
export class Logo {}
