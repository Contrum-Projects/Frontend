'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useId } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { ErrorDeApi } from '@/compartido/api/errores';
import type { SaludoCumpleanos } from '@/compartido/api/respuestas';
import { Button } from '@/compartido/ui/button';
import { Label } from '@/compartido/ui/label';
import { Spinner } from '@/compartido/ui/spinner';
import { Textarea } from '@/compartido/ui/textarea';
import { useCambiarSaludoCumpleanos } from './consultasCampanas';

/** Largo máximo del texto (MAXIMO_TEXTO_OFERTA de saludo-cumpleanos.ts del backend). */
export const MAXIMO_TEXTO_OFERTA = 1_000;

/** Repite la regla del DTO del backend (configurar-cumpleanos.dto.ts) solo para avisar antes. */
const esquemaOferta = z.object({
  texto: z
    .string()
    .trim()
    .min(1, 'Escribe el texto de la oferta.')
    .max(
      MAXIMO_TEXTO_OFERTA,
      `El texto de la oferta debe tener hasta ${MAXIMO_TEXTO_OFERTA} caracteres.`,
    ),
});

type DatosOferta = z.input<typeof esquemaOferta>;
type SalidaOferta = z.output<typeof esquemaOferta>;

interface PropsFormularioOferta {
  saludo: SaludoCumpleanos;
  /** El administrador activó «Incluir oferta» sin texto guardado: al guardar, queda activa. */
  pideTexto: boolean;
  /** Mientras el interruptor guarda, no se envía otro cambio a la vez. */
  ocupado: boolean;
  alGuardar: () => void;
}

/**
 * Texto de la oferta del saludo de cumpleaños (E12-H5, RF-12.11). El backend exige el texto para
 * activar la oferta y lo conserva aunque esté inactiva. Se guarda con el saludo completo (PUT).
 */
export const FormularioOferta = ({
  saludo,
  pideTexto,
  ocupado,
  alGuardar,
}: PropsFormularioOferta) => {
  const id = useId();
  const cambio = useCambiarSaludoCumpleanos();
  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    reset,
    control,
    formState: { errors, isSubmitting },
  } = useForm<DatosOferta, unknown, SalidaOferta>({
    resolver: zodResolver(esquemaOferta),
    defaultValues: { texto: saludo.oferta.texto ?? '' },
  });

  // Al pedir la oferta sin texto, el foco va al campo para escribirla
  useEffect(() => {
    if (pideTexto) setFocus('texto');
  }, [pideTexto, setFocus]);

  const enviar = async ({ texto }: SalidaOferta) => {
    if (ocupado) return;
    try {
      const guardado = await cambio.mutateAsync({
        ...saludo,
        oferta: { activa: saludo.oferta.activa || pideTexto, texto },
      });
      reset({ texto: guardado.oferta.texto ?? '' });
      alGuardar();
    } catch (error) {
      // 400 es del texto escrito: va junto al campo, sin perder lo escrito
      if (error instanceof ErrorDeApi && error.estado === 400) {
        setError('texto', { type: 'server', message: error.message });
      }
    }
  };

  const largo = useWatch({ control, name: 'texto' }).length;
  const errorCampo = errors.texto?.message;
  const errorGeneral =
    cambio.isError &&
    !(cambio.error instanceof ErrorDeApi && cambio.error.estado === 400)
      ? cambio.error.message
      : null;
  const descritoPor = [
    pideTexto && `${id}-ayuda`,
    `${id}-largo`,
    errorCampo && `${id}-error`,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <form
      onSubmit={handleSubmit(enviar)}
      noValidate
      aria-label="Oferta del saludo"
      className="flex flex-col gap-2"
    >
      <Label htmlFor={`${id}-texto`}>Texto de la oferta</Label>
      {pideTexto && (
        <p id={`${id}-ayuda`} className="texto-pequeno text-texto-secundario">
          Escribe la oferta y guárdala para incluirla en el saludo.
        </p>
      )}
      <Textarea
        id={`${id}-texto`}
        rows={3}
        placeholder="20 % de descuento en toda la tienda durante tu semana de cumpleaños."
        aria-invalid={errorCampo ? true : undefined}
        aria-describedby={descritoPor}
        {...register('texto', { onChange: () => cambio.reset() })}
      />
      <p
        id={`${id}-largo`}
        className="self-end texto-leyenda text-texto-secundario tabular-nums"
      >
        {largo}/{MAXIMO_TEXTO_OFERTA}
      </p>
      {errorCampo && (
        <p id={`${id}-error`} className="texto-pequeno text-estado-error">
          {errorCampo}
        </p>
      )}
      <Button
        type="submit"
        variant="contorno"
        disabled={isSubmitting}
        aria-disabled={ocupado || undefined}
      >
        {isSubmitting && <Spinner aria-hidden />}
        Guardar oferta
      </Button>
      {errorGeneral && (
        <p role="alert" className="texto-pequeno text-estado-error">
          {errorGeneral}
        </p>
      )}
    </form>
  );
};
