from __future__ import annotations

import os
from pathlib import Path
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    Image,
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)
from PIL import Image as PILImage

MANUAL_DIR = Path(__file__).resolve().parent
ASSETS_DIR = MANUAL_DIR / "assets"
OUTPUT_PDF = MANUAL_DIR / "HarpStudio_User_Manual_zh.pdf"


def register_fonts() -> tuple[str, str]:
    msyh = Path(r"C:\Windows\Fonts\msyh.ttc")
    msyhbd = Path(r"C:\Windows\Fonts\msyhbd.ttc")
    simhei = Path(r"C:\Windows\Fonts\simhei.ttf")

    if msyh.exists():
        pdfmetrics.registerFont(TTFont("YaHei", str(msyh), subfontIndex=0))
        if msyhbd.exists():
            pdfmetrics.registerFont(TTFont("YaHei-Bold", str(msyhbd), subfontIndex=0))
            return "YaHei", "YaHei-Bold"
        return "YaHei", "YaHei"

    if simhei.exists():
        pdfmetrics.registerFont(TTFont("SimHei", str(simhei)))
        return "SimHei", "SimHei"

    raise RuntimeError("未找到 Windows 中文字体 (msyh.ttc / simhei.ttf)")


def make_callout(title: str, body: str, styles: dict[str, ParagraphStyle], warn: bool = False) -> Table:
    bg = colors.HexColor("#FFFBEB" if warn else "#F0F9FF")
    border = colors.HexColor("#F59E0B" if warn else "#0284C7")
    title_color = "#B45309" if warn else "#0369A1"
    content = Paragraph(
        f'<font color="{title_color}"><b>{title}</b></font><br/>{body}',
        styles["callout"],
    )
    tbl = Table([[content]], colWidths=[172 * mm])
    tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), bg),
                ("BOX", (0, 0), (-1, -1), 0.75, border),
                ("LEFTPADDING", (0, 0), (-1, -1), 10),
                ("RIGHTPADDING", (0, 0), (-1, -1), 10),
                ("TOPPADDING", (0, 0), (-1, -1), 8),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
            ]
        )
    )
    return tbl


def add_screenshot(story: list, filename: str, caption: str, styles: dict[str, ParagraphStyle]) -> None:
    path = ASSETS_DIR / filename
    if not path.exists():
        return
    with PILImage.open(path) as im:
        w, h = im.size
    max_w = 170 * mm
    max_h = 102 * mm
    scale = min(max_w / w, max_h / h)
    img = Image(str(path), width=w * scale, height=h * scale)
    img.hAlign = "CENTER"
    story.append(Spacer(1, 3 * mm))
    story.append(img)
    story.append(Paragraph(caption, styles["caption"]))
    story.append(Spacer(1, 3 * mm))


def draw_header_footer(canvas, doc) -> None:
    canvas.saveState()
    font_name = getattr(doc, "_body_font", "YaHei")
    canvas.setFont(font_name, 8.5)
    canvas.setFillColor(colors.HexColor("#64748B"))
    if doc.page > 1:
        canvas.drawString(18 * mm, A4[1] - 12 * mm, "HarpStudio 口琴录音工坊 · 官方使用手册 (v1.0.0)")
        canvas.drawRightString(A4[0] - 18 * mm, 11 * mm, f"第 {doc.page} 页")
    canvas.restoreState()


def build_pdf(output_path: Path = OUTPUT_PDF) -> Path:
    body_font, bold_font = register_fonts()
    base = getSampleStyleSheet()

    styles = {
        "cover_badge": ParagraphStyle(
            "cover_badge",
            parent=base["Normal"],
            fontName=bold_font,
            fontSize=10,
            textColor=colors.HexColor("#0284C7"),
            spaceAfter=6,
        ),
        "cover_title": ParagraphStyle(
            "cover_title",
            parent=base["Title"],
            fontName=bold_font,
            fontSize=24,
            leading=32,
            textColor=colors.HexColor("#0F172A"),
            alignment=0,
            spaceAfter=8,
        ),
        "cover_sub": ParagraphStyle(
            "cover_sub",
            parent=base["Normal"],
            fontName=body_font,
            fontSize=12,
            leading=18,
            textColor=colors.HexColor("#475569"),
            spaceAfter=14,
        ),
        "h1": ParagraphStyle(
            "h1",
            parent=base["Heading1"],
            fontName=bold_font,
            fontSize=14,
            leading=20,
            textColor=colors.HexColor("#0F172A"),
            spaceBefore=12,
            spaceAfter=6,
        ),
        "h2": ParagraphStyle(
            "h2",
            parent=base["Heading2"],
            fontName=bold_font,
            fontSize=11,
            leading=16,
            textColor=colors.HexColor("#0369A1"),
            spaceBefore=8,
            spaceAfter=4,
        ),
        "body": ParagraphStyle(
            "body",
            parent=base["Normal"],
            fontName=body_font,
            fontSize=9.8,
            leading=15.5,
            textColor=colors.HexColor("#1E293B"),
            spaceAfter=5,
        ),
        "bullet": ParagraphStyle(
            "bullet",
            parent=base["Normal"],
            fontName=body_font,
            fontSize=9.6,
            leading=15,
            leftIndent=12,
            firstLineIndent=-8,
            textColor=colors.HexColor("#1E293B"),
            spaceAfter=4,
        ),
        "callout": ParagraphStyle(
            "callout",
            parent=base["Normal"],
            fontName=body_font,
            fontSize=9.2,
            leading=14.2,
            textColor=colors.HexColor("#1E293B"),
        ),
        "caption": ParagraphStyle(
            "caption",
            parent=base["Normal"],
            fontName=body_font,
            fontSize=8.5,
            leading=12,
            alignment=1,
            textColor=colors.HexColor("#64748B"),
            spaceBefore=3,
        ),
        "table_cell": ParagraphStyle(
            "table_cell",
            parent=base["Normal"],
            fontName=body_font,
            fontSize=9,
            leading=13,
            textColor=colors.HexColor("#1E293B"),
        ),
        "table_head": ParagraphStyle(
            "table_head",
            parent=base["Normal"],
            fontName=bold_font,
            fontSize=9.2,
            leading=13,
            textColor=colors.HexColor("#0F172A"),
        ),
    }

    doc = SimpleDocTemplate(
        str(output_path),
        pagesize=A4,
        leftMargin=18 * mm,
        rightMargin=18 * mm,
        topMargin=18 * mm,
        bottomMargin=17 * mm,
        title="HarpStudio 口琴录音工坊 官方使用手册 v1.0.0",
        author="HarpStudio Official",
    )
    doc._body_font = body_font

    story: list = []

    # 封面
    story.append(Spacer(1, 22 * mm))
    story.append(Paragraph("WINDOWS 桌面版 · 官方使用手册", styles["cover_badge"]))
    story.append(Paragraph("HarpStudio 口琴录音工坊<br/>完整使用指南", styles["cover_title"]))
    story.append(
        Paragraph(
            "集口琴实时音准监测、系统化练琴、即兴伴奏、多轨录音与出片于一体的离线工作站",
            styles["cover_sub"],
        )
    )
    story.append(Spacer(1, 10 * mm))
    meta_rows = [
        [Paragraph("<b>适用版本</b>", styles["table_head"]), Paragraph("HarpStudio v1.0.0（Windows 10 / 11 x64 · Tauri 2 + Rust + WASAPI）", styles["table_cell"])],
        [Paragraph("<b>运行与隐私</b>", styles["table_head"]), Paragraph("纯本地离线运行：录音、音高识别、打卡成就与分享海报均在本地完成，不上传云端", styles["table_cell"])],
        [Paragraph("<b>工程默认目录</b>", styles["table_head"]), Paragraph("文档\\HarpStudio\\Projects（受控文件夹拦截时自动安全回退至 AppData）", styles["table_cell"])],
        [Paragraph("<b>发布与更新</b>", styles["table_head"]), Paragraph("github.com/zmdwmq/harp-studio-releases（支持应用内自动检查更新）", styles["table_cell"])],
    ]
    meta_tbl = Table(meta_rows, colWidths=[38 * mm, 134 * mm])
    meta_tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#F8FAFC")),
                ("BOX", (0, 0), (-1, -1), 0.75, colors.HexColor("#CBD5E1")),
                ("INNERGRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
                ("PADDING", (0, 0), (-1, -1), 7),
            ]
        )
    )
    story.append(meta_tbl)
    story.append(Spacer(1, 14 * mm))
    story.append(
        make_callout(
            "目录导览",
            "第 1 章 安装与界面基础 · 第 2 章 三分钟快速上手 · 第 3 章 音频设备与声卡通道 · "
            "第 4 章 孔位舞台与调琴 · 第 5 章 动态简谱与课程体系 · 第 6 章 即兴伴奏引擎 · "
            "第 7 章 动力打卡、段位与海报 · 第 8 章 多轨编辑与曲目中心 · 附录 快捷键与诊断排查",
            styles,
        )
    )
    story.append(PageBreak())

    # 第 1 章
    story.append(Paragraph("第 1 章 · 安装、首次启动与界面基础", styles["h1"]))
    story.append(Paragraph("1.1 安装版与绿色版选择", styles["h2"]))
    story.append(Paragraph("• <b>标准安装版（推荐）</b>：下载 HarpStudio_1.0.0_x64-setup.exe 安装后，支持在帮助弹窗点击「检查更新」自动升级。", styles["bullet"]))
    story.append(Paragraph("• <b>绿色解压版</b>：下载 HarpStudio_1.0.0_x64-portable.zip，解压后直接运行，无需管理员权限或安装步骤。", styles["bullet"]))
    story.append(
        make_callout(
            "Windows SmartScreen 首次运行提示",
            "当前个人开发版暂未购买商业代码签名证书。若首次运行遇到「Windows 已保护你的电脑」，点击 <b>「更多信息」→「仍要运行」</b> 即可；亦可用 PowerShell 执行 Get-FileHash 核对发布页 SHA256SUMS.txt。",
            styles,
            warn=True,
        )
    )
    story.append(Paragraph("1.2 主题、全局缩放与视图聚焦", styles["h2"]))
    story.append(
        Paragraph(
            "点击右上角「全局设置」可切换四大内置主题（<b>深海夜色 / 浅色极简 / 暖纸护眼 / 复古木调</b>）与三档全局缩放（<b>标准 / 大字 / 超大</b>）；"
            "顶栏模式胶囊支持「简洁 / 高级 / 长辈一键舒适」与「全部 / 练琴 / 录音」视图聚焦。",
            styles["body"],
        )
    )
    add_screenshot(story, "01-workspace.png", "图 1-1 HarpStudio 16:9 双栏主工作台（左：舞台与练琴区 · 右：音色、录音与多轨机架）", styles)

    # 第 2 章
    story.append(Paragraph("第 2 章 · 三分钟快速上手（录出第一首作品）", styles["h1"]))
    story.append(Paragraph("1. <b>选好口琴与调性</b>：在顶栏选择十孔布鲁斯、12/16 孔半音阶或 24 孔复音口琴及对应调性（如 C 调）。", styles["bullet"]))
    story.append(Paragraph("2. <b>开启麦克风</b>：点击顶栏「开启麦克风」，吹奏单音确认舞台孔位与音准指针实时响应。", styles["bullet"]))
    story.append(Paragraph("3. <b>导入伴奏（可选）</b>：在左侧波形区导入 MP3/WAV/FLAC 伴奏，可框选 A-B 循环区间、高音质升降调与变速。", styles["bullet"]))
    story.append(Paragraph("4. <b>录音与混缩导出</b>：在右侧「录音与成品导出」点击「开始录音」；录完可切换 DSP 音色预设试听，一键导出 WAV / FLAC / 320kbps MP3 或 1080p 动态简谱视频。", styles["bullet"]))

    # 第 3 章
    story.append(Paragraph("第 3 章 · 音频设备、WASAPI 低延迟与声卡通道", styles["h1"]))
    story.append(Paragraph("• <b>WebAudio vs 原生 WASAPI</b>：接外置 USB 声卡或需要更低耳返延迟时，建议在右上角「全局设置」切换为原生 <b>WASAPI</b>（支持 64–512 帧缓冲与 XRun 丢帧监测）。", styles["bullet"]))
    story.append(Paragraph("• <b>声卡输入通道（ch1 / ch2 / mix）讲究</b>：双口声卡通常将 Input 1 映射为左声道、Input 2 映射为右声道。单麦插 1 口（或笔记本/普通 USB 麦）保持默认 <b>通道 1</b>；麦插在 2 口时选 <b>通道 2</b>；仅双麦立体声拾音时选 <b>立体声混合</b>（单麦切勿误选混合，否则会把空载通道底噪混入且有效电平减半）。", styles["bullet"]))
    story.append(Paragraph("• <b>热插拔兜底与防回声</b>：运行中若 USB 麦克风意外断开，软件会自动回落系统默认设备并提示；若声卡自带硬件直通监听，请关闭软件「耳返」以避免回声。蓝牙耳机存在 120–250ms 固有延迟，录音与耳返建议使用有线耳机。", styles["bullet"]))

    # 第 4 章 & 第 5 章
    story.append(PageBreak())
    story.append(Paragraph("第 4 章 · 孔位舞台、调琴监测与 1–12 把位", styles["h1"]))
    story.append(
        Paragraph(
            "舞台顶部支持「简谱 / 音名」与「标准音高 / 口琴音高（-8va）」切换（半音阶 14/16 孔倍低音区以 •1~•4 标识，推杆升半音以青色显示）。"
            "选定「曲目调性」后自动计算把位并高亮音阶内音（主音圆点 + 压音徽标），下方「实时音高轨迹」可辅助练习压音与颤音；切到「调琴频率监测」支持 A4=440–444 Hz 与 ±3¢ 绿区校验。",
            styles["body"],
        )
    )

    story.append(Paragraph("第 5 章 · 动态简谱跟吹、30 天课程与布鲁斯二把位", styles["h1"]))
    story.append(Paragraph("• <b>动态简谱跟吹</b>：支持 .txt / .json / .mid 导入、固定调/首调、±24 半音移调、卡点等音、点击小节 A-B 循环（连续 2 遍 ≥90 分自动提速 +5 BPM）与练后抢拍/拖拍复盘。", styles["bullet"]))
    story.append(Paragraph("• <b>十孔 & 半音阶双轨 30 天课程</b>：半音阶提供 18 首带实时「推杆：松开 / ⇥ 按下」提示的分级曲库、12 调基本功（27 种音型）与四维技巧诊断。", styles["bullet"]))
    story.append(Paragraph("• <b>布鲁斯 Cross Harp（二把位）</b>：C 调十孔演奏 1=G 6 课渐进课程，涵盖 4/3 孔压音、喉颤音、芝加哥 Riff 与 12 小节独奏。", styles["bullet"]))
    add_screenshot(story, "02-follow-along.png", "图 5-1 动态简谱跟吹与孔位映射（高级模式扩展区）", styles)

    # 第 6 章
    story.append(Paragraph("第 6 章 · 即兴伴奏引擎（Jam）与即兴教练", styles["h1"]))
    story.append(
        Paragraph(
            "在工作台扩展区打开可折叠的「即兴伴奏与即兴教练（插件）」，无需外部音频素材即可实时合成鼓组、贝斯与和弦（6 种风格 + 7 套进行 + 自定义和弦）。"
            "开启「即兴教练」可在舞台区分和弦内音 / 音阶音 / 避免音并在结束后评分；录制干声后还可点击「Jam + 录音一键导出」直接混缩出片（伴奏上限 300 秒）。",
            styles["body"],
        )
    )

    # 第 7 章
    story.append(PageBreak())
    story.append(Paragraph("第 7 章 · 练习动力、段位考核与成就海报", styles["h1"]))
    story.append(
        Paragraph(
            "点击顶栏「今日目标环」即可打开练习动力与音准仪表盘：每日累计满 1 分钟自动打卡并延续严格连击（不支持补签），跟吹曲目按「最佳得分 + 完成次数」解锁 1–3★，"
            "内置 10 项成就徽章墙与十孔/半音阶独立 3 阶考核。点击「生成分享海报」可纯本地绘制 1080×1350 高清竖版成就海报（4 套配色，支持保存 PNG 与复制剪贴板）。",
            styles["body"],
        )
    )
    add_screenshot(story, "04-tracker-poster.png", "图 7-1 练习动力仪表盘、7 日打卡条、成就徽章墙与段位概览", styles)

    # 第 8 章
    story.append(Paragraph("第 8 章 · 多轨编辑、智能后期与曲目中心", styles["h1"]))
    story.append(Paragraph("• <b>多轨机架与编辑栈</b>：支持 15 步撤销/重做（Ctrl+Z / Ctrl+Y）、框选静音/裁剪/消咔哒（De-Click）/压呼吸声（De-Breath）/防喷麦（De-Pop）、FFT 频谱降噪、口琴中频让位与多平台响度自检（-14 / -16 / -12 LUFS）。", styles["bullet"]))
    story.append(Paragraph("• <b>曲目与项目中心（Ctrl+Shift+P）</b>：按歌曲集中管理伴奏、多轨录音、段落标记与关联简谱，支持收藏星标、排序、目录备份以及轻量/完整 .harppack 分享包；录音未保存时关闭窗口会触发离开确认防止丢轨。", styles["bullet"]))
    add_screenshot(story, "06-project-hub.png", "图 8-1 曲目与项目中心（一首歌一个独立工作区）", styles)

    # 附录
    story.append(PageBreak())
    story.append(Paragraph("附录 · 全局快捷键速查与问题排查", styles["h1"]))
    sc_rows = [
        [Paragraph("快捷键", styles["table_head"]), Paragraph("功能说明", styles["table_head"])],
        [Paragraph("Space", styles["table_cell"]), Paragraph("播放 / 暂停伴奏与跟吹", styles["table_cell"])],
        [Paragraph("R", styles["table_cell"]), Paragraph("开始 / 停止录音", styles["table_cell"])],
        [Paragraph("G", styles["table_cell"]), Paragraph("切换 A-B 循环按拍点网格吸附", styles["table_cell"])],
        [Paragraph("F", styles["table_cell"]), Paragraph("切换专注舞台模式", styles["table_cell"])],
        [Paragraph("Ctrl + Z / Ctrl + Y", styles["table_cell"]), Paragraph("多轨编辑撤销 / 重做", styles["table_cell"])],
        [Paragraph("Ctrl + Shift + P", styles["table_cell"]), Paragraph("打开曲目与项目中心", styles["table_cell"])],
        [Paragraph("?", styles["table_cell"]), Paragraph("打开完整快捷键列表", styles["table_cell"])],
    ]
    sc_tbl = Table(sc_rows, colWidths=[48 * mm, 124 * mm])
    sc_tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#F1F5F9")),
                ("BOX", (0, 0), (-1, -1), 0.75, colors.HexColor("#CBD5E1")),
                ("INNERGRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
                ("PADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    story.append(sc_tbl)
    story.append(Spacer(1, 6 * mm))
    story.append(
        make_callout(
            "遇到异常或崩溃如何快速排查？",
            "1) 若界面触发异常兜底页，可直接点击「导出诊断报告 (JSON)」或「重新加载应用」。<br/>"
            "2) 正常状态下可打开右上角「帮助 (?)」→ 点击左下角「导出诊断包 (.json)」，即可保存当前音频设备、Schema 迁移与运行日志。",
            styles,
        )
    )

    doc.build(story, onFirstPage=draw_header_footer, onLaterPages=draw_header_footer)
    return output_path


if __name__ == "__main__":
    out = build_pdf()
    print(f"Generated: {out} ({out.stat().st_size} bytes)")
