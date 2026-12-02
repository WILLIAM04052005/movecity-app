export const LONGUEUR_TELEPHONE = 10;

export function nettoyerChiffres(saisie: string): string {
  return saisie.replace(/\D/g, '').slice(0, LONGUEUR_TELEPHONE);
}

export function formaterTelephone(chiffres: string): string {
  return nettoyerChiffres(chiffres).replace(/(\d{2})(?=\d)/g, '$1 ');
}

export function telephoneValide(chiffres: string): boolean {
  return /^0[67]\d{8}$/.test(chiffres);
}
