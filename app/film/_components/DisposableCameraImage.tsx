import Image from 'next/image';
import { Camera } from 'lucide-react';
import { getDisposableCameraImage } from '@/lib/film/catalog';

interface DisposableCameraImageProps {
    brand: string;
    model: string;
    cover?: string | null;
}

export function DisposableCameraImage({ brand, model, cover }: DisposableCameraImageProps) {
    const src = cover || getDisposableCameraImage(brand, model);
    if (!src) return <Camera aria-hidden="true" className="h-2/3 w-full text-nav-bg" strokeWidth={1} />;

    // Follow the FunSaver body within Kodak's square white product photo.
    const kodak = src === '/film-cameras/kodak-funsaver.jpg';
    return (
        <div className="relative aspect-[1.85] w-full overflow-hidden">
            <Image
                src={src}
                alt={`${brand} ${model} disposable camera`}
                width={600}
                height={325}
                unoptimized
                className={kodak ? 'absolute max-w-none' : 'h-full w-full object-contain'}
                style={kodak ? {
                    width: '113%',
                    height: 'auto',
                    top: '-49%',
                    left: '-6.3%',
                    clipPath: 'polygon(6% 35%, 7% 31%, 10% 27%, 15% 25%, 69% 24.5%, 77% 23.5%, 83% 24%, 89% 26%, 93% 31%, 93.7% 37%, 91% 48%, 91.4% 60%, 90% 66%, 87% 69%, 82% 70.8%, 16% 70.4%, 12% 69.5%, 9% 66%, 8% 61%, 9% 50%, 8% 45%)',
                } : undefined}
            />
        </div>
    );
}
