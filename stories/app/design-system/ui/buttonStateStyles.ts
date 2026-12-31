// Берём правила сайта и MUI вместе с их приоритетами. В образцах нажатия
// указатель остаётся над кнопкой, поэтому одновременно действуют hover и active.
const hover = ':is([data-preview="hover"] *, [data-preview="active"] *)';
const active = ':is([data-preview="active"] *)';
const focus = ':is([data-preview="focus-visible"] *)';
const scope = ':where(.ds-button-states [data-preview]:not([data-preview="default"], [data-preview="disabled"]) button:not(' +
  '[data-preview-target="minus"] button:last-of-type, [data-preview-target="plus"] button:first-of-type))';

function previewRules(rules: CSSRuleList, root: HTMLElement): string {
  const result: string[] = [];
  for (const rule of rules) {
    if (rule instanceof CSSMediaRule) {
      // Наведение мышью можно посмотреть и на сенсорном экране.
      if (rule.conditionText === '(hover: none)') continue;
      const nested = previewRules(rule.cssRules, root);
      if (nested) result.push(rule.conditionText === '(hover: hover)' ? nested : '@media ' + rule.conditionText + '{' + nested + '}');
    } else if (rule instanceof CSSStyleRule) {
      const source = rule.selectorText;
      const selector = source.replaceAll(':hover', hover).replaceAll(':active', active)
        .replaceAll(/:focus-visible|\.Mui-focusVisible/g, focus);
      if (selector === source) continue;
      // Круги «−» и «+» в рекомендациях нарисованы на ::before. Ищем саму
      // кнопку, а псевдоэлемент возвращаем после :is() в итоговом правиле.
      const pseudo = selector.endsWith('::before') ? '::before' : '';
      const scoped = scope + ':is(' + (pseudo ? selector.replaceAll(pseudo, '') : selector) + ')';
      if (root.querySelector(scoped)) result.push(scoped + pseudo + '{' + rule.style.cssText + '}');
    }
  }
  return result.join('\n');
}

export function buttonStateStyles(root: HTMLElement) {
  return Array.from(root.ownerDocument.styleSheets, sheet => {
    if (sheet.disabled || (sheet.href && new URL(sheet.href).origin !== location.origin)) return '';
    return previewRules(sheet.cssRules, root);
  }).join('\n');
}
