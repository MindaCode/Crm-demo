'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';

/**
 * Uploader del logo White-Label.
 * Sube la imagen al bucket público `branding` de Supabase Storage
 * y devuelve la URL pública. El preview en el sidebar es inmediato
 * porque el padre propaga la URL al ThemeProvider (updateTheme).
 */
export interface LogoUploaderProps {
  logoUrl: string | null;
  onUploaded: (url: string) => void;
}

const MAX_BYTES = 2 * 1024 * 1024; // 2 MB
const TIPOS_PERMITIDOS = ['image/png', 'image/jpeg', 'image/svg+xml', 'image/webp'];

export function LogoUploader({ logoUrl, onUploaded }: LogoUploaderProps) {
  const { toast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [subiendo, setSubiendo] = useState(false);

  async function onFileSelected(file: File) {
    if (!TIPOS_PERMITIDOS.includes(file.type)) {
      toast('Formato no soportado. Usa PNG, JPG, SVG o WebP.', 'error');
      return;
    }
    if (file.size > MAX_BYTES) {
      toast('El logo no debe superar 2 MB', 'error');
      return;
    }

    setSubiendo(true);
    try {
      const supabase = createClient();
      // Nombre único para invalidar la caché del CDN al reemplazar
      const extension = file.name.split('.').pop() ?? 'png';
      const ruta = `logo-${Date.now()}.${extension}`;

      const { error } = await supabase.storage.from('branding').upload(ruta, file, {
        cacheControl: '3600',
        upsert: false,
      });
      if (error) throw new Error(error.message);

      const { data } = supabase.storage.from('branding').getPublicUrl(ruta);
      onUploaded(data.publicUrl);
      toast('Logo subido. Recuerda guardar la configuración.', 'success');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Error al subir el logo', 'error');
    } finally {
      setSubiendo(false);
    }
  }

  return (
    <div className="flex items-center gap-4">
      {/* Preview actual */}
      <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-lg border border-line bg-surface-muted">
        {logoUrl ? (
          <Image src={logoUrl} alt="Logo del negocio" width={64} height={64} className="object-contain" />
        ) : (
          <span className="text-[10px] text-content-secondary">Sin logo</span>
        )}
      </div>

      <div>
        <input
          ref={inputRef}
          type="file"
          accept={TIPOS_PERMITIDOS.join(',')}
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void onFileSelected(file);
            e.target.value = '';
          }}
        />
        <Button variant="secondary" loading={subiendo} onClick={() => inputRef.current?.click()}>
          {logoUrl ? 'Cambiar logo' : 'Subir logo'}
        </Button>
        <p className="mt-1 text-[11px] text-content-secondary">PNG, JPG, SVG o WebP · máx. 2 MB</p>
      </div>
    </div>
  );
}
