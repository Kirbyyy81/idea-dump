'use client';

import { FormEvent, ReactNode, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { PackagePlus } from 'lucide-react';
import { AppShell } from '@/components/organisms/AppShell';
import { Button } from '@/components/atoms/Button';
import { Card } from '@/components/atoms/Card';
import { Input } from '@/components/atoms/Input';
import { Select } from '@/components/atoms/Select';
import { Textarea } from '@/components/atoms/Textarea';
import { FileUpload } from '@/components/molecules/FileUpload';
import { useAlert } from '@/lib/contexts/AlertContext';
import {
    FilmCameraView as FilmCamera,
    FilmFormat,
    FilmProcessType,
    FilmProductType,
    FilmType,
    filmFormats,
    filmProcessTypeConfig,
    filmProcessTypes,
    filmTypeConfig,
    filmTypes,
} from '@/lib/types';
import { createFilmRoll, listFilmCameras, uploadFilmCover } from '@/lib/film/core/client';
import { FilmProductFields } from '../_components/FilmProductFields';
import { DisposableCameraImage } from '../_components/DisposableCameraImage';
import { filmCatalogForProduct, getFilmLabelImageUrl } from '@/lib/film/catalog';
import Image from 'next/image';
import { cn } from '@/lib/utils';

const CUSTOM_OPTION = '__custom__';

const initialForm = {
    film_name: '',
    brand: '',
    format: '35mm' as FilmFormat,
    film_type: 'NEGATIVE' as FilmType,
    process_type: '' as FilmProcessType | '',
    iso: '400',
    frames_taken: '',
    exposures: '',
    has_flash: null as boolean | null,
    purchase_date: '',
    purchase_price: '',
    camera_id: '',
    notes: '',
};

function FieldRow({
    label,
    children,
    className,
    align = 'center',
}: {
    label: string;
    children: ReactNode;
    className?: string;
    align?: 'center' | 'start';
}) {
    return (
        <label
            className={cn(
                'grid gap-2 md:grid-cols-[132px_minmax(0,1fr)]',
                align === 'start' ? 'md:items-start' : 'md:items-center',
                className
            )}
        >
            <span className={cn('text-sm text-text-secondary md:pt-0', align === 'start' && 'md:pt-2')}>
                {label}
            </span>
            {children}
        </label>
    );
}

export default function NewFilmRollPage() {
    const router = useRouter();
    const { showSuccess, showError } = useAlert();
    const [cameras, setCameras] = useState<FilmCamera[]>([]);
    const [form, setForm] = useState(initialForm);
    const [selectedBrand, setSelectedBrand] = useState('');
    const [selectedFilm, setSelectedFilm] = useState('');
    const [product, setProduct] = useState<FilmProductType>('ROLL');
    const disposable = product === 'DISPOSABLE';
    const nameLabel = disposable ? 'Camera model' : 'Film name';
    const catalog = filmCatalogForProduct(product);
    const brands = [...new Set(catalog.map(entry => entry.brand))];
    const models = catalog.filter(entry => entry.brand === selectedBrand);
    const selectedEntry = models.find(entry => entry.slug === selectedFilm);
    const [touchedFields, setTouchedFields] = useState<Record<'iso' | 'process_type' | 'film_type', boolean>>({
        iso: false,
        process_type: false,
        film_type: false,
    });
    const [coverFile, setCoverFile] = useState<File | null>(null);
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        listFilmCameras()
            .then(setCameras)
            .catch(() => setCameras([]));
    }, []);

    function changeProduct(value: string) {
        if (value === product) return;
        setProduct(value as FilmProductType);
        setSelectedBrand('');
        setSelectedFilm('');
        setCoverFile(null);
        setError(null);
        setTouchedFields({ iso: false, process_type: false, film_type: false });
        setForm(current => ({
            ...initialForm,
            purchase_price: current.purchase_price,
            purchase_date: current.purchase_date,
            notes: current.notes,
        }));
    }

    function handleBrandChange(nextBrand: string) {
        setSelectedBrand(nextBrand);
        setSelectedFilm('');
        setForm(current => ({
            ...current,
            brand: nextBrand === CUSTOM_OPTION ? '' : nextBrand,
            film_name: '',
            has_flash: null,
            exposures: '',
        }));
    }

    function handleFieldTouch(field: 'iso' | 'process_type' | 'film_type') {
        setTouchedFields((current) => ({ ...current, [field]: true }));
    }

    function handleFilmChange(nextFilm: string) {
        setSelectedFilm(nextFilm);
        if (nextFilm === CUSTOM_OPTION || nextFilm === '') {
            setForm(current => ({ ...current, film_name: '', has_flash: null, exposures: '' }));
            return;
        }
        const entry = models.find(candidate => candidate.slug === nextFilm);
        if (entry) {
            setForm((current) => ({
                ...current,
                film_name: entry.name,
                exposures: entry.disposable ? String(entry.disposable.exposures) : current.exposures,
                has_flash: entry.disposable?.flash ?? null,
                brand: entry.brand,
                iso: touchedFields.iso ? current.iso : String(entry.iso),
                process_type: touchedFields.process_type ? current.process_type : entry.process,
                film_type: touchedFields.film_type
                    ? current.film_type
                    : entry.process === 'BW'
                        ? 'BW_NEGATIVE'
                        : entry.process === 'E6'
                            ? 'REVERSAL'
                            : 'NEGATIVE',
            }));
        }
    }

    async function handleSubmit(event: FormEvent) {
        event.preventDefault();
        setIsSaving(true);
        setError(null);

        try {
            const roll = await createFilmRoll({
                ...form,
                product_type: product,
                exposures: form.exposures ? Number(form.exposures) : null,
                iso: Number(form.iso),
                film_type: form.film_type,
                process_type: form.process_type || null,
                frames_taken: Number(form.frames_taken || 0),
                purchase_price: Number(form.purchase_price || 0),
                camera_id: form.camera_id || null,
            });

            try {
                if (coverFile) await uploadFilmCover(roll.id, coverFile);
                showSuccess(disposable ? 'Disposable camera registered.' : 'Film roll registered.', 'Saved');
            } catch {
                showError('Saved to the shelf. The photo upload failed. Retry it from the details page.');
            }
            router.push(`/film/rolls/${roll.id}`);
        } catch (submitError) {
            setError(submitError instanceof Error ? submitError.message : 'Failed to register film roll');
        } finally {
            setIsSaving(false);
        }
    }

    return (
        <AppShell pageTitle={disposable ? "Register a Disposable Camera" : "Register a Film Roll"} contentClassName="film-module p-5 md:p-8">
            <div className="mx-auto max-w-5xl space-y-7">
                {error && <div className="rounded-lg border border-error bg-error-bg px-4 py-3 text-sm text-error">{error}</div>}
                <form onSubmit={handleSubmit}>
                    <Card className="overflow-hidden p-0">
                        <div className="border-b border-border-default bg-bg-hover/50 px-6 py-5">
                            <div className="flex items-center gap-3">
                                <PackagePlus className="text-accent-apricot" size={22} />
                                <div className="min-w-0 flex-1">
                                    <Select
                                        ariaLabel="Product type"
                                        value={product}
                                        onChange={changeProduct}
                                        className="w-full sm:w-60"
                                        options={[
                                            { value: 'ROLL', label: 'Film roll' },
                                            { value: 'DISPOSABLE', label: 'Disposable camera' },
                                        ]}
                                    />
                                </div>
                            </div>
                        </div>
                        <div className="grid grid-cols-1 gap-x-6 gap-y-4 p-6 md:grid-cols-2">
                            <FieldRow label="Brand *">
                                <Select
                                    required
                                    value={selectedBrand}
                                    onChange={handleBrandChange}
                                    ariaLabel="Film brand"
                                    options={[
                                        { value: '', label: 'Select a brand', disabled: true },
                                        ...brands.map((brand) => ({ value: brand, label: brand })),
                                        { value: CUSTOM_OPTION, label: 'Other brand' },
                                    ]}
                                />
                            </FieldRow>
                            {selectedBrand === CUSTOM_OPTION ? (
                                <>
                                    <FieldRow label="Brand name *">
                                        <Input required value={form.brand} onChange={(event) => setForm({ ...form, brand: event.target.value })} />
                                    </FieldRow>
                                    <FieldRow label={nameLabel + ' *'}>
                                        <Input required value={form.film_name} onChange={(event) => setForm({ ...form, film_name: event.target.value })} />
                                    </FieldRow>
                                </>
                            ) : selectedFilm === CUSTOM_OPTION ? (
                                <FieldRow label={nameLabel + ' *'}>
                                    <Input required value={form.film_name} onChange={(event) => setForm({ ...form, film_name: event.target.value })} />
                                </FieldRow>
                            ) : (
                                <FieldRow label={nameLabel + ' *'}>
                                    <Select
                                        required
                                        value={selectedFilm}
                                        onChange={handleFilmChange}
                                        ariaLabel={nameLabel}
                                        disabled={!selectedBrand}
                                        options={[
                                            { value: '', label: selectedBrand ? (disposable ? 'Select a model' : 'Select a film') : 'Select a brand first', disabled: true },
                                            ...models.map((entry) => ({ value: entry.slug, label: entry.name })),
                                            { value: CUSTOM_OPTION, label: disposable ? 'Other model' : 'Other film' },
                                        ]}
                                    />
                                </FieldRow>
                            )}
                            {selectedEntry?.disposable ? (
                                <div className="mx-auto w-56 md:col-span-2">
                                    <DisposableCameraImage brand={selectedEntry.brand} model={selectedEntry.name} />
                                </div>
                            ) : selectedEntry ? (
                                <FieldRow label="Label">
                                    <div className="flex items-center gap-3">
                                        <div className="relative h-20 w-20 overflow-hidden rounded-md border border-border-default bg-bg-subtle">
                                            <Image src={getFilmLabelImageUrl(selectedEntry.slug)} alt={`${selectedEntry.brand} ${selectedEntry.name} label`} fill sizes="80px" unoptimized className="object-contain" />
                                        </div>
                                    </div>
                                </FieldRow>
                            ) : null}
                            <FieldRow label="Format *">
                                <Select value={form.format} onChange={(nextValue) => setForm({ ...form, format: nextValue as FilmFormat })} options={filmFormats.map((format) => ({ value: format, label: format }))} />
                            </FieldRow>
                            <FieldRow label="Film type *">
                                <Select value={form.film_type} onChange={(nextValue) => { handleFieldTouch('film_type'); setForm({ ...form, film_type: nextValue as FilmType }); }} options={filmTypes.map((type) => ({ value: type, label: filmTypeConfig[type].label }))} />
                            </FieldRow>
                            <FieldRow label="Process type">
                                <Select value={form.process_type} onChange={(nextValue) => { handleFieldTouch('process_type'); setForm({ ...form, process_type: nextValue as FilmProcessType | '' }); }} options={[{ value: '', label: 'Processing only' }, ...filmProcessTypes.map((type) => ({ value: type, label: filmProcessTypeConfig[type].label }))]} />
                            </FieldRow>
                            <FieldRow label="ISO *">
                                <Input required type="number" min="1" value={form.iso} onChange={(event) => { handleFieldTouch('iso'); setForm({ ...form, iso: event.target.value }); }} />
                            </FieldRow>
                            <FieldRow label="Frames taken">
                                <Input type="number" min="0" value={form.frames_taken} onChange={(event) => setForm({ ...form, frames_taken: event.target.value })} />
                            </FieldRow>
                            <FieldRow label="Purchase price">
                                <Input type="number" min="0" step="0.01" value={form.purchase_price} onChange={(event) => setForm({ ...form, purchase_price: event.target.value })} />
                            </FieldRow>
                            {!disposable && (
                                <FieldRow label="Camera">
                                    <Select value={form.camera_id} onChange={(nextValue) => setForm({ ...form, camera_id: nextValue })} options={[{ value: '', label: 'Assign later' }, ...cameras.map((camera) => ({ value: camera.id, label: camera.name }))]} />
                                </FieldRow>
                            )}
                            <div className="grid gap-4 md:col-span-2 sm:grid-cols-2 md:grid-cols-3">
                                <FilmProductFields
                                    disposable={disposable}
                                    value={form}
                                    onChange={fields => setForm({ ...form, ...fields })}
                                />
                            </div>
                            <div className="md:col-span-2">
                                <FileUpload
                                    key={product}
                                    label={disposable ? "Camera photo" : "Cover image"}
                                    accept="image/jpeg,image/png,image/webp"
                                    value={coverFile}
                                    onChange={setCoverFile}
                                />
                            </div>
                            <FieldRow label="Purchase notes" className="md:col-span-2" align="start">
                                <Textarea value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} />
                            </FieldRow>
                        </div>
                        <div className="flex justify-end gap-3 border-t border-border-default px-6 py-4">
                            <Button type="button" variant="ghost" onClick={() => router.push('/film')}>Cancel</Button>
                            <Button type="submit" isLoading={isSaving}>Place on Shelf</Button>
                        </div>
                    </Card>
                </form>
            </div>
        </AppShell>
    );
}
