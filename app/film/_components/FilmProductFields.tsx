import { DatePicker } from '@/components/atoms/DatePicker';
import { Input } from '@/components/atoms/Input';
import { Select } from '@/components/atoms/Select';

interface ProductFields {
    exposures: string;
    has_flash: boolean | null;
    purchase_date: string;
}

export function FilmProductFields({ disposable, value, onChange }: {
    disposable: boolean;
    value: ProductFields;
    onChange: (fields: Partial<ProductFields>) => void;
}) {
    return (
        <>
            <Input
                label="Exposures"
                type="number"
                min="1"
                step="1"
                value={value.exposures}
                onChange={event => onChange({ exposures: event.target.value })}
            />
            {disposable && (
                <Select
                    label="Built-in flash"
                    ariaLabel="Built-in flash"
                    value={value.has_flash == null ? '' : String(value.has_flash)}
                    onChange={next => onChange({ has_flash: next === '' ? null : next === 'true' })}
                    options={[
                        { value: '', label: 'Unknown' },
                        { value: 'true', label: 'Yes' },
                        { value: 'false', label: 'No' },
                    ]}
                />
            )}
            <DatePicker
                label="Purchase date"
                ariaLabel="Purchase date"
                clearable
                value={value.purchase_date}
                onChange={date => onChange({ purchase_date: date })}
            />
        </>
    );
}
