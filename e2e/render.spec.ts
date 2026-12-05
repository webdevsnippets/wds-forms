import { test, expect } from '@playwright/test';

test.describe('rendered form', () => {
  test('steps, conditional fields and validation', async ({ page }) => {
    await page.goto('/');
    const form = page.locator('#form form');
    await expect(form.getByText('Step 1 of 2')).toBeVisible();
    await expect(form.getByLabel('Company name')).toBeHidden();

    await form.getByRole('button', { name: 'Next' }).click();
    await expect(form.getByText('This field is required.').first()).toBeVisible();
    await expect(form.getByLabel('Full name')).toBeFocused();

    await form.getByLabel('Full name').fill('Ann Smith');
    await form.getByLabel('Email').fill('ann@example.com');
    await form.getByLabel('Business').check();
    await expect(form.getByLabel('Company name')).toBeVisible();
    await form.getByLabel('Company name').fill('Acme');
    await form.getByRole('button', { name: 'Next' }).click();
    await expect(form.getByText('Step 2 of 2')).toBeVisible();

    await form.getByLabel('Website design').check();
    await form.getByLabel('I agree to the privacy policy').check();
    await form.getByRole('button', { name: 'Send request' }).click();
    await expect(form.getByText('Thank you!')).toBeVisible();
  });

  test('works on a phone @mobile', async ({ page }) => {
    await page.goto('/');
    const name = page.locator('#form').getByLabel('Full name');
    const email = page.locator('#form').getByLabel('Email');
    const a = await name.boundingBox();
    const b = await email.boundingBox();
    expect(b!.y).toBeGreaterThan(a!.y); // columns stack
  });

  test('plain theme form validates on blur', async ({ page }) => {
    await page.goto('/');
    const form = page.locator('#form form');
    await form.getByLabel('Email').fill('not-an-email');
    await form.getByLabel('Full name').focus();
    await expect(form.getByText('Enter a valid email address.')).toBeVisible();
    await expect(form.getByLabel('Email')).toHaveAttribute('aria-invalid', 'true');
    await form.getByLabel('Email').fill('ok@example.com');
    await expect(form.getByText('Enter a valid email address.')).toBeHidden();
  });
});
