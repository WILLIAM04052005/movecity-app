const config = require('../config/env');
const { HttpError } = require('../utils/http');

const LIBELLE_MODE = { foot: 'Marche', bike: 'Velo', car: 'Voiture' };
const LONGUEUR_MAX = 600;

function normaliserTelephone(brut) {
  const chiffres = String(brut || '').replace(/[\s.\-()]/g, '');
  const m = chiffres.match(/^(?:0|\+33|0033)([67]\d{8})$/);
  return m ? `+33${m[1]}` : null;
}

function enAscii(texte) {
  return String(texte || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’‘]/g, "'")
    .replace(/[–—]/g, '-')
    .replace(/[«»“”]/g, '"')
    .replace(/œ/g, 'oe')
    .replace(/[^\x20-\x7E]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function minutes(secondes) {
  return Math.max(1, Math.round(secondes / 60));
}

function kilometres(metres) {
  return `${(metres / 1000).toFixed(1).replace('.', ',')} km`;
}

function composerTexte(itineraire, libelleDestination) {
  const destination = enAscii(libelleDestination).slice(0, 80);
  const entete = `Movecity - Trajet vers ${destination}.`;
  let corps;

  if (itineraire.mode === 'transit') {
    let n = 0;
    corps = itineraire.etapes
      .map(e => {
        n += 1;
        if (e.type === 'transport') {
          const dir = e.direction ? ` dir. ${enAscii(e.direction)}` : '';
          return `${n}) ${enAscii(e.ligne || 'Transport')}${dir} : ${enAscii(e.depuis)} > ${enAscii(e.vers)}`;
        }
        if (e.vers && e.vers === e.depuis) return `${n}) Correspondance ${minutes(e.duree_s)} min a ${enAscii(e.vers)}`;
        const ou = e.vers ? ` vers ${enAscii(e.vers)}` : '';
        return `${n}) Marche ${minutes(e.duree_s)} min${ou}`;
      })
      .join('. ');
  } else {
    corps = `${LIBELLE_MODE[itineraire.mode]} : ${kilometres(itineraire.distance_m)}`;
  }

  const duree = `Duree totale environ ${minutes(itineraire.duree_s)} min.`;
  return `${entete} ${corps}. ${duree}`.slice(0, LONGUEUR_MAX);
}

let envoisDuJour = { jour: '', total: 0 };

function reserverEnvoi() {
  const jour = new Date().toISOString().slice(0, 10);
  if (envoisDuJour.jour !== jour) envoisDuJour = { jour, total: 0 };
  if (envoisDuJour.total >= config.sms.maxParJour) {
    throw new HttpError(429, 'Limite quotidienne d’envois de SMS atteinte.');
  }
  envoisDuJour.total += 1;
}

async function envoyerTwilio(telephone, texte) {
  const { compte, jeton, expediteur } = config.sms.twilio;
  if (!compte || !jeton || !expediteur) {
    console.error('SMS : TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN ou TWILIO_FROM manquant dans .env');
    throw new HttpError(503, 'Service SMS non configuré.');
  }
  const corps = new URLSearchParams({ To: telephone, From: expediteur, Body: texte });
  let reponse;
  try {
    reponse = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${compte}/Messages.json`, {
      method: 'POST',
      headers: {
        authorization: `Basic ${Buffer.from(`${compte}:${jeton}`).toString('base64')}`,
        'content-type': 'application/x-www-form-urlencoded'
      },
      body: corps,
      signal: AbortSignal.timeout(8000)
    });
  } catch (err) {
    console.error('SMS : fournisseur injoignable :', err.message);
    throw new HttpError(503, 'Envoi du SMS indisponible pour le moment.');
  }
  if (!reponse.ok) {
    const detail = await reponse.json().catch(() => ({}));
    const code = Number.isInteger(detail.code) ? ` (code Twilio ${detail.code})` : '';
    console.error(`SMS : le fournisseur a répondu ${reponse.status}${code}`);
    throw new HttpError(503, 'Envoi du SMS indisponible pour le moment.');
  }
}

async function envoyer(telephone, texte) {
  reserverEnvoi();
  if (config.sms.fournisseur === 'twilio') {
    await envoyerTwilio(telephone, texte);
    return { simule: false };
  }
  console.log(`SMS simulé (${texte.length} caractères) : aucun message réel envoyé.`);
  return { simule: true, texte };
}

module.exports = { normaliserTelephone, composerTexte, envoyer, enAscii };
