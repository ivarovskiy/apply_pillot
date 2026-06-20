import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { I18nProvider, useI18n } from './I18nProvider';

function Probe() {
  const { t, locale, setLocale } = useI18n();
  return (
    <div>
      <span data-testid="overview">{t('nav.overview')}</span>
      <span data-testid="locale">{locale}</span>
      <button type="button" onClick={() => setLocale('en')}>
        en
      </button>
    </div>
  );
}

beforeEach(() => localStorage.clear());
afterEach(() => localStorage.clear());

describe('i18n', () => {
  it('defaults to Ukrainian and translates', () => {
    render(
      <I18nProvider>
        <Probe />
      </I18nProvider>,
    );
    expect(screen.getByTestId('locale')).toHaveTextContent('uk');
    expect(screen.getByTestId('overview')).toHaveTextContent('Огляд');
  });

  it('switches locale and persists the choice', () => {
    render(
      <I18nProvider>
        <Probe />
      </I18nProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'en' }));
    expect(screen.getByTestId('overview')).toHaveTextContent('Overview');
    expect(localStorage.getItem('applypilot.locale')).toBe('en');
  });

  it('falls back to English when no provider is mounted', () => {
    render(<Probe />);
    expect(screen.getByTestId('overview')).toHaveTextContent('Overview');
  });
});
