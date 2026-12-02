const config = require('../config/env');
const kiosque = require('../models/kiosque.model');
const itineraires = require('../services/itineraire.service');
const demo = require('../services/demo.service');
const sms = require('../services/sms.service');
const { HttpError, asyncHandler } = require('../utils/http');

exports.envoyer = asyncHandler(async (req, res) => {
  const { telephone, mode, lat, lon, via_lat, via_lon, pmr, libelle, demo: estDemo } = req.body;

  const numero = sms.normaliserTelephone(telephone);
  if (!numero) throw new HttpError(400, 'Numéro de mobile français invalide.');

  let itineraire;
  let destination;
  if (estDemo) {
    if (!config.demo.actif) throw new HttpError(400, 'Cas de démonstration désactivé.');
    const trajet = demo.trajetSenior();
    itineraire = trajet.itineraire;
    destination = trajet.destination.libelle;
  } else {
    const borne = await kiosque.configuration(config.kioskId);
    if (!borne) throw new HttpError(404, 'Borne introuvable.');
    itineraire = await itineraires.calculer({
      mode,
      depart: { lat: borne.latitude, lon: borne.longitude },
      arrivee: { lat, lon },
      via: via_lat !== undefined ? { lat: via_lat, lon: via_lon } : null,
      pmr: pmr === true
    });
    destination = libelle;
  }

  const texte = sms.composerTexte(itineraire, destination);
  const resultat = await sms.envoyer(numero, texte);

  res.json(resultat.simule ? { envoye: true, simule: true, texte: resultat.texte } : { envoye: true, simule: false });
});
