import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@/components/ui/select';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { MemorizationRecord } from '@/domains/memorization/entities';
import type { ReviewLike } from '@/domains/analytics/chart-data';
import { buildForgettingCurve } from '@/domains/analytics/forgetting-curve';
import { bibleBookName } from '@/lib/bible-book-name';

export function ForgettingCurve({
  records,
  logs,
}: {
  records: MemorizationRecord[];
  logs: ReviewLike[];
}) {
  const { t, i18n } = useTranslation();
  const [selected, setSelected] = useState('');
  const now = Date.now();
  const available = records
    .map((record) => ({
      record,
      curve: buildForgettingCurve(record, logs, now),
    }))
    .filter((item) => item.curve);
  const item =
    available.find((item) => item.record.id === selected) ?? available[0];
  const curve = item?.curve;
  const date = (at: number) =>
    new Date(at).toLocaleDateString(
      i18n.resolvedLanguage || i18n.language || 'fr',
      { day: 'numeric', month: 'short' },
    );
  return (
    <section
      className="memory-curve"
      aria-label={t('stats.memoryTitle', 'Comprendre votre mémoire')}
    >
      <div className="memory-curve-heading">
        <div>
          <p className="section-label">FSRS</p>
          <h2 className="font-serif text-2xl">
            {t('stats.memoryTitle', 'Comprendre votre mémoire')}
          </h2>
        </div>
        {item && (
          <label className="flex flex-col gap-1 text-xs text-text-secondary">
            {t('stats.memoryVerse', 'Verset analysé')}
            <Select value={item.record.id} onValueChange={setSelected}>
              <SelectTrigger
                aria-label={t('stats.memoryVerse', 'Verset analysé')}
                className="max-w-full"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {available.map(({ record }) => (
                  <SelectItem key={record.id} value={record.id}>
                    {bibleBookName(
                      record.bookId,
                      i18n.resolvedLanguage || i18n.language || 'fr',
                    )}{' '}
                    {record.chapterNumber}:{record.verseNumber}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
        )}
      </div>
      <p className="mt-2 text-sm text-text-secondary">
        {t(
          'stats.memoryDisclaimer',
          'Probabilité de rappel estimée par FSRS, et non résultat mesuré. Les révisions enregistrées réinitialisent la courbe selon leur stabilité calculée ; un échec peut réduire cette stabilité.',
        )}
      </p>
      {!curve ? (
        <p className="py-10 text-sm text-text-secondary" role="status">
          {t(
            'stats.memoryEmpty',
            'Après une première révision enregistrée, votre courbe apparaîtra ici. Aucune courbe fictive n’est ajoutée.',
          )}
        </p>
      ) : (
        <>
          <div className="mt-5 flex flex-wrap gap-x-8 gap-y-2 text-sm">
            <p>
              {t('stats.memoryNow', 'Rappel estimé aujourd’hui')}{' '}
              <strong>{Math.round(curve.current * 100)} %</strong>
            </p>
            <p>
              {t('stats.memoryFuture', 'Dans 14 jours, sans nouvelle révision')}{' '}
              <strong>{Math.round(curve.forecast * 100)} %</strong>
            </p>
          </div>
          <svg
            viewBox="0 0 720 250"
            role="img"
            aria-label={t(
              'stats.memoryPlot',
              'Courbe de rappel estimé de 0 à 100 %, avec révisions enregistrées et projection sur 14 jours.',
            )}
            className="mt-3 w-full"
            style={{ minHeight: 170 }}
          >
            {(() => {
              const x = (at: number) =>
                45 + ((at - curve.start) / (curve.end - curve.start)) * 650;
              const y = (r: number) => 210 - r * 180;
              const path = (
                points: typeof curve.points,
                key: 'recall' | 'baseline',
              ) =>
                points
                  .map(
                    (p, i) =>
                      `${i ? 'L' : 'M'}${x(p.at).toFixed(2)},${y(p[key]).toFixed(2)}`,
                  )
                  .join(' ');
              return (
                <>
                  <rect
                    x={x(now)}
                    y={25}
                    width={695 - x(now)}
                    height={185}
                    fill="var(--acc)"
                    opacity=".06"
                  />
                  {[0, 0.5, 1].map((r) => (
                    <g key={r}>
                      <line
                        x1="45"
                        x2="695"
                        y1={y(r)}
                        y2={y(r)}
                        stroke="var(--bd)"
                      />
                      <text x="2" y={y(r) + 4} fill="var(--mut)" fontSize="12">
                        {r * 100}%
                      </text>
                    </g>
                  ))}
                  <path
                    d={path(curve.points, 'baseline')}
                    fill="none"
                    stroke="var(--mut)"
                    strokeWidth="2"
                    strokeDasharray="3 5"
                  />
                  <path
                    d={path(
                      curve.points.filter((p) => p.at <= now),
                      'recall',
                    )}
                    fill="none"
                    stroke="var(--acc)"
                    strokeWidth="3"
                  />
                  <path
                    d={path(
                      curve.points.filter((p) => p.at >= now),
                      'recall',
                    )}
                    fill="none"
                    stroke="var(--acc)"
                    strokeWidth="3"
                    strokeDasharray="8 5"
                  />
                  {curve.anchors
                    .filter((a) => a.at >= curve.start && a.recorded)
                    .map((a) => (
                      <circle
                        key={a.at}
                        cx={x(a.at)}
                        cy={y(1)}
                        r="4"
                        fill="var(--acc)"
                      >
                        <title>
                          {date(a.at)} · {a.rating} · {a.stability.toFixed(1)} j
                        </title>
                      </circle>
                    ))}
                  <line
                    x1={x(now)}
                    x2={x(now)}
                    y1="25"
                    y2="210"
                    stroke="var(--mut)"
                    strokeDasharray="2 4"
                  />
                  <text x="45" y="238" fill="var(--mut)" fontSize="12">
                    {date(curve.start)}
                  </text>
                  <text
                    x={x(now)}
                    y="18"
                    textAnchor="middle"
                    fill="var(--mut)"
                    fontSize="12"
                  >
                    {t('stats.memoryToday', 'Aujourd’hui')}
                  </text>
                  <text
                    x="695"
                    y="238"
                    textAnchor="end"
                    fill="var(--mut)"
                    fontSize="12"
                  >
                    {date(curve.end)}
                  </text>
                </>
              );
            })()}
          </svg>
          <ul className="memory-legend text-xs text-text-secondary">
            <li>
              ━ {t('stats.memoryHistory', 'Estimation selon vos révisions')}
            </li>
            <li>
              ┄{' '}
              {t('stats.memoryProjection', 'Projection sans nouvelle révision')}
            </li>
            <li>
              ···{' '}
              {t(
                'stats.memoryBaseline',
                'Sans révision depuis le premier point connu',
              )}
            </li>
            <li>● {t('stats.memoryReview', 'Révision enregistrée')}</li>
          </ul>
          <p className="mt-3 text-xs text-text-muted">
            {t(
              'stats.memoryScope',
              'Historique visible : 30 jours maximum. La référence pointillée conserve la stabilité du premier point connu ; elle n’est pas une mesure ni une garantie de gain. Sans journal, seul le dernier état sauvegardé est projeté.',
            )}
          </p>
        </>
      )}
    </section>
  );
}
