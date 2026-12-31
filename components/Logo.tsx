// Os arquivos da logo ficam em public/logo. Para trocar a arte, basta
// substituir o SVG mantendo o mesmo nome.
const VARIANTS = {
  completa: { src: "/logo/completa.svg", alt: "Larissa Costa - Designer de Sobrancelhas", width: 815, height: 781 },
  nome: { src: "/logo/nome.svg", alt: "Larissa Costa", width: 815, height: 699 },
  lc: { src: "/logo/lc.svg", alt: "Larissa Costa", width: 583, height: 557 }
};

export default function Logo({
  variant = "completa",
  className = ""
}: {
  variant?: keyof typeof VARIANTS;
  className?: string;
}) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img {...VARIANTS[variant]} className={className} />;
}
