/** Conventional six-dot grip; interaction semantics belong to the button. */
export function DragHandle() {
  return (
    <svg
      aria-hidden="true"
      width="22"
      height="22"
      viewBox="0 0 22 22"
      fill="currentColor"
    >
      {[6, 11, 16].flatMap((y) =>
        [8, 14].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.5" />),
      )}
    </svg>
  );
}
