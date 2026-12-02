import { useState } from 'react';
import { Delete, Eraser, Send } from 'lucide-react';
import { envoyerSms, SmsErreur } from '../api';
import { useKiosk } from '../context/KioskContext';
import type { CleTexte } from '../i18n';
import { formaterTelephone, LONGUEUR_TELEPHONE, telephoneValide } from '../utils/telephone';
import { Modal } from './Modal';

const MESSAGES: Record<SmsErreur['raison'], CleTexte> = {
  numero: 'smsErreurNumero',
  trop_de_requetes: 'smsTropDeDemandes',
  indisponible: 'smsErreurService'
};

const TOUCHES = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

export function SmsItineraire() {
  const { t, persona, recherche, stationChoisie, mode, demo, setSmsOuvert } = useKiosk();
  const [chiffres, setChiffres] = useState('');
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<CleTexte | null>(null);
  const [envoye, setEnvoye] = useState<{ apercu: string | null } | null>(null);

  if (!recherche) return null;

  const valide = telephoneValide(chiffres);
  const fermer = () => setSmsOuvert(false);

  function ajouter(c: string) {
    setErreur(null);
    setChiffres(v => (v.length < LONGUEUR_TELEPHONE ? v + c : v));
  }

  async function envoyer() {
    if (!recherche || !valide || enCours) return;
    setEnCours(true);
    setErreur(null);
    try {
      const reponse = await envoyerSms(
        demo
          ? { telephone: chiffres, demo: true }
          : {
              telephone: chiffres,
              mode,
              lat: recherche.adresse.latitude,
              lon: recherche.adresse.longitude,
              libelle: recherche.adresse.libelle,
              via: stationChoisie ? { lat: stationChoisie.latitude, lon: stationChoisie.longitude } : undefined,
              pmr: persona === 'pmr'
            }
      );
      setChiffres('');
      setEnvoye({ apercu: reponse.simule ? (reponse.texte ?? null) : null });
    } catch (err) {
      setErreur(err instanceof SmsErreur ? MESSAGES[err.raison] : 'smsErreurService');
    } finally {
      setEnCours(false);
    }
  }

  if (envoye) {
    return (
      <Modal titre={t('smsEnvoye')} onClose={fermer}>
        <p>{t('smsEnvoyeTexte')}</p>
        {envoye.apercu && (
          <>
            <p className="meta">{t('smsSimule')}</p>
            <p className="sms-apercu">{envoye.apercu}</p>
          </>
        )}
        <button type="button" className="btn btn--accent" onClick={fermer}>
          {t('fermer')}
        </button>
      </Modal>
    );
  }

  return (
    <Modal titre={t('smsTitre')} onClose={fermer}>
      <p>{t('smsTexte')}</p>

      <div className="sms-numero" role="status" aria-live="polite" aria-label={t('smsNumero')}>
        {chiffres ? formaterTelephone(chiffres) : <span className="sms-vide">06 00 00 00 00</span>}
      </div>

      {erreur && (
        <p className="erreur" role="alert">
          {t(erreur)}
        </p>
      )}

      <div className="clavier" role="group" aria-label={t('smsNumero')}>
        {TOUCHES.map(c => (
          <button key={c} type="button" className="touche" onClick={() => ajouter(c)}>
            {c}
          </button>
        ))}
        <button
          type="button"
          className="touche touche--action"
          aria-label={t('smsEffacerChiffre')}
          onClick={() => setChiffres(v => v.slice(0, -1))}
        >
          <Delete size={30} aria-hidden="true" />
        </button>
        <button type="button" className="touche" onClick={() => ajouter('0')}>
          0
        </button>
        <button
          type="button"
          className="touche touche--action"
          aria-label={t('smsToutEffacer')}
          onClick={() => setChiffres('')}
        >
          <Eraser size={30} aria-hidden="true" />
        </button>
      </div>

      <p className="meta">{t('smsAnonyme')}</p>

      <div className="sms-actions">
        <button type="button" className="btn btn--accent" disabled={!valide || enCours} onClick={envoyer}>
          <Send size={22} aria-hidden="true" />
          {enCours ? t('smsEnvoiEnCours') : t('smsEnvoyer')}
        </button>
        <button type="button" className="btn" onClick={fermer}>
          {t('fermer')}
        </button>
      </div>
    </Modal>
  );
}
