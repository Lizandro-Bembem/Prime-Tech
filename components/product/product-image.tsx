import Image from "next/image";
import { Icon } from "@/components/icons";

/** Imagem otimizada (next/image) com fallback elegante quando o produto ainda não tem foto. */
export function ProductImage({
  src,
  alt,
  icon = "box",
  sizes = "(max-width: 768px) 50vw, 25vw",
  priority = false,
  className = "",
}: {
  src?: string | null;
  alt: string;
  icon?: string;
  sizes?: string;
  priority?: boolean;
  className?: string;
}) {
  if (!src) {
    return (
      <div className={`grid h-full w-full place-items-center bg-[radial-gradient(circle_at_50%_40%,rgb(156_15_23/.35),transparent_65%)] ${className}`}>
        <Icon name={icon} size={56} className="text-white/25" strokeWidth={1.3} />
      </div>
    );
  }
  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      priority={priority}
      className={`object-contain p-3 transition-transform duration-500 group-hover:scale-[1.04] ${className}`}
    />
  );
}
