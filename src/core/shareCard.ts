import type { PracticeMotivationSnapshot } from './practiceStats';
import type { TrackRankSummary } from './rankExam';
import type { PracticeReport } from './tabParser';
import { APP_VERSION } from './version';

export type ShareCardThemeId = 'dark' | 'light' | 'warm_paper' | 'vintage';

export interface ShareCardPalette {
  id: ShareCardThemeId;
  bgStart: string;
  bgEnd: string;
  cardBg: string;
  cardBorder: string;
  accent: string;
  accentSoft: string;
  gold: string;
  emerald: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  pillBg: string;
  pillBorder: string;
}

const SHARE_CARD_PALETTES: Record<ShareCardThemeId, ShareCardPalette> = {
  dark: {
    id: 'dark',
    bgStart: '#090d16',
    bgEnd: '#141b2d',
    cardBg: 'rgba(15, 23, 42, 0.78)',
    cardBorder: 'rgba(56, 189, 248, 0.3)',
    accent: '#38bdf8',
    accentSoft: 'rgba(56, 189, 248, 0.16)',
    gold: '#fbbf24',
    emerald: '#34d399',
    textPrimary: '#f8fafc',
    textSecondary: '#cbd5e1',
    textMuted: '#94a3b8',
    pillBg: 'rgba(30, 41, 59, 0.85)',
    pillBorder: 'rgba(148, 163, 184, 0.25)',
  },
  light: {
    id: 'light',
    bgStart: '#f8fafc',
    bgEnd: '#e2e8f0',
    cardBg: 'rgba(255, 255, 255, 0.92)',
    cardBorder: 'rgba(14, 165, 233, 0.35)',
    accent: '#0284c7',
    accentSoft: 'rgba(14, 165, 233, 0.12)',
    gold: '#d97706',
    emerald: '#059669',
    textPrimary: '#0f172a',
    textSecondary: '#334155',
    textMuted: '#64748b',
    pillBg: '#f1f5f9',
    pillBorder: 'rgba(100, 116, 139, 0.25)',
  },
  warm_paper: {
    id: 'warm_paper',
    bgStart: '#fdf8f0',
    bgEnd: '#f3e7d3',
    cardBg: 'rgba(255, 251, 244, 0.92)',
    cardBorder: 'rgba(180, 83, 9, 0.28)',
    accent: '#b45309',
    accentSoft: 'rgba(217, 119, 6, 0.12)',
    gold: '#c2410c',
    emerald: '#15803d',
    textPrimary: '#292524',
    textSecondary: '#57534e',
    textMuted: '#78716c',
    pillBg: '#f5ebd9',
    pillBorder: 'rgba(168, 162, 158, 0.35)',
  },
  vintage: {
    id: 'vintage',
    bgStart: '#1f1916',
    bgEnd: '#2e241f',
    cardBg: 'rgba(42, 33, 28, 0.88)',
    cardBorder: 'rgba(217, 160, 91, 0.35)',
    accent: '#e0a96d',
    accentSoft: 'rgba(224, 169, 109, 0.16)',
    gold: '#f59e0b',
    emerald: '#4ade80',
    textPrimary: '#fef3c7',
    textSecondary: '#e7d7c1',
    textMuted: '#a89984',
    pillBg: 'rgba(60, 47, 40, 0.9)',
    pillBorder: 'rgba(217, 160, 91, 0.28)',
  },
};

export function resolveShareCardTheme(themePref: string, prefersDark = true): ShareCardThemeId {
  if (themePref === 'light') return 'light';
  if (themePref === 'warm_paper') return 'warm_paper';
  if (themePref === 'vintage') return 'vintage';
  if (themePref === 'dark') return 'dark';
  return prefersDark ? 'dark' : 'light';
}

export function getShareCardPalette(themeId: ShareCardThemeId): ShareCardPalette {
  return SHARE_CARD_PALETTES[themeId] ?? SHARE_CARD_PALETTES.dark;
}

export const ACHIEVEMENT_CARD_WIDTH = 1080;
export const ACHIEVEMENT_CARD_HEIGHT = 1350;

export interface AchievementCardData {
  generatedDateLabel: string;
  appVersion: string;
  currentStreak: number;
  longestStreak: number;
  totalMinutes: number;
  totalActiveDays: number;
  totalStarsEarned: number;
  maxStarsPossible: number;
  unlockedBadgeCount: number;
  totalBadgeCount: number;
  unlockedBadgeTitles: string[];
  diatonicRankName: string | null;
  diatonicTitle: string | null;
  diatonicPassedCount: number;
  diatonicTotalCount: number;
  chromaticRankName: string | null;
  chromaticTitle: string | null;
  chromaticPassedCount: number;
  chromaticTotalCount: number;
  insightSummaryLine?: string;
}

export function buildAchievementCardData(params: {
  snapshot: PracticeMotivationSnapshot;
  diatonicRank: TrackRankSummary;
  chromaticRank: TrackRankSummary;
  appVersion?: string;
  dateLabel?: string;
  insightSummaryLine?: string;
}): AchievementCardData {
  const { snapshot, diatonicRank, chromaticRank } = params;
  const totalMinutes = Math.max(0, Math.round(snapshot.streak.totalPracticeSeconds / 60));
  const unlockedBadgeTitles = snapshot.badges
    .filter((b) => b.unlocked)
    .map((b) => b.title);

  return {
    generatedDateLabel: params.dateLabel ?? snapshot.todayDateKey,
    appVersion: params.appVersion ?? APP_VERSION,
    currentStreak: snapshot.streak.currentStreak,
    longestStreak: snapshot.streak.longestStreak,
    totalMinutes,
    totalActiveDays: snapshot.streak.totalActiveDays,
    totalStarsEarned: snapshot.masterySummary.totalStarsEarned,
    maxStarsPossible: snapshot.masterySummary.maxStarsPossible,
    unlockedBadgeCount: snapshot.unlockedBadgeCount,
    totalBadgeCount: snapshot.badges.length,
    unlockedBadgeTitles,
    diatonicRankName: diatonicRank.highestPassedRank?.name ?? null,
    diatonicTitle: diatonicRank.highestPassedRank?.titleBadge ?? null,
    diatonicPassedCount: diatonicRank.passedCount,
    diatonicTotalCount: diatonicRank.totalCount,
    chromaticRankName: chromaticRank.highestPassedRank?.name ?? null,
    chromaticTitle: chromaticRank.highestPassedRank?.titleBadge ?? null,
    chromaticPassedCount: chromaticRank.passedCount,
    chromaticTotalCount: chromaticRank.totalCount,
    insightSummaryLine: params.insightSummaryLine,
  };
}

function drawRoundedRect(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + radius, y);
  g.arcTo(x + w, y, x + w, y + h, radius);
  g.arcTo(x + w, y + h, x, y + h, radius);
  g.arcTo(x, y + h, x, y, radius);
  g.arcTo(x, y, x + w, y, radius);
  g.closePath();
}

function truncateText(g: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (g.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 1 && g.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}…`;
}

export function drawAchievementCard(
  g: CanvasRenderingContext2D,
  data: AchievementCardData,
  themeId: ShareCardThemeId = 'dark',
): void {
  const palette = getShareCardPalette(themeId);
  const W = ACHIEVEMENT_CARD_WIDTH;
  const H = ACHIEVEMENT_CARD_HEIGHT;

  // Background gradient
  const bg = g.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, palette.bgStart);
  bg.addColorStop(1, palette.bgEnd);
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);

  // Outer frame
  g.strokeStyle = palette.cardBorder;
  g.lineWidth = 4;
  drawRoundedRect(g, 36, 36, W - 72, H - 72, 28);
  g.stroke();

  // Header
  g.textAlign = 'left';
  g.fillStyle = palette.accent;
  g.font = 'bold 26px "Segoe UI", "Microsoft YaHei", sans-serif';
  g.fillText('HARPSTUDIO · 口琴练琴成就海报', 80, 108);

  g.fillStyle = palette.textPrimary;
  g.font = 'bold 54px "Segoe UI", "Microsoft YaHei", sans-serif';
  g.fillText('我的练琴里程碑', 80, 174);

  g.fillStyle = palette.textMuted;
  g.font = '600 22px "Segoe UI", "Microsoft YaHei", sans-serif';
  g.fillText(`打卡日期 ${data.generatedDateLabel}  ·  ${data.appVersion}`, 80, 218);

  // 2x2 Stat Cards
  const stats: Array<{ label: string; value: string; sub: string; color: string }> = [
    {
      label: '连续打卡',
      value: `${data.currentStreak} 天`,
      sub: `历史最长 ${data.longestStreak} 天`,
      color: palette.gold,
    },
    {
      label: '累计练琴',
      value: `${data.totalMinutes} 分钟`,
      sub: `有效活跃 ${data.totalActiveDays} 天`,
      color: palette.accent,
    },
    {
      label: '曲目掌握星级',
      value: `${data.totalStarsEarned} ★`,
      sub: `总计上限 ${data.maxStarsPossible} ★`,
      color: palette.emerald,
    },
    {
      label: '解锁成就徽章',
      value: `${data.unlockedBadgeCount} / ${data.totalBadgeCount}`,
      sub: data.unlockedBadgeCount > 0 ? '持续精进中' : '完成首曲即可点亮',
      color: palette.accent,
    },
  ];

  const cardW = 444;
  const cardH = 186;
  const startX = 80;
  const startY = 264;
  const gapX = 32;
  const gapY = 26;

  stats.forEach((item, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = startX + col * (cardW + gapX);
    const y = startY + row * (cardH + gapY);

    g.fillStyle = palette.cardBg;
    drawRoundedRect(g, x, y, cardW, cardH, 22);
    g.fill();
    g.strokeStyle = palette.cardBorder;
    g.lineWidth = 2;
    g.stroke();

    g.fillStyle = palette.textMuted;
    g.font = '600 22px "Segoe UI", "Microsoft YaHei", sans-serif';
    g.fillText(item.label, x + 28, y + 48);

    g.fillStyle = item.color;
    g.font = 'bold 52px "Segoe UI", "Microsoft YaHei", sans-serif';
    g.fillText(item.value, x + 28, y + 114);

    g.fillStyle = palette.textSecondary;
    g.font = '500 20px "Segoe UI", "Microsoft YaHei", sans-serif';
    g.fillText(item.sub, x + 28, y + 156);
  });

  // Rank Exam Section
  const rankSectionY = 706;
  g.fillStyle = palette.textPrimary;
  g.font = 'bold 30px "Segoe UI", "Microsoft YaHei", sans-serif';
  g.fillText('分乐器段位与称号', 80, rankSectionY);

  const tracks: Array<{
    label: string;
    rankName: string | null;
    title: string | null;
    passedCount: number;
    totalCount: number;
  }> = [
    {
      label: '十孔布鲁斯口琴',
      rankName: data.diatonicRankName,
      title: data.diatonicTitle,
      passedCount: data.diatonicPassedCount,
      totalCount: data.diatonicTotalCount,
    },
    {
      label: '半音阶口琴',
      rankName: data.chromaticRankName,
      title: data.chromaticTitle,
      passedCount: data.chromaticPassedCount,
      totalCount: data.chromaticTotalCount,
    },
  ];

  tracks.forEach((tr, idx) => {
    const y = rankSectionY + 26 + idx * 138;
    const w = W - 160;
    const h = 118;

    g.fillStyle = palette.cardBg;
    drawRoundedRect(g, 80, y, w, h, 20);
    g.fill();
    g.strokeStyle = palette.cardBorder;
    g.lineWidth = 2;
    g.stroke();

    g.fillStyle = palette.textMuted;
    g.font = '600 22px "Segoe UI", "Microsoft YaHei", sans-serif';
    g.fillText(tr.label, 108, y + 42);

    g.fillStyle = tr.rankName ? palette.textPrimary : palette.textMuted;
    g.font = 'bold 30px "Segoe UI", "Microsoft YaHei", sans-serif';
    const rankLabel = tr.rankName ?? '暂未定级（前往段位考核挑战）';
    g.fillText(truncateText(g, rankLabel, 560), 108, y + 88);

    // Right-side title & count pill
    const badgeText = tr.title
      ? `${tr.title} · ${tr.passedCount}/${tr.totalCount}`
      : `${tr.passedCount}/${tr.totalCount} 阶`;
    g.font = 'bold 22px "Segoe UI", "Microsoft YaHei", sans-serif';
    const textW = g.measureText(badgeText).width;
    const pillW = textW + 36;
    const pillX = W - 80 - 24 - pillW;
    const pillY = y + 36;

    g.fillStyle = tr.title ? palette.accentSoft : palette.pillBg;
    drawRoundedRect(g, pillX, pillY, pillW, 46, 23);
    g.fill();
    g.strokeStyle = tr.title ? palette.accent : palette.pillBorder;
    g.lineWidth = 1.5;
    g.stroke();

    g.fillStyle = tr.title ? palette.accent : palette.textMuted;
    g.textAlign = 'center';
    g.fillText(badgeText, pillX + pillW / 2, pillY + 31);
    g.textAlign = 'left';
  });

  // Badges Showcase
  const badgesY = 1044;
  g.fillStyle = palette.textPrimary;
  g.font = 'bold 28px "Segoe UI", "Microsoft YaHei", sans-serif';
  g.fillText('已点亮徽章墙', 80, badgesY);

  const badgeBoxY = badgesY + 22;
  g.fillStyle = palette.cardBg;
  drawRoundedRect(g, 80, badgeBoxY, W - 160, 174, 20);
  g.fill();
  g.strokeStyle = palette.cardBorder;
  g.lineWidth = 2;
  g.stroke();

  if (data.unlockedBadgeTitles.length === 0) {
    g.fillStyle = palette.textMuted;
    g.font = '500 24px "Segoe UI", "Microsoft YaHei", sans-serif';
    g.fillText('还未解锁徽章，坚持每日练琴 1 分钟或完成一首跟吹即可点亮第一枚徽章！', 112, badgeBoxY + 96);
  } else {
    const visible = data.unlockedBadgeTitles.slice(0, 6);
    const overflow = data.unlockedBadgeTitles.length - visible.length;
    const tags = overflow > 0 ? [...visible, `+${overflow} 枚`] : visible;

    let cursorX = 108;
    let cursorY = badgeBoxY + 30;
    const maxRight = W - 108;
    g.font = '600 22px "Segoe UI", "Microsoft YaHei", sans-serif';

    for (const title of tags) {
      const label = `🏅 ${title}`;
      const pillW = g.measureText(label).width + 34;
      if (cursorX + pillW > maxRight) {
        cursorX = 108;
        cursorY += 58;
      }
      g.fillStyle = palette.pillBg;
      drawRoundedRect(g, cursorX, cursorY, pillW, 44, 22);
      g.fill();
      g.strokeStyle = palette.pillBorder;
      g.lineWidth = 1.5;
      g.stroke();

      g.fillStyle = palette.textPrimary;
      g.fillText(label, cursorX + 17, cursorY + 30);
      cursorX += pillW + 16;
    }
  }

  if (data.insightSummaryLine) {
    g.fillStyle = palette.textSecondary;
    g.font = '600 22px "Segoe UI", "Microsoft YaHei", sans-serif';
    g.fillText(truncateText(g, data.insightSummaryLine, W - 160), 80, H - 108);
  }

  // Footer
  g.fillStyle = palette.textMuted;
  g.font = '500 20px "Segoe UI", "Microsoft YaHei", sans-serif';
  g.fillText('本地生成 · 不联网上传 · HarpStudio Windows 桌面口琴录音工坊', 80, H - 72);
}

export function drawScoreCard(
  g: CanvasRenderingContext2D,
  report: PracticeReport,
  appVersion = APP_VERSION,
): void {
  const bg = g.createLinearGradient(0, 0, 840, 440);
  bg.addColorStop(0, '#090d16');
  bg.addColorStop(1, '#141b2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, 840, 440);

  g.strokeStyle = 'rgba(56, 189, 248, 0.35)';
  g.lineWidth = 3;
  g.strokeRect(20, 20, 800, 400);

  g.fillStyle = '#38bdf8';
  g.font = 'bold 18px "Segoe UI", sans-serif';
  g.fillText('HARPSTUDIO · 练琴打卡成绩单', 48, 62);

  g.fillStyle = '#f8fafc';
  g.font = 'bold 32px "Segoe UI", sans-serif';
  g.fillText(report.songTitle, 48, 108);

  const gradeColor =
    report.grade === 'S'
      ? '#fbbf24'
      : report.grade === 'A'
        ? '#34d399'
        : report.grade === 'B'
          ? '#38bdf8'
          : '#94a3b8';
  g.fillStyle = 'rgba(15, 23, 42, 0.9)';
  g.beginPath();
  g.arc(710, 130, 62, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = gradeColor;
  g.lineWidth = 5;
  g.stroke();

  g.fillStyle = gradeColor;
  g.font = '900 58px "Segoe UI", sans-serif';
  g.textAlign = 'center';
  g.fillText(report.grade, 710, 150);

  g.textAlign = 'left';
  g.fillStyle = '#f8fafc';
  g.font = 'bold 54px monospace';
  g.fillText(`${report.totalScore} 分`, 48, 186);

  g.fillStyle = '#cbd5e1';
  g.font = '600 18px "Segoe UI", sans-serif';
  g.fillText(
    `命中率 ${report.hitRatePct}%  ·  完美 ${report.perfectCount} / 良好 ${report.goodCount} / 漏吹 ${report.missCount}  ·  平均偏差 ±${report.avgAbsCents}¢`,
    48,
    236,
  );

  g.fillStyle = '#94a3b8';
  g.font = 'bold 16px "Segoe UI", sans-serif';
  g.fillText(
    report.weakSpots.length > 0 ? '重点练习建议：' : '表现极佳：所有音符均稳定命中！',
    48,
    284,
  );

  g.fillStyle = '#e2e8f0';
  g.font = '15px "Segoe UI", sans-serif';
  report.weakSpots.forEach((tip, i) => {
    g.fillText(`• ${tip}`, 56, 314 + i * 26);
  });

  g.fillStyle = '#64748b';
  g.font = '13px monospace';
  g.fillText(
    `Generated by HarpStudio ${appVersion} · ${new Date().toLocaleDateString()}`,
    48,
    396,
  );
}

export function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}

export async function downloadCanvasPng(
  canvas: HTMLCanvasElement,
  filename: string,
): Promise<boolean> {
  const blob = await canvasToPngBlob(canvas);
  if (!blob) return false;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return true;
}

export function downloadScoreCardPng(report: PracticeReport): void {
  const canvas = document.createElement('canvas');
  canvas.width = 840;
  canvas.height = 440;
  const g = canvas.getContext('2d');
  if (!g) return;
  drawScoreCard(g, report, APP_VERSION);
  void downloadCanvasPng(canvas, `HarpStudio_Score_${report.totalScore}.png`);
}
