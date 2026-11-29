import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  LOCAL_COVERS,
  searchCoverImages,
  validCover,
  type CoverImage,
} from '@/services/cover-images';

export function ProfileCover({ owner }: { owner: string }) {
  const { t } = useTranslation();
  const key = `versyflow:profile:cover:${owner}`;
  const initial = () => {
    try {
      const value: unknown = JSON.parse(localStorage.getItem(key) || 'null');
      return validCover(value) ? value : LOCAL_COVERS[0];
    } catch {
      return LOCAL_COVERS[0];
    }
  };
  const [request, retry] = useState(0);
  const [cover, setCover] = useState<CoverImage>(initial),
    [open, setOpen] = useState(false),
    [query, setQuery] = useState(''),
    [term, search] = useState('mountain landscape'),
    [images, setImages] = useState<CoverImage[]>([]),
    [status, setStatus] = useState('idle'),
    [error, setError] = useState(''),
    [failed, fail] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => {
    setCover(initial());
    fail(false);
    setError('');
  }, [key]); // owner-scoped; never copy another profile's selection.
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    setStatus('loading');
    setImages([]);
    searchCoverImages(term, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setImages(result);
          setStatus(result.length ? 'ready' : 'empty');
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus('error');
      });
    return () => controller.abort();
  }, [open, term, request]);
  const choose = (next: CoverImage) => {
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setCover(next);
      fail(false);
      setError('');
      setOpen(false);
    } catch {
      setError(
        t(
          'settingsPolish.coverSaveError',
          'Stockage plein : votre ancienne couverture est conservée.',
        ),
      );
    }
  };
  const upload = async (selected: File | undefined) => {
    if (!selected) return;
    if (
      !['image/jpeg', 'image/png', 'image/webp'].includes(selected.type) ||
      selected.size > 8 * 1024 * 1024
    ) {
      setError(
        t(
          'settingsPolish.coverFileError',
          'Choisissez une image JPEG, PNG ou WebP de moins de 8 Mo.',
        ),
      );
      return;
    }
    const url = URL.createObjectURL(selected);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      const canvas = document.createElement('canvas');
      const ratio = Math.min(1, 1600 / image.width, 1600 / image.height);
      canvas.width = Math.round(image.width * ratio);
      canvas.height = Math.round(image.height * ratio);
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('canvas');
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      choose({
        url: canvas.toDataURL('image/jpeg', 0.82),
        title: t('settingsPolish.personalCover', 'Couverture personnelle'),
        artist: '',
        license: '',
        source: '',
      });
    } catch {
      setError(
        t(
          'settingsPolish.coverFileError',
          'Choisissez une image JPEG, PNG ou WebP de moins de 8 Mo.',
        ),
      );
    } finally {
      URL.revokeObjectURL(url);
    }
  };
  return (
    <>
      <div className="profile-cover">
        <img
          src={failed ? LOCAL_COVERS[0].url : cover.url}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => fail(true)}
        />
        <button type="button" onClick={() => setOpen(true)}>
          {t('settingsPolish.editCover', 'Changer la couverture')}
        </button>
      </div>
      {cover.source && (
        <p className="profile-cover-credit">
          <a href={cover.source} target="_blank" rel="noopener noreferrer">
            {cover.artist || cover.title} · Wikimedia Commons
          </a>
          {' · '}
          <a
            href={cover.licenseUrl || cover.source}
            target="_blank"
            rel="noopener noreferrer"
          >
            {cover.license}
          </a>
          {' · '}
          {t('settingsPolish.coverCropped', 'Image recadrée')}
        </p>
      )}
      {failed && (
        <p role="status" className="text-sm text-text-secondary">
          {t(
            'settingsPolish.coverUnavailable',
            'Image distante indisponible : couverture locale affichée.',
          )}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-error">
          {error}
        </p>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="cover-dialog">
          <DialogTitle>
            {t('settingsPolish.editCover', 'Changer la couverture')}
          </DialogTitle>
          <DialogDescription>
            {t(
              'settingsPolish.coverPrivacy',
              'Recherche publique Wikimedia Commons, sans compte ni clé. La recherche transmet vos mots-clés à Wikimedia ; choisir une image charge celle-ci depuis leurs serveurs.',
            )}
          </DialogDescription>
          {error && (
            <p role="alert" className="text-sm text-error">
              {error}
            </p>
          )}
          <h3>
            {t('settingsPolish.localCovers', 'Sélection disponible hors ligne')}
          </h3>
          <div className="cover-gallery">
            {LOCAL_COVERS.map((image) => (
              <button
                type="button"
                key={image.url}
                onClick={() => choose(image)}
                aria-label={image.title}
              >
                <img src={image.url} alt="" />
                <span>{image.title}</span>
              </button>
            ))}
          </div>
          <button
            type="button"
            className="cover-upload"
            onClick={() => file.current?.click()}
          >
            {t('settingsPolish.uploadCover', 'Importer ma propre image')}
          </button>
          <input
            ref={file}
            aria-label={t(
              'settingsPolish.uploadCover',
              'Importer ma propre image',
            )}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            hidden
            onChange={(e) => {
              void upload(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <form
            className="cover-search"
            onSubmit={(e) => {
              e.preventDefault();
              search(query.trim() || 'mountain landscape');
              retry((value) => value + 1);
            }}
          >
            <label htmlFor="cover-query">
              {t('settingsPolish.searchCover', 'Rechercher une couverture')}
            </label>
            <div>
              <input
                id="cover-query"
                aria-label={t(
                  'settingsPolish.searchCover',
                  'Rechercher une couverture',
                )}
                maxLength={100}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t(
                  'settingsPolish.coverPlaceholder',
                  'Montagnes, forêt, mer…',
                )}
              />
              <button type="submit">{t('common.search', 'Rechercher')}</button>
            </div>
          </form>
          {status === 'loading' && (
            <p role="status">
              {t('settingsPolish.coverLoading', 'Recherche des images…')}
            </p>
          )}
          {status === 'error' && (
            <p role="status">
              {t(
                'settingsPolish.coverNetwork',
                'Le service d’images est indisponible. Réessayez ou choisissez une image locale.',
              )}
            </p>
          )}
          {status === 'empty' && (
            <p role="status">
              {t(
                'settingsPolish.coverEmpty',
                'Aucune couverture réutilisable trouvée. Essayez des mots-clés en anglais.',
              )}
            </p>
          )}
          <div className="cover-gallery">
            {images.map((image) => (
              <button
                type="button"
                key={image.url}
                onClick={() => choose(image)}
                aria-label={image.title}
              >
                <img
                  loading="lazy"
                  src={image.url}
                  alt=""
                  referrerPolicy="no-referrer"
                />
                <span>{image.title}</span>
                <small>
                  {image.artist} · {image.license}
                </small>
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
