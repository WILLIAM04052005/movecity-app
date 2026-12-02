import type { AdresseTrouvee, Ascenseur, Itineraire, KioskConfig, Langue, ModeTransport, Station } from './types';

async function getJson<T>(url: string): Promise<T> {
  const reponse = await fetch(url);
  if (!reponse.ok) throw new Error(`${url} → HTTP ${reponse.status}`);
  return reponse.json() as Promise<T>;
}

export const chargerConfig = () => getJson<KioskConfig>('/api/kiosk/config');
export const chargerStations = () => getJson<Station[]>('/api/stations');
export const chargerAscenseurs = () => getJson<Ascenseur[]>('/api/ascenseurs');

/** Raisons d'échec d'une recherche d'adresse, traduites ensuite par l'interface. */
export type ErreurGeocodage = 'introuvable' | 'hors_zone' | 'trop_de_requetes' | 'indisponible';

export class GeocodageErreur extends Error {
  constructor(public readonly raison: ErreurGeocodage) {
    super(raison);
  }
}

export async function geocoder(adresse: string, langue: Langue): Promise<AdresseTrouvee> {
  let reponse: Response;
  try {
    reponse = await fetch(`/api/geocode?q=${encodeURIComponent(adresse)}&lang=${langue}`);
  } catch {
    throw new GeocodageErreur('indisponible');
  }
  if (reponse.status === 404 || reponse.status === 400) throw new GeocodageErreur('introuvable');
  if (reponse.status === 422) throw new GeocodageErreur('hors_zone');
  if (reponse.status === 429) throw new GeocodageErreur('trop_de_requetes');
  if (!reponse.ok) throw new GeocodageErreur('indisponible');
  return reponse.json() as Promise<AdresseTrouvee>;
}

export interface DemandeItineraire {
  mode: ModeTransport;
  lat: number;
  lon: number;
  via?: { lat: number; lon: number };
  pmr: boolean;
  demo?: boolean;
}

export async function chargerItineraire(demande: DemandeItineraire): Promise<Itineraire> {
  const params = new URLSearchParams({
    mode: demande.mode,
    lat: String(demande.lat),
    lon: String(demande.lon),
    pmr: demande.pmr ? '1' : '0'
  });
  if (demande.demo && demande.mode === 'transit') params.set('demo', '1');
  if (demande.via && demande.mode === 'transit') {
    params.set('via_lat', String(demande.via.lat));
    params.set('via_lon', String(demande.via.lon));
  }
  return getJson<Itineraire>(`/api/itineraire?${params}`);
}

export type ErreurSms = 'numero' | 'trop_de_requetes' | 'indisponible';

export class SmsErreur extends Error {
  constructor(public readonly raison: ErreurSms) {
    super(raison);
  }
}

export interface DemandeSms {
  telephone: string;
  demo?: boolean;
  mode?: ModeTransport;
  lat?: number;
  lon?: number;
  libelle?: string;
  via?: { lat: number; lon: number };
  pmr?: boolean;
}

export interface ReponseSms {
  envoye: boolean;
  simule: boolean;
  texte?: string;
}

export async function envoyerSms(demande: DemandeSms): Promise<ReponseSms> {
  const corps = {
    telephone: demande.telephone,
    ...(demande.demo
      ? { demo: true }
      : {
          mode: demande.mode,
          lat: demande.lat,
          lon: demande.lon,
          libelle: demande.libelle,
          pmr: demande.pmr ?? false,
          ...(demande.via && demande.mode === 'transit' ? { via_lat: demande.via.lat, via_lon: demande.via.lon } : {})
        })
  };
  let reponse: Response;
  try {
    reponse = await fetch('/api/sms', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(corps)
    });
  } catch {
    throw new SmsErreur('indisponible');
  }
  if (reponse.status === 400) throw new SmsErreur('numero');
  if (reponse.status === 429) throw new SmsErreur('trop_de_requetes');
  if (!reponse.ok) throw new SmsErreur('indisponible');
  return reponse.json() as Promise<ReponseSms>;
}
