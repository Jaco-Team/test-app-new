import { useLayoutEffect, useRef, useState } from 'react';
import { examples, groups, type ButtonExample } from './buttonExamples';
import { buttonStateStyles } from './buttonStateStyles';

const states = [
  ['default', 'Обычное'],
  ['hover', 'Наведение'],
  ['active', 'Нажатие'],
  ['focus-visible', 'Фокус с клавиатуры'],
  ['disabled', 'Недоступно'],
] as const;

const mobileExamples = [...new Set(groups.flatMap(group => group.examples.filter(example => !example.sidebarOnly)))];

export function ButtonStates({ mobile }: { mobile: boolean }) {
  const [selection, setSelection] = useState<ButtonExample>(examples.primary);
  const group = groups.find(entry => entry.examples.includes(selection))!;
  const [styles, setStyles] = useState('');
  const root = useRef<HTMLDivElement>(null);
  const columns = mobile ? [selection] : group.examples;

  useLayoutEffect(() => {
    setStyles(buttonStateStyles(root.current!));
  }, [selection, mobile]);

  return (
    <div className="ds-button-states" ref={root}>
      <style>{styles}</style>
      <div className="ds-button-states__header">
        <h2>Состояния</h2>
        {mobile ? (
          <select aria-label="Вид кнопки" value={selection.title}
            onChange={event => setSelection(mobileExamples[event.currentTarget.selectedIndex])}>
            {groups.map(entry => (
              <optgroup key={entry.title} label={entry.title}>
                {entry.examples.filter(example => !example.sidebarOnly && groups.find(group => group.examples.includes(example)) === entry).map(example =>
                  <option key={example.title}>{example.title}</option>)}
              </optgroup>
            ))}
          </select>
        ) : (
          <div className="ds-button-states__groups" role="group" aria-label="Группа кнопок">
            {groups.map(entry => (
              <button key={entry.title} type="button" aria-pressed={group === entry}
                onClick={() => setSelection(entry.examples.find(example => !example.sidebarOnly)!)}>
                {entry.title}
              </button>
            ))}
          </div>
        )}
      </div>
      <table aria-label={'Состояния кнопок. ' + group.title}>
        <thead>
          <tr>
            <th scope="col">Состояние</th>
            {columns.map(example => <th key={example.title} scope="col">{example.title}</th>)}
          </tr>
        </thead>
        <tbody>
          {states.map(([state, name]) => (
            <tr key={state}>
              <th scope="row">{name}<code>{state === 'default' ? state : ':' + state}</code></th>
              {columns.map(example => {
                const button = example.render(state === 'disabled');
                return (
                  <td key={example.title} aria-label={button ? example.label : undefined}>
                    {button ? <div data-preview={state} data-preview-target={example.target} inert aria-hidden="true">{button}</div>
                      : example.unavailable ?? 'Всегда доступна'}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p>{group.note}</p>
    </div>
  );
}
