import { useState } from 'react';
import { Upload, Trash2, Image as ImageIcon } from 'lucide-react';
import { getStoragePublicUrl, requireSupabase } from '@/lib/supabaseClient';
import { Button } from './Button';

export function ImageUploadField({
  label = 'Image',
  bucket,
  folder = 'uploads',
  value,
  onChange,
  onError,
  accept = 'image/jpeg,image/png,image/webp,image/avif',
  hint,
}) {
  const [uploading, setUploading] = useState(false);

  const previewUrl = getStoragePublicUrl(bucket, value);

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const supabase = requireSupabase();
      const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
      const fileName = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

      const { error: uploadError } = await supabase.storage.from(bucket).upload(fileName, file, {
        upsert: false,
      });

      if (uploadError) throw uploadError;
      onChange?.(fileName);
    } catch (err) {
      onError?.(err.message || 'Image upload failed.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleRemove = async () => {
    if (!value) return;
    try {
      const supabase = requireSupabase();
      await supabase.storage.from(bucket).remove([value]);
    } catch {
      // Clear path reference even if remote object was already deleted
    }
    onChange?.('');
  };

  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-semibold uppercase tracking-wide text-ink-secondary">{label}</span>
      <div className="flex flex-wrap items-center gap-4 rounded-editorial border border-border-soft bg-surface-ivory/50 p-3">
        <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-editorial border border-border-soft bg-surface-white">
          {previewUrl ? (
            <img src={previewUrl} alt={label} className="h-full w-full object-cover" />
          ) : (
            <ImageIcon className="h-6 w-6 text-ink-muted" aria-hidden="true" />
          )}
        </div>
        <div className="flex-1 min-w-[200px]">
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex">
              <input
                type="file"
                accept={accept}
                onChange={handleFileChange}
                disabled={uploading}
                className="sr-only"
              />
              <span className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-editorial border border-border-soft bg-surface-white px-3 text-xs font-medium text-ink-primary hover:bg-surface-warm">
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                {uploading ? 'Uploading...' : value ? 'Replace Image' : 'Upload Image'}
              </span>
            </label>
            {value && (
              <Button variant="ghost" size="sm" onClick={handleRemove} disabled={uploading}>
                <Trash2 className="h-3.5 w-3.5 text-status-error" aria-hidden="true" />
                Remove
              </Button>
            )}
          </div>
          {value && <p className="mt-1.5 text-[11px] text-ink-muted break-all">Path: {value}</p>}
          {hint && <p className="mt-1 text-xs text-ink-secondary">{hint}</p>}
        </div>
      </div>
    </div>
  );
}
