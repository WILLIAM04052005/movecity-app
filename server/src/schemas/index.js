// ============================================================
// Schémas de validation (zod) : tout ce qui entre dans l'API est vérifié ici.
// ============================================================
const { z } = require('zod');

const id = z.coerce.number().int().positive();
const latitude = z.coerce.number().min(-90).max(90);
const longitude = z.coerce.number().min(-180).max(180);
const statut = z.enum(['disponible', 'en_panne', 'inconnu']);

const auMoinsUnChamp = obj => Object.keys(obj).length > 0;
const MESSAGE_VIDE = { message: 'Fournissez au moins un champ à modifier.' };

const params = { id: z.object({ id }) };

const stations = {
  proches: z.object({
    lat: latitude,
    lon: longitude,
    limit: z.coerce.number().int().min(1).max(20).default(3)
  }),
  creer: z.object({
    nom_station: z.string().trim().min(1).max(120),
    latitude,
    longitude,
    lignes: z.array(z.string().trim().min(1).max(20)).max(20).optional()
  }),
  modifier: z
    .object({
      nom_station: z.string().trim().min(1).max(120),
      latitude,
      longitude,
      lignes: z.array(z.string().trim().min(1).max(20)).max(20)
    })
    .partial()
    .refine(auMoinsUnChamp, MESSAGE_VIDE)
};

const ascenseurs = {
  lister: z.object({ statut: statut.optional(), id_station: id.optional() }),
  stats: z.object({ limite: z.coerce.number().int().min(1).max(20).default(5) }),
  creer: z.object({
    statut: statut.default('inconnu'),
    cause_panne: z.string().trim().min(1).max(200).nullish(),
    id_station: id,
    ref_externe: z.string().trim().min(1).max(50).nullish()
  }),
  modifier: z
    .object({
      statut,
      cause_panne: z.string().trim().min(1).max(200).nullable()
    })
    .partial()
    .refine(auMoinsUnChamp, MESSAGE_VIDE)
};

const auth = {
  login: z.object({
    email: z.string().trim().toLowerCase().max(254),
    password: z.string().min(1).max(200)
  })
};

const geocode = z.object({
  q: z
    .string({ message: 'Adresse requise.' })
    .trim()
    .min(3, { message: 'Adresse trop courte (3 caractères minimum).' })
    .max(200, { message: 'Adresse trop longue.' }),
  lang: z.enum(['fr', 'en']).catch('fr')
});

const stats = {
  usage: z.object({ jours: z.coerce.number().int().min(1).max(365).default(30) })
};

const itineraire = z
  .object({
    lat: latitude,
    lon: longitude,
    mode: z.enum(['transit', 'foot', 'bike', 'car']),
    via_lat: latitude.optional(),
    via_lon: longitude.optional(),
    pmr: z.enum(['0', '1']).default('0').transform(v => v === '1'),
    demo: z.enum(['0', '1']).default('0').transform(v => v === '1')
  })
  .refine(q => (q.via_lat === undefined) === (q.via_lon === undefined), {
    message: 'via_lat et via_lon vont ensemble.'
  });

const sms = z
  .object({
    telephone: z.string().trim().min(10).max(20),
    mode: z.enum(['transit', 'foot', 'bike', 'car']).default('transit'),
    lat: latitude.optional(),
    lon: longitude.optional(),
    via_lat: latitude.optional(),
    via_lon: longitude.optional(),
    pmr: z.boolean().default(false),
    libelle: z.string().trim().min(1).max(200).optional(),
    demo: z.boolean().default(false)
  })
  .refine(b => b.demo || (b.lat !== undefined && b.lon !== undefined && b.libelle !== undefined), {
    message: 'lat, lon et libelle sont requis hors démo.'
  })
  .refine(b => (b.via_lat === undefined) === (b.via_lon === undefined), {
    message: 'via_lat et via_lon vont ensemble.'
  });

const audit = {
  lister: z.object({ limite: z.coerce.number().int().min(1).max(500).default(100) })
};

module.exports = { params, stations, ascenseurs, auth, geocode, stats, audit, itineraire, sms };
