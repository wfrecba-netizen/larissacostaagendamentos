/**
 * Recriação tipográfica da logo física (placa dourada na parede do
 * studio): monograma "LC" + nome + tagline, nas mesmas cores douradas
 * já usadas no resto do site. Não é uma foto vetorizada — a foto da
 * placa tem reflexo e textura da parede que ficam ruins em vetor; esta
 * versão fica nítida em qualquer tamanho de tela.
 */
export default function Logo({ size = "md" }: { size?: "sm" | "md" }) {
  const monogramSize = size === "sm" ? "text-4xl" : "text-6xl";
  const nameSize = size === "sm" ? "text-xl" : "text-3xl";
  const taglineSize = size === "sm" ? "text-[10px]" : "text-xs";

  return (
    <div className="flex flex-col items-center">
      <span className={`font-pinyon leading-none text-gold-600 ${monogramSize}`}>LC</span>
      <span className={`font-playfair font-bold tracking-wide text-gold-700 ${nameSize} -mt-1`}>
        Larissa Costa
      </span>
      <span className={`font-cormorant uppercase tracking-[0.35em] text-neutral-500 ${taglineSize} mt-1`}>
        Sobrancelhas &amp; Estética
      </span>
    </div>
  );
}

/** Versão compacta, lado a lado, para barras de navegação. */
export function LogoInline() {
  return (
    <div className="flex items-baseline gap-2">
      <span className="font-pinyon text-2xl leading-none text-gold-600">LC</span>
      <span className="font-playfair font-bold text-neutral-800">Larissa Costa</span>
    </div>
  );
}
