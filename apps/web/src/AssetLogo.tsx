/**
 * Logo do emissor ao lado do ticker, como no Home Broker. Arquivos em `public/logos/` (origem e licença no
 * README de lá); nunca copiados da XP. Decorativa (`alt=""`): o ticker está sempre escrito ao lado.
 */
const LOGOS: Readonly<Record<string, string>> = {
  BBDC3: "/logos/bbdc.svg",
  BBDC3F: "/logos/bbdc.svg",
};

export function AssetLogo({ symbol, size = 20 }: { symbol: string; size?: number }) {
  const src = LOGOS[symbol];
  if (!src) return null;
  return <img src={src} alt="" width={size} height={size} className="shrink-0 rounded-full" />;
}
