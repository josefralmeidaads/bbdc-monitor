/**
 * Logo do emissor ao lado do ticker, como no Home Broker. Arquivos em `public/logos/` (origem e licença no
 * README de lá); nunca copiados da XP. Decorativa (`alt=""`): o ticker está sempre escrito ao lado.
 */
interface AssetInfo {
  logo: string;
  /** Nome curto do emissor, em caixa alta no cartão (como o app da corretora mostra). */
  issuer: string;
}

const ASSETS: Readonly<Record<string, AssetInfo>> = {
  BBDC3: { logo: "/logos/bbdc.svg", issuer: "Bradesco" },
  BBDC3F: { logo: "/logos/bbdc.svg", issuer: "Bradesco" },
};

export const issuerName = (symbol: string): string | undefined => ASSETS[symbol]?.issuer;

export function AssetLogo({ symbol, size = 20 }: { symbol: string; size?: number }) {
  const src = ASSETS[symbol]?.logo;
  if (!src) return null;
  return <img src={src} alt="" width={size} height={size} className="shrink-0 rounded-full" />;
}
