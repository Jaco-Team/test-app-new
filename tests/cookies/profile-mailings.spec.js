import { expect, test } from '@playwright/test';

for (const [device, width, height] of [['телефон', 375, 812], ['планшет', 768, 1024], ['ПК', 1440, 900]]) {
  test(`сохранение и отзыв согласия на рассылки — ${device}`, async ({ page, context, baseURL }) => {
    let choice = { enabled: false, document_version: 'qa-v1', revision: 0 };
    let rejectNextSave = true;
    let releaseSave;
    const writes = [];
    const user = { id: 101, name: 'Тест', login: '70000000000', mail: '', spam: 1 };
    const origin = new URL(baseURL).origin;

    await context.route(/^https?:/, async (route) => {
      const request = route.request();
      if (request.method() !== 'POST') {
        if (new URL(request.url()).origin === origin) return route.continue();
        return route.fulfill({ status: 200, contentType: 'text/plain', body: '' });
      }
      const data = new URLSearchParams(request.postData());
      let response = { st: true };
      switch (data.get('type')) {
        case 'check_token':
          response.user = user;
          break;
        case 'get_my_info':
          response = { user: { ...user, mailing_consent: choice }, streets: [] };
          break;
        case 'set_mailing_consent':
          writes.push(Object.fromEntries(data));
          if (rejectNextSave) {
            // Держим запрос до проверки disabled и сохранённого состояния.
            await new Promise((resolve) => { releaseSave = resolve; });
            rejectNextSave = false;
            response = { st: false, text: 'Не удалось сохранить выбор' };
          } else {
            choice = { ...choice, enabled: data.get('enabled') === '1', revision: choice.revision + 1 };
            response.mailing_consent = choice;
          }
          break;
      }
      return route.fulfill({ json: response, headers: { 'Access-Control-Allow-Origin': '*' } });
    });
    await page.addInitScript(() => {
      localStorage.setItem('token', 'test-account');
      localStorage.setItem('modalGoupVK', 'show');
      localStorage.setItem('setCity', JSON.stringify({ name: 'Самара', link: 'samara' }));
    });
    await page.setViewportSize({ width, height });
    await page.goto('/samara/profile');
    const block = page.getByRole('region', { name: 'Рекламные рассылки' });
    const toggle = block.getByRole('switch', { name: 'Хочу получать рассылки с акциями и скидками' });
    await expect(block).toBeVisible();
    await expect(toggle).toBeEnabled();
    await expect(toggle).not.toBeChecked();
    await expect(block.getByRole('link')).toHaveAttribute('href', 'https://jacofood.ru/togliatti/legal');
    const nameField = await page.getByPlaceholder('Имя', { exact: true }).boundingBox();
    const caption = await block.getByText('Хочу получать рассылки с акциями и скидками', { exact: true }).boundingBox();
    const documentLink = await block.getByRole('link').boundingBox();
    expect(Math.abs(caption.x - nameField.x)).toBeLessThan(1);
    expect(Math.abs(documentLink.x - nameField.x)).toBeLessThan(1);
    if (width >= 668) {
      const track = await block.locator('.MuiSwitch-track').boundingBox();
      expect(Math.abs(track.x + track.width - nameField.x - nameField.width)).toBeLessThan(1);
    }
    await page.getByRole('button', { name: 'Установки cookies' }).click();
    await page.getByRole('button', { name: 'Подтвердить' }).click();
    const cookieValue = async () => (await context.cookies()).find(cookie => cookie.name === 'jaco_cookie_choice')?.value;
    const refusal = await cookieValue();

    await toggle.click();
    await expect(toggle).toBeDisabled();
    await expect(block.getByRole('status')).toHaveText('Сохраняем выбор…');
    await expect.poll(() => typeof releaseSave).toBe('function');
    releaseSave();
    await expect(block.getByRole('alert')).toHaveText('Не удалось сохранить выбор');
    await expect(toggle).not.toBeChecked();
    await toggle.click();
    await expect(toggle).toBeChecked();
    await expect(block.getByRole('alert')).toHaveCount(0);
    await page.reload();
    await expect(toggle).toBeChecked();
    await toggle.click();
    await expect(toggle).not.toBeChecked();
    expect(writes.map(({ enabled, revision }) => [enabled, revision])).toEqual([['1', '0'], ['1', '0'], ['0', '1']]);
    expect(await cookieValue()).toBe(refusal);
  });
}
