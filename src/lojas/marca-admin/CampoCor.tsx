'use client'

import { FieldError, FieldLabel, useField } from '@payloadcms/ui'
import type { TextFieldClientProps } from 'payload'

import styles from './marca-admin.module.css'

export default function CampoCor({ field, path, readOnly }: TextFieldClientProps) {
  const { value, setValue, disabled, errorMessage, showError } = useField<string | null>({ path })
  const id = `field-${path}`
  const rotulo = path === 'corSecundaria' ? 'cor secundária' : 'cor da loja'
  const cor = value && /^#[\da-f]{6}$/i.test(value) ? value : '#155e53'

  return (
    <div className={`field-type text${showError ? ' error' : ''}`}>
      <FieldLabel htmlFor={id} label={field.label} required={field.required} />
      <FieldError message={errorMessage} path={path} showError={showError} />
      <div className={styles.corPersonalizada}>
        <input type="color" aria-label={`Escolher ${rotulo}`} value={cor} disabled={disabled || readOnly}
          onChange={(event) => setValue(event.target.value)} />
        <input type="text" id={id} name={path} autoComplete="off" spellCheck={false} placeholder="#155E53"
          maxLength={7} value={value ?? ''} disabled={disabled || readOnly} aria-invalid={showError}
          onChange={(event) => setValue(event.target.value)} />
      </div>
    </div>
  )
}
