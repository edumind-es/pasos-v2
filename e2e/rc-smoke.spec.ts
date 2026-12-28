import { expect, test, type Page } from '@playwright/test';

const DISMISS_UNTIL = String(Date.now() + 1000 * 60 * 60 * 24 * 365);

async function prepareLocalApp(page: Page) {
    await page.addInitScript((dismissedUntil) => {
        localStorage.setItem('pwa-install-dismissed', dismissedUntil);
    }, DISMISS_UNTIL);
}

async function loginExpress(page: Page) {
    await page.goto('/login');
    await page.getByRole('button', { name: 'Entrar sin Registro' }).click();
    await expect(page.getByRole('link', { name: 'Entrar en Pasos Aula' })).toBeVisible();
    await page.getByRole('link', { name: 'Entrar en Pasos Aula' }).click();
    // Lo primero del aula es el horario; el Kanban se abre desde el menú «Vistas».
    await expect(page.getByRole('table', { name: 'Horario semanal' })).toBeVisible();
    await page.getByTitle('Cambiar de vista').click();
    await page.getByRole('menu').getByRole('link', { name: 'Kanban' }).click();
    // La barra es la misma en el hub y en el Kanban: se espera a un control que solo tiene el Kanban.
    await expect(page.getByRole('button', { name: 'Crear desde Markdown' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Mis Tableros' })).toBeVisible();
}

test.beforeEach(async ({ page }) => {
    await prepareLocalApp(page);
});

test('flujo RC: docente puede crear tablero desde plantilla y exportar informe', async ({ page }) => {
    await loginExpress(page);

    // Plantillas vive en el menú de desbordamiento (Más opciones → Herramientas)
    await page.getByTitle('Más opciones').click();
    await page.getByRole('button', { name: 'Plantillas' }).click();
    await expect(page.getByRole('dialog', { name: 'Plantillas y reutilización' })).toBeVisible();

    const firstTemplateCard = page.locator('article').first();
    await firstTemplateCard.getByRole('button', { name: 'Crear tablero' }).click();

    // exact: el selector de tableros también lleva el título en su nombre accesible
    await expect(page.getByRole('button', { name: 'Rutina de la mañana', exact: true })).toBeVisible();

    const reportDownload = page.waitForEvent('download');
    await page.getByTitle('Más opciones').click();
    await page.getByRole('button', { name: 'Informe pedagógico' }).click();
    const report = await reportDownload;
    expect(report.suggestedFilename()).toContain('pasos-informe');
    expect(report.suggestedFilename()).toContain('.html');
});

test('flujo RC: docente puede abrir centro de datos', async ({ page }) => {
    await loginExpress(page);

    await page.getByTitle('Cuenta de usuario').click();
    await page.getByRole('button', { name: 'Centro de datos' }).click();

    await expect(page.getByRole('dialog', { name: 'Centro de datos' })).toBeVisible();
    await expect(page.getByText('Pasos guarda trabajo local en')).toBeVisible();
});

test('flujo RC: compartir con la clase explica que requiere cuenta Pro gratuita', async ({ page }) => {
    await loginExpress(page);

    // En móvil el botón sigue existiendo (solo icono); aquí lo buscamos por su nombre accesible.
    await page.getByRole('button', { name: 'Compartir', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Compartir con la clase' })).toBeVisible();
    // Sin cuenta Pro no se genera ningún código: el que solo abría en este
    // navegador confundía al docente con la clase delante.
    await expect(page.locator('text=/[A-Z]{3}-\\d{4}/')).toHaveCount(0);
    await expect(page.getByText(/cuenta Pro de EDUmind, gratuita/)).toBeVisible();
    await expect(page.getByRole('button', { name: /Entrar con EDUmind Pro/ })).toBeVisible();
});

test('flujo RC: la pagina de codigo repone el guion y rechaza codigos incompletos', async ({ page }) => {
    await prepareLocalApp(page);
    await page.goto('/codigo');
    const caja = page.getByLabel('Código de Acceso');
    await caja.fill('abc1234');
    await expect(caja).toHaveValue('ABC-1234');
    await caja.fill('ab12');
    await expect(page.getByRole('button', { name: 'Acceder' })).toBeDisabled();
});
