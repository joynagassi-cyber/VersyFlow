import vectorUrl from '@/assets/icons/versyflow-traced.svg?url';
interface LogoProps {
  size?: number;
  className?: string;
  alt?: string;
}
/** VTracer-generated geometry from the original mark, tinted by live tokens.
 * CSS alpha mask keeps the wing detail; no hand-drawn replacement icon. */
export function Logo({
  size = 48,
  className = '',
  alt = 'VersyFlow',
}: LogoProps) {
  return (
    <span
      role={alt ? 'img' : undefined}
      aria-label={alt || undefined}
      aria-hidden={!alt || undefined}
      className={`versyflow-vector-logo ${className}`}
      style={{
        width: size,
        height: size,
        maskImage: `url("${vectorUrl}")`,
        WebkitMaskImage: `url("${vectorUrl}")`,
      }}
    />
  );
}
export default Logo;
