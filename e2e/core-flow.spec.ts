import { expect, test } from '@playwright/test';

test.describe('HarpStudio Web core flows', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem('harpstudio_onboarded_v1', '1');
      window.localStorage.setItem('harpstudio_experience_mode_v1', 'studio');
    });
  });

  test('selects harmonica key, runs follow-along practice, and opens tab sheet export gate', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'HarpStudio' })).toBeVisible();

    // 1. 切换体验模式（引导 <-> 工作台）
    const modeGroup = page.getByRole('group', { name: '界面复杂度模式' });
    const guidedBtn = modeGroup.getByRole('button', { name: '引导' });
    await expect(guidedBtn).toBeVisible();
    await guidedBtn.click();
    await expect(page.getByText(/30 天进阶路线/)).toBeVisible();

    const studioBtn = modeGroup.getByRole('button', { name: '工作台' });
    await studioBtn.click();

    // 2. 选琴：打开口琴调性设置并切换调性
    const harpTrigger = page.locator('header button').filter({ hasText: /C\s*调|10孔/ }).first();
    await expect(harpTrigger).toBeVisible();
    await harpTrigger.click();
    await expect(page.getByText('口琴类型')).toBeVisible();
    await expect(page.getByText('口琴调性')).toBeVisible();
    // 切换至 G 调
    const keySelect = page.locator('select').filter({ hasText: 'G' }).first();
    if (await keySelect.count()) {
      await keySelect.selectOption('G');
    }
    // 关闭弹窗
    await page.keyboard.press('Escape');

    // 3. 跟吹主流程：定位「开始跟吹」并启动 -> 结束打分
    const startPracticeBtn = page.getByRole('button', { name: /开始跟吹/ }).first();
    await expect(startPracticeBtn).toBeVisible();
    await startPracticeBtn.click();

    // 点击后应进入预备拍或打分态
    await expect(
      page.getByRole('button', { name: /预备拍|结束打分/ }).first(),
    ).toBeVisible({ timeout: 5000 });

    const stopPracticeBtn = page.getByRole('button', { name: /结束打分/ }).first();
    await expect(stopPracticeBtn).toBeVisible({ timeout: 8000 });
    await stopPracticeBtn.click();

    // 结束打分后会弹出练习结算报告，关闭后继续导出流程
    const closeReportBtn = page.getByRole('button', { name: /关闭|完成|返回/ }).first();
    if (await closeReportBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await closeReportBtn.click();
    } else {
      await page.keyboard.press('Escape');
    }

    // 4. 谱纸导出入口：等跟吹结束后点击「导出谱纸」验证弹窗正常响应
    const exportSheetBtn = page.getByRole('button', { name: /导出谱纸/ }).first();
    await expect(exportSheetBtn).toBeEnabled({ timeout: 5000 });
    await exportSheetBtn.click();

    await expect(
      page.getByText(/口琴孔位谱纸导出与 A4 打印/),
    ).toBeVisible({ timeout: 5000 });

    expect(pageErrors).toEqual([]);
  });
});
