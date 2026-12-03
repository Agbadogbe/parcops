export type Role = 'admin' | 'lecteur';
export type Environnement = 'production' | 'preproduction' | 'developpement';
export type Statut = 'actif' | 'maintenance' | 'hors_service';

export interface Utilisateur {
  id: number;
  email: string;
  nom: string;
  role: Role;
}

export interface Jeton {
  access_token: string;
  token_type: string;
  utilisateur: Utilisateur;
}

export type RoleInterface = 'administration' | 'service' | 'sauvegarde';

export interface InterfaceReseau {
  nom: string;
  adresse_ip: string;
  role: RoleInterface;
}

export interface ServeurDonnees {
  nom: string;
  adresse_ip: string;
  systeme: string;
  environnement: Environnement;
  groupe: string;
  statut: Statut;
  utilisateur_ssh: string;
  port_ssh: number;
  cpu: number | null;
  ram_go: number | null;
  description: string | null;
  etiquettes: string[];
  interfaces: InterfaceReseau[];
}

export interface Serveur extends ServeurDonnees {
  id: number;
  derniere_verification: string | null;
  joignable: boolean | null;
  cree_le: string;
  modifie_le: string;
}

export interface Page<T> {
  total: number;
  elements: T[];
}

export type ColonneTri = 'nom' | 'adresse_ip' | 'systeme' | 'environnement' | 'groupe' | 'statut' | 'modifie_le';

export interface Tri {
  colonne: ColonneTri;
  ordre: 'asc' | 'desc';
}

export interface FiltresServeurs {
  recherche?: string;
  environnement?: Environnement | '';
  statut?: Statut | '';
  groupe?: string;
  page?: number;
  taille?: number;
  tri?: ColonneTri;
  ordre?: 'asc' | 'desc';
}

/** Événements diffusés par POST /api/serveurs/verifications. */
export type EvenementVerification =
  | { type: 'debut'; total: number }
  | { type: 'resultat'; id: number; nom: string; joignable: boolean; duree_ms: number; derniere_verification: string }
  | { type: 'fin'; total: number; joignables: number };

export interface Statistiques {
  total: number;
  injoignables: number;
  par_environnement: Record<string, number>;
  par_statut: Record<string, number>;
  par_groupe: Record<string, number>;
  par_systeme: Record<string, number>;
}

export interface Evenement {
  id: number;
  date: string;
  auteur: string;
  action: string;
  cible: string;
}

export const ENVIRONNEMENTS: { valeur: Environnement; libelle: string }[] = [
  { valeur: 'production', libelle: 'Production' },
  { valeur: 'preproduction', libelle: 'Préproduction' },
  { valeur: 'developpement', libelle: 'Développement' },
];

export const STATUTS: { valeur: Statut; libelle: string }[] = [
  { valeur: 'actif', libelle: 'Actif' },
  { valeur: 'maintenance', libelle: 'Maintenance' },
  { valeur: 'hors_service', libelle: 'Hors service' },
];

export const ROLES_INTERFACE: { valeur: RoleInterface; libelle: string }[] = [
  { valeur: 'administration', libelle: 'Administration' },
  { valeur: 'service', libelle: 'Service' },
  { valeur: 'sauvegarde', libelle: 'Sauvegarde' },
];

export function libelle(liste: { valeur: string; libelle: string }[], valeur: string): string {
  return liste.find((e) => e.valeur === valeur)?.libelle ?? valeur;
}
