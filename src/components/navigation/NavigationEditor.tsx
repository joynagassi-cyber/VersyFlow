import { DragHandle } from './DragHandle';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  NAVIGATION_PAGES,
  CONTEXTUAL_PAGES,
  FIXED_MOBILE_PATHS,
} from '@/domains/navigation/catalog';
import { useUiStore } from '@/store/ui-store';
import { DuoIcon } from '@/components/ui/DuoIcon';
import { Add01Icon, Cancel01Icon } from '@/components/ui/solar-icons';
import { PageIcon } from './PageIcon';

/** Tap handle, then a destination to insert before it. Pointer drag and keyboard
 * use the same operation; no timing-dependent long press or tiny switches. */
export function NavigationEditor() {
  const { t } = useTranslation();
  const paths = useUiStore((s) => s.mobilePaths),
    set = useUiStore((s) => s.setMobilePath),
    move = useUiStore((s) => s.moveMobilePath);
  const [picked, pick] = useState<string | null>(null),
    [query, search] = useState('');
  const [announcement, announce] = useState('');
  const label = (path: string) => {
    const p = NAVIGATION_PAGES.find((p) => p.path === path)!;
    return t(p.labelKey, p.label);
  };
  const drop = (before: string) => {
    if (picked) {
      move(picked, before);
      announce(t('settingsPolish.moved', 'Ordre enregistré'));
      pick(null);
    }
  };
  const enabled = paths.map((path) =>
    NAVIGATION_PAGES.find((p) => p.path === path)!,
  );
  return (
    <div className="navigation-editor">
      <p className="text-sm text-text-secondary">
        {t(
          'settingsPolish.navigationHelp',
          'Les cinq premières pages sont dans la barre basse. Les suivantes sont dans Plus. Accueil et Bible sont fixes. Touchez une poignée puis la destination souhaitée, ou faites glisser la poignée.',
        )}
      </p>
      <p className="sr-only" role="status">
        {announcement}
      </p>
      {picked && (
        <div className="nav-move-notice" role="status">
          {t(
            'settingsPolish.moveBefore',
            'Choisissez la ligne devant laquelle placer cette page.',
          )}{' '}
          <button type="button" onClick={() => pick(null)}>
            {t('common.cancel', 'Annuler')}
          </button>
        </div>
      )}
      <h3>{t('settingsPolish.navEnabled', 'Vos raccourcis, dans l’ordre')}</h3>
      <ol className="nav-editor-list">
        {enabled.map((page, index) => {
          const fixed = FIXED_MOBILE_PATHS.includes(page.path);
          return (
            <li
              key={page.path}
              data-picked={picked === page.path}
              onDragOver={(e) => {
                if (!fixed) e.preventDefault();
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (!fixed) drop(page.path);
              }}
            >
              <span className="nav-position">{index + 1}</span>
              <PageIcon group={page.group} path={page.path} />
              <button
                type="button"
                className="nav-editor-label"
                disabled={fixed || !picked || picked === page.path}
                onClick={() => drop(page.path)}
              >
                {label(page.path)}
                <small>
                  {fixed
                    ? t('settingsPolish.fixedPage', 'Fixe')
                    : index < 5
                      ? t('settingsPolish.bottomBar', 'Barre basse')
                      : t('settingsPolish.inMore', 'Dans Plus')}
                </small>
              </button>
              {fixed ? (
                <span className="text-xs text-text-secondary">
                  {t('settingsPolish.fixedPage', 'Fixe')}
                </span>
              ) : (
                <>
                  <button
                    type="button"
                    className="nav-handle"
                    draggable
                    aria-pressed={picked === page.path}
                    aria-label={t('settingsPolish.movePage', {
                      defaultValue: 'Déplacer {{page}}',
                      page: label(page.path),
                    })}
                    onDragStart={(e) => {
                      pick(page.path);
                      e.dataTransfer.setData('text/plain', page.path);
                    }}
                    onDragEnd={() => pick(null)}
                    onClick={() =>
                      pick(picked === page.path ? null : page.path)
                    }
                    onKeyDown={(e) => {
                      const target =
                        e.key === 'ArrowUp'
                          ? paths[index - 1]
                          : e.key === 'ArrowDown'
                            ? paths[index + 1]
                            : null;
                      if (target && !FIXED_MOBILE_PATHS.includes(target)) {
                        e.preventDefault();
                        if (e.key === 'ArrowDown') move(target, page.path);
                        else move(page.path, target);
                        announce(t('settingsPolish.moved', 'Ordre enregistré'));
                      }
                    }}
                  >
                    <DragHandle />
                  </button>
                  <button
                    type="button"
                    className="nav-handle"
                    onClick={() => {
                      set(page.path, false);
                      if (picked === page.path) pick(null);
                    }}
                    aria-label={t('settingsPolish.removePage', {
                      defaultValue: 'Retirer {{page}} des raccourcis',
                      page: label(page.path),
                    })}
                  >
                    <DuoIcon icon={Cancel01Icon} size={20} />
                  </button>
                </>
              )}
            </li>
          );
        })}
      </ol>
      {picked && (
        <button
          type="button"
          className="nav-customize"
          onClick={() => drop('__end__')}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            drop('__end__');
          }}
        >
          {t('settingsPolish.moveToEnd', 'Placer à la fin')}
        </button>
      )}
      <label className="nav-search-label">
        {t('settingsPolish.allPages', 'Toutes les pages disponibles')}
        <input
          type="search"
          value={query}
          onChange={(e) => search(e.target.value)}
          placeholder={t('settingsPolish.findPage', 'Rechercher une page')}
        />
      </label>
      <ul className="nav-editor-list">
        {NAVIGATION_PAGES.filter(
          (p) =>
            !paths.includes(p.path) &&
            label(p.path)
              .toLocaleLowerCase()
              .includes(query.toLocaleLowerCase()),
        ).map((page) => (
          <li key={page.path}>
            <PageIcon group={page.group} path={page.path} />
            <span className="nav-editor-label">{label(page.path)}</span>
            <button
              type="button"
              className="nav-handle"
              onClick={() => set(page.path, true)}
              aria-label={t('settingsPolish.addPage', {
                defaultValue: 'Ajouter {{page}} aux raccourcis',
                page: label(page.path),
              })}
            >
              <DuoIcon icon={Add01Icon} size={24} />
            </button>
          </li>
        ))}
      </ul>
      <details className="nav-contextual">
        <summary>
          {t(
            'settingsPolish.contextPages',
            'Écrans liés à un verset, une famille ou une session',
          )}
        </summary>
        <p>
          {t(
            'settingsPolish.contextHelp',
            'Ces écrans sont répertoriés ici mais s’ouvrent depuis leur page parente : leur contenu dépend d’une sélection ou d’une session en cours.',
          )}
        </p>
        <ul>
          {CONTEXTUAL_PAGES.map((p) => (
            <li key={p.path}>
              <code>{p.path}</code>
              <span> → {label(p.entry)}</span>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
