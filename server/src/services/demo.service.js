const { normaliser } = require('../utils/texte');

const COULEURS = { M4: '#BE418D', M7: '#FA9ABA', M7bis: '#6ECA97' };

const PLACES = {
  chatelet: { nom: 'Châtelet', adresse: 'Place du Châtelet, 75001 Paris', latitude: 48.8584, longitude: 2.347 },
  gareEst: { nom: "Gare de l'Est", adresse: 'Rue du 8 Mai 1945, 75010 Paris', latitude: 48.8769, longitude: 2.3592 },
  louisBlanc: { nom: 'Louis Blanc', adresse: '204 Rue La Fayette, 75010 Paris', latitude: 48.8812, longitude: 2.3649 },
  buttesChaumont: { nom: 'Buttes Chaumont', adresse: '42 Rue du Plateau, 75019 Paris', latitude: 48.8784, longitude: 2.3813 }
};

const DESTINATION = {
  libelle: '42 Rue du Plateau, 75019 Paris',
  latitude: PLACES.buttesChaumont.latitude,
  longitude: PLACES.buttesChaumont.longitude
};

function point(p) {
  return [p.latitude, p.longitude];
}

function distance(a, b) {
  const rad = Math.PI / 180;
  const dLat = (b.latitude - a.latitude) * rad;
  const dLon = (b.longitude - a.longitude) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin(dLon / 2) ** 2;
  return Math.round(6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h)));
}

function metro(ligne, direction, depuis, vers, duree_s) {
  return {
    type: 'transport',
    ligne,
    couleur: COULEURS[ligne],
    direction,
    depuis: depuis.nom,
    vers: vers.nom,
    distance_m: distance(depuis, vers),
    duree_s,
    arrets: [depuis, vers],
    geometrie: [point(depuis), point(vers)]
  };
}

function correspondance(lieu, duree_s) {
  return {
    type: 'marche',
    depuis: lieu.nom,
    vers: lieu.nom,
    distance_m: 120,
    duree_s,
    geometrie: [point(lieu), point(lieu)]
  };
}

function trajetSenior() {
  const etapes = [
    metro('M4', 'Porte de Clignancourt', PLACES.chatelet, PLACES.gareEst, 420),
    correspondance(PLACES.gareEst, 180),
    metro('M7', 'La Courneuve - 8 Mai 1945', PLACES.gareEst, PLACES.louisBlanc, 300),
    correspondance(PLACES.louisBlanc, 180),
    metro('M7bis', 'Pré Saint-Gervais', PLACES.louisBlanc, PLACES.buttesChaumont, 480)
  ];
  return {
    destination: DESTINATION,
    itineraire: {
      mode: 'transit',
      source: 'demo',
      distance_m: etapes.reduce((n, e) => n + e.distance_m, 0),
      duree_s: etapes.reduce((n, e) => n + e.duree_s, 0),
      etapes
    }
  };
}

function estAdresseDemo(texte) {
  const t = normaliser(texte);
  return (
    /(^| )42( bis)?( rue)?( du)? plateau( |$)/.test(t) ||
    /^(station |metro |m7bis |parc des |parc )?buttes? chaumont( paris| 75019)?$/.test(t)
  );
}

module.exports = { trajetSenior, estAdresseDemo, DESTINATION };
