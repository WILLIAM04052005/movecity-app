import { describe, expect, it } from 'vitest';
import { formaterTelephone, nettoyerChiffres, telephoneValide } from './telephone';

describe('téléphone', () => {
  it('formate par paires au fil de la saisie', () => {
    expect(formaterTelephone('')).toBe('');
    expect(formaterTelephone('0')).toBe('0');
    expect(formaterTelephone('061')).toBe('06 1');
    expect(formaterTelephone('0612345678')).toBe('06 12 34 56 78');
  });

  it('ignore les caractères non numériques et limite à 10 chiffres', () => {
    expect(nettoyerChiffres('06 12-34.56 78 99')).toBe('0612345678');
  });

  it('accepte seulement les mobiles 06 et 07', () => {
    expect(telephoneValide('0612345678')).toBe(true);
    expect(telephoneValide('0712345678')).toBe(true);
    expect(telephoneValide('0112345678')).toBe(false);
    expect(telephoneValide('061234567')).toBe(false);
    expect(telephoneValide('')).toBe(false);
  });
});
