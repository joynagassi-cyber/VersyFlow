import ts from 'typescript';
/** Parse JSX rather than assuming Route attributes fit on a single line. */
export function declaredRoutePaths(source) {
  const ast = ts.createSourceFile(
    'routes.tsx',
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const paths = new Set();
  function visit(node, parent = '') {
    const opening = ts.isJsxElement(node)
      ? node.openingElement
      : ts.isJsxSelfClosingElement(node)
        ? node
        : null;
    if (opening?.tagName.getText(ast) === 'Route') {
      const attr = opening.attributes.properties.find(
        (p) => ts.isJsxAttribute(p) && p.name.getText(ast) === 'path',
      );
      const own =
        attr?.initializer && ts.isStringLiteral(attr.initializer) ? attr.initializer.text : '';
      const resolved = own.startsWith('/') ? own : `${parent}/${own}`.replace(/\/+/g, '/');
      if (own && !own.includes('*')) paths.add(resolved);
      if (ts.isJsxElement(node)) node.children.forEach((child) => visit(child, resolved));
      return;
    }
    ts.forEachChild(node, (child) => visit(child, parent));
  }
  visit(ast);
  return [...paths];
}
