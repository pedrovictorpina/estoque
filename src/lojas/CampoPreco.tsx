'use client'

import { FieldError, FieldLabel, useField } from '@payloadcms/ui'
import type { NumberFieldClientProps } from 'payload'

import { centavosDoPrecoColado, centavosDosDigitos, formatarPreco } from './moeda'

export default function CampoPreco({ field, path, readOnly }: NumberFieldClientProps) {
  const { value, setValue, disabled, showError, errorMessage } = useField<number | null>({ path })
  const id = `field-${path.replace(/\./g, '__')}`

  return (
    <div className={`field-type number${showError ? ' error' : ''}`}>
      <FieldLabel htmlFor={id} label={field.label} required={field.required} />
      <div className="field-type__wrap">
        <FieldError message={errorMessage} path={path} showError={showError} />
        <input
          id={id}
          name={path}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          spellCheck={false}
          disabled={disabled || readOnly}
          aria-required={field.required}
          aria-invalid={showError}
          placeholder={formatarPreco(0)}
          value={typeof value === 'number' ? formatarPreco(value) : ''}
          style={{ minHeight: 44 }}
          onChange={(event) => {
            const digitos = event.target.value.replace(/\D/g, '')
            const centavos = centavosDosDigitos(digitos)
            if (digitos && centavos === null) return
            const apagando = (event.nativeEvent as InputEvent).inputType?.startsWith('delete')
            setValue(apagando && value === 0 && centavos === 0 ? null : centavos)
          }}
          onPaste={(event) => {
            event.preventDefault()
            const centavos = centavosDoPrecoColado(event.clipboardData.getData('text'))
            if (centavos !== null) setValue(centavos)
          }}
        />
      </div>
    </div>
  )
}
