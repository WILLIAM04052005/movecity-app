const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { parserNavitia, parserRoutage, libelleLigne, longueur } = require('../src/services/itineraire.service');
const sms = require('../src/services/sms.service');
const demo = require('../src/services/demo.service');

const navitia = {
  journeys: [
    {
      duration: 780,
      sections: [
        { type: 'waiting', duration: 60 },
        {
          type: 'public_transport',
          duration: 420,
          from: { name: 'Châtelet (Paris)' },
          to: { stop_point: { name: 'Saint-Michel - Notre-Dame (Paris)' } },
          display_informations: { commercial_mode: 'Métro', code: '4', color: 'BB4D98', direction: 'Porte d’Orléans' },
          geojson: { coordinates: [[2.3470, 48.8586], [2.3450, 48.8540], [2.3440, 48.8535]] }
        },
        {
          type: 'transfer',
          duration: 120,
          from: { name: 'Saint-Michel' },
          to: { name: 'Sortie' },
          geojson: { coordinates: [[2.3440, 48.8535], [2.3441, 48.8533]] }
        },
        { type: 'street_network', duration: 0, geojson: { coordinates: [] } }
      ]
    }
  ]
};

describe('Itinéraires : lecture de la réponse PRIM (Navitia)', () => {
  test('étapes transport et marche, lignes nommées comme dans nos données', () => {
    const r = parserNavitia(navitia);
    assert.equal(r.mode, 'transit');
    assert.equal(r.source, 'prim');
    assert.equal(r.duree_s, 780);
    assert.equal(r.etapes.length, 2);
    assert.equal(r.etapes[0].type, 'transport');
    assert.equal(r.etapes[0].ligne, 'M4');
    assert.equal(r.etapes[0].couleur, '#BB4D98');
    assert.equal(r.etapes[0].vers, 'Saint-Michel - Notre-Dame (Paris)');
    assert.equal(r.etapes[1].type, 'marche');
  });

  test('coordonnées converties de [lon, lat] vers [lat, lon]', () => {
    const r = parserNavitia(navitia);
    assert.deepEqual(r.etapes[0].geometrie[0], [48.8586, 2.347]);
  });

  test('la distance totale est la somme des étapes, calculée sur le tracé', () => {
    const r = parserNavitia(navitia);
    assert.equal(r.distance_m, r.etapes[0].distance_m + r.etapes[1].distance_m);
    assert.ok(r.distance_m > 400 && r.distance_m < 800);
  });

  test('réponse vide ou sans trajet → null (jamais un faux itinéraire)', () => {
    assert.equal(parserNavitia(null), null);
    assert.equal(parserNavitia({ journeys: [] }), null);
    assert.equal(parserNavitia({ journeys: [{ sections: [{ type: 'waiting', duration: 30 }] }] }), null);
  });

  test('libellés : métro, RER, autres lignes, couleur invalide ignorée', () => {
    assert.equal(libelleLigne({ commercial_mode: 'Métro', code: '14' }), 'M14');
    assert.equal(libelleLigne({ commercial_mode: 'RER', code: 'B' }), 'RER B');
    assert.equal(libelleLigne({ commercial_mode: 'Tramway', code: 'T3a' }), 'T3a');
    assert.equal(libelleLigne({ commercial_mode: 'Bus' }), null);
    const r = parserNavitia({ journeys: [{ duration: 1, sections: [{ type: 'public_transport', duration: 1, display_informations: { color: 'pasunecouleur', code: '1', commercial_mode: 'Métro' }, geojson: { coordinates: [[2, 48], [2.001, 48]] } }] }] });
    assert.equal(r.etapes[0].couleur, null);
  });
});

describe('Itinéraires : lecture de la réponse de routage (marche, vélo, voiture)', () => {
  const osrm = { routes: [{ distance: 1234.6, duration: 900.2, geometry: { coordinates: [[2.35, 48.86], [2.36, 48.85]] } }] };

  test('distance et durée arrondies, une seule étape du bon type', () => {
    const r = parserRoutage(osrm, 'bike');
    assert.equal(r.distance_m, 1235);
    assert.equal(r.duree_s, 900);
    assert.equal(r.etapes.length, 1);
    assert.equal(r.etapes[0].type, 'velo');
    assert.deepEqual(r.etapes[0].geometrie[1], [48.85, 2.36]);
    assert.equal(parserRoutage(osrm, 'car').etapes[0].type, 'voiture');
    assert.equal(parserRoutage(osrm, 'foot').etapes[0].type, 'marche');
  });

  test('aucune route → null', () => {
    assert.equal(parserRoutage({ routes: [] }, 'foot'), null);
    assert.equal(parserRoutage({}, 'foot'), null);
  });

  test('longueur d’un tracé vide ou d’un seul point = 0', () => {
    assert.equal(longueur([]), 0);
    assert.equal(longueur([[48.85, 2.35]]), 0);
  });
});

describe('Itinéraires : arrêts desservis', () => {
  test('les arrêts de la section transport sont repris avec leurs coordonnées', () => {
    const json = {
      journeys: [
        {
          duration: 300,
          sections: [
            {
              type: 'public_transport',
              duration: 300,
              from: { name: 'A' },
              to: { name: 'C' },
              display_informations: { commercial_mode: 'Métro', code: '7', direction: 'La Courneuve' },
              stop_date_times: [
                { stop_point: { name: 'A', coord: { lat: '48.87', lon: '2.35' } } },
                { stop_point: { name: 'B', coord: { lat: '48.88', lon: '2.36' } } },
                { stop_point: { name: 'C', coord: {} } },
                { stop_point: {} }
              ],
              geojson: { coordinates: [[2.35, 48.87], [2.36, 48.88]] }
            }
          ]
        }
      ]
    };
    const arrets = parserNavitia(json).etapes[0].arrets;
    assert.deepEqual(arrets.map(a => a.nom), ['A', 'B', 'C']);
    assert.equal(arrets[1].latitude, 48.88);
    assert.equal(arrets[2].latitude, null);
  });

  test('section sans liste d’arrêts → tableau vide', () => {
    assert.deepEqual(parserNavitia(navitia).etapes[0].arrets, []);
  });
});

describe('Trajet démo Senior', () => {
  test('Châtelet → Gare de l’Est → Louis Blanc → Buttes Chaumont, avec adresses', () => {
    const { itineraire, destination } = demo.trajetSenior();
    const transports = itineraire.etapes.filter(e => e.type === 'transport');
    assert.deepEqual(transports.map(e => e.ligne), ['M4', 'M7', 'M7bis']);
    assert.deepEqual(
      transports.map(e => e.vers),
      ["Gare de l'Est", 'Louis Blanc', 'Buttes Chaumont']
    );
    assert.equal(transports[0].arrets[1].adresse, 'Rue du 8 Mai 1945, 75010 Paris');
    assert.equal(transports[1].arrets[1].adresse, '204 Rue La Fayette, 75010 Paris');
    assert.equal(transports[2].arrets[1].adresse, '42 Rue du Plateau, 75019 Paris');
    assert.equal(destination.libelle, '42 Rue du Plateau, 75019 Paris');
    assert.equal(itineraire.source, 'demo');
    assert.equal(itineraire.duree_s, itineraire.etapes.reduce((n, e) => n + e.duree_s, 0));
  });
});

describe('Cas démo : reconnaissance de l’adresse tapée', () => {
  test('« 42 rue du Plateau » sous toutes ses écritures, mais pas les autres numéros', () => {
    for (const ok of ['42 Rue du Plateau, 75019 Paris', '42 rue du plateau', '42, RUE DU PLATEAU 75019', '42 bis rue du plateau']) {
      assert.equal(demo.estAdresseDemo(ok), true, ok);
    }
    for (const ok of ['Buttes Chaumont', 'buttes-chaumont', 'Station Buttes Chaumont', 'Parc des Buttes Chaumont', 'butte chaumont Paris']) {
      assert.equal(demo.estAdresseDemo(ok), true, ok);
    }
    for (const non of ['rue de la Butte Chaumont', '12 avenue Buttes Chaumont', 'Chaumont', '4 rue du Plateau', '142 rue du Plateau', '42 rue de Rivoli', '', null]) {
      assert.equal(demo.estAdresseDemo(non), false, String(non));
    }
  });
});

describe('SMS : numéro et texte', () => {
  test('numéros de mobile français acceptés et normalisés', () => {
    assert.equal(sms.normaliserTelephone('06 12 34 56 78'), '+33612345678');
    assert.equal(sms.normaliserTelephone('0712345678'), '+33712345678');
    assert.equal(sms.normaliserTelephone('+33 6 12 34 56 78'), '+33612345678');
    assert.equal(sms.normaliserTelephone('0033612345678'), '+33612345678');
  });

  test('fixes, trop courts, lettres et étrangers refusés', () => {
    for (const mauvais of ['0112345678', '061234567', '06123456789', 'abcdefghij', '', null, '+44 7911 123456']) {
      assert.equal(sms.normaliserTelephone(mauvais), null, String(mauvais));
    }
  });

  test('texte en ASCII pur, lisible sur un vieux téléphone, avec les lignes et les arrêts', () => {
    const { itineraire, destination } = demo.trajetSenior();
    const texte = sms.composerTexte(itineraire, destination.libelle);
    assert.match(texte, /^Movecity - Trajet vers 42 Rue du Plateau, 75019 Paris\./);
    assert.match(texte, /M4 dir\. Porte de Clignancourt : Chatelet > Gare de l'Est/);
    assert.match(texte, /M7bis dir\. Pre Saint-Gervais : Louis Blanc > Buttes Chaumont/);
    assert.match(texte, /Correspondance 3 min a Gare de l'Est/);
    assert.match(texte, /Duree totale environ 26 min\./);
    assert.match(texte, /^[\x20-\x7E]+$/);
    assert.ok(texte.length <= 600);
  });

  test('autres modes : distance seulement', () => {
    const texte = sms.composerTexte({ mode: 'bike', distance_m: 1234, duree_s: 400, etapes: [] }, 'Rue é');
    assert.match(texte, /Velo : 1,2 km/);
    assert.match(texte, /Rue e\./);
  });

  test('enAscii retire accents, guillemets typographiques et caractères exotiques', () => {
    assert.equal(sms.enAscii('Châtelet – «L’Église» œuf ✓'), 'Chatelet - "L\'Eglise" oeuf');
  });
});
