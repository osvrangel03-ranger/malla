import { useState } from 'react';
import { cleanPhone, formatPhone } from '../lib/format';
import { forgetPhone, savedPhones } from '../lib/phones';
import { CloseIcon } from './Icons';

type PhoneFieldProps = {
  userId: string;
  value: string;
  onChange: (value: string) => void;
  hint: string;
  required?: boolean;
};

/** WhatsApp con los números que ya se usaron: se tocan para ponerlos o se borran. */
export function PhoneField({ userId, value, onChange, hint, required = false }: PhoneFieldProps) {
  const [saved, setSaved] = useState(() => savedPhones(userId));
  const digits = cleanPhone(value);
  return (
    <div className="phone-field">
      <label>
        {required ? 'WhatsApp' : 'WhatsApp (opcional)'}
        <input
          type="tel"
          inputMode="tel"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="10 dígitos"
          autoComplete="off"
          required={required}
        />
        <small>{hint}</small>
      </label>
      {saved.length ? (
        <ul className="phone-list" aria-label="Números guardados">
          {saved.map((phone) => (
            <li key={phone} className={phone === digits ? 'is-active' : ''}>
              <button
                type="button"
                aria-pressed={phone === digits}
                onClick={() => onChange(formatPhone(phone))}
              >
                {formatPhone(phone)}
              </button>
              <button
                type="button"
                aria-label={`Olvidar el ${formatPhone(phone)}`}
                onClick={() => {
                  forgetPhone(userId, phone);
                  setSaved(savedPhones(userId));
                  if (phone === digits) onChange('');
                }}
              >
                <CloseIcon size={16} />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
