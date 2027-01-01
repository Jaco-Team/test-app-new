import Image, { type ImageProps } from 'next/image';

// Ширина колонки .PAGEabout из styles/about/aboutPC.scss на трёх макетах.
export function AboutImage({ alt, ...props }: ImageProps) {
  return (
    <Image
      {...props}
      alt={alt}
      sizes="(max-width: 667px) 83vw, (max-width: 1100px) 64vw, 56.32vw"
    />
  );
}
