import ts from 'typescript';

/** Potential runtime references, including data-driven keys and templates.
 * These are candidates, not proof of usage or an exhaustive runtime inventory.
 * Callers must exclude dictionary declarations themselves from the source set.
 */
export function referencedLocaleKeys(
  source: string,
  declared: ReadonlySet<string>,
): Set<string> {
  const ast = ts.createSourceFile(
    'source.tsx',
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const found = new Set<string>();
  const escape = (text: string): string =>
    text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  function visit(node: ts.Node): void {
    if (ts.isStringLiteralLike(node) && declared.has(node.text)) {
      found.add(node.text);
      // i18next resolves these suffixes internally from a referenced base key.
      for (const category of ['zero', 'one', 'two', 'few', 'many', 'other']) {
        const plural = `${node.text}_${category}`;
        if (declared.has(plural)) found.add(plural);
      }
    }
    if (
      ts.isTemplateExpression(node) &&
      ts.isCallExpression(node.parent) &&
      node.parent.arguments[0] === node &&
      /^(?:t|tFor|i18n\.t|i18next\.t)$/.test(
        node.parent.expression.getText(ast),
      )
    ) {
      // An interpolation can supply a segment, but cannot consume separators.
      const pattern =
        '^' +
        escape(node.head.text) +
        node.templateSpans
          .map((span) => '[^.]+?' + escape(span.literal.text))
          .join('') +
        '$';
      const matcher = new RegExp(pattern);
      for (const key of declared) if (matcher.test(key)) found.add(key);
    }
    ts.forEachChild(node, visit);
  }
  visit(ast);
  return found;
}
