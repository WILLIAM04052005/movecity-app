interface Props {
  taille?: 'normal' | 'mini' | 'operateur';
}

export function Logo({ taille = 'normal' }: Props) {
  return <img src="/logo.png" alt="Nexway" className={`marque marque--${taille}`} width={496} height={120} />;
}
