import Image from "next/image";

export function Gallery({ images }: { images: readonly { src: string; alt: string }[] }) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {images.map((image) => (
        <div key={image.src + image.alt} className="relative h-28 overflow-hidden bg-beige sm:h-36">
          <Image src={image.src} alt={image.alt} fill className="object-cover" sizes="(max-width: 768px) 50vw, 25vw" />
        </div>
      ))}
    </div>
  );
}
