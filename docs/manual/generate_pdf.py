from __future__ import annotations

from pathlib import Path
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    Image,
    KeepTogether,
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


def make_styled_table(
    rows: list[list[str]],
    col_widths_mm: list[float],
    styles: dict[str, ParagraphStyle],
) -> Table:
    formatted_rows = []
    for r_idx, row in enumerate(rows):
        style_key = "table_head" if r_idx == 0 else "table_cell"
        formatted_rows.append([Paragraph(cell, styles[style_key]) for cell in row])
    tbl = Table(formatted_rows, colWidths=[w * mm for w in col_widths_mm], repeatRows=1)
    tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#F1F5F9")),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]),
                ("BOX", (0, 0), (-1, -1), 0.75, colors.HexColor("#CBD5E1")),
                ("INNERGRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 7),
                ("RIGHTPADDING", (0, 0), (-1, -1), 7),
                ("TOPPADDING", (0, 0), (-1, -1), 5.5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5.5),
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
    max_h = 98 * mm
    scale = min(max_w / w, max_h / h)
    img = Image(str(path), width=w * scale, height=h * scale)
    img.hAlign = "CENTER"
    story.append(
        KeepTogether(
            [
                Spacer(1, 2.5 * mm),
                img,
                Paragraph(caption, styles["caption"]),
                Spacer(1, 3 * mm),
            ]
        )
    )


def draw_header_footer(canvas, doc) -> None:
    canvas.saveState()
    font_name = getattr(doc, "_body_font", "YaHei")
    canvas.setFont(font_name, 8.5)
    canvas.setFillColor(colors.HexColor("#64748B"))
    if doc.page > 1:
        canvas.drawString(18 * mm, A4[1] - 12 * mm, "HarpStudio 口琴录音工坊 · 官方使用手册 (v1.0.0)")
        canvas.drawRightString(A4[0] - 18 * mm, A4[1] - 12 * mm, "Windows 离线桌面版")
        canvas.setStrokeColor(colors.HexColor("#E2E8F0"))
        canvas.setLineWidth(0.5)
        canvas.line(18 * mm, A4[1] - 14.5 * mm, A4[0] - 18 * mm, A4[1] - 14.5 * mm)
        canvas.drawRightString(A4[0] - 18 * mm, 11 * mm, f"第 {doc.page} 页")
        canvas.drawString(18 * mm, 11 * mm, "github.com/zmdwmq/harp-studio-releases")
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
            fontSize=11.5,
            leading=18,
            textColor=colors.HexColor("#475569"),
            spaceAfter=12,
        ),
        "h1": ParagraphStyle(
            "h1",
            parent=base["Heading1"],
            fontName=bold_font,
            fontSize=14,
            leading=20,
            textColor=colors.HexColor("#0F172A"),
            spaceBefore=10,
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
            fontSize=9.6,
            leading=15.2,
            textColor=colors.HexColor("#1E293B"),
            spaceAfter=4.5,
        ),
        "bullet": ParagraphStyle(
            "bullet",
            parent=base["Normal"],
            fontName=body_font,
            fontSize=9.4,
            leading=14.8,
            leftIndent=12,
            firstLineIndent=-8,
            textColor=colors.HexColor("#1E293B"),
            spaceAfter=3.5,
        ),
        "callout": ParagraphStyle(
            "callout",
            parent=base["Normal"],
            fontName=body_font,
            fontSize=9.1,
            leading=14.0,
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
            fontSize=8.8,
            leading=13,
            textColor=colors.HexColor("#1E293B"),
        ),
        "table_head": ParagraphStyle(
            "table_head",
            parent=base["Normal"],
            fontName=bold_font,
            fontSize=9.0,
            leading=13,
            textColor=colors.HexColor("#0F172A"),
        ),
    }

    doc = SimpleDocTemplate(
        str(output_path),
        pagesize=A4,
        leftMargin=18 * mm,
        rightMargin=18 * mm,
        topMargin=19 * mm,
        bottomMargin=17 * mm,
        title="HarpStudio 口琴录音工坊 官方使用手册 v1.1.8",
        author="HarpStudio Official",
    )
    doc._body_font = body_font

    story: list = []

    # ==================== 封面 ====================
    story.append(Spacer(1, 16 * mm))
    story.append(Paragraph("WINDOWS 桌面版 · 官方详细使用手册", styles["cover_badge"]))
    story.append(Paragraph("HarpStudio 口琴录音工坊<br/>完整功能与实战指南", styles["cover_title"]))
    story.append(
        Paragraph(
            "集口琴实时音准监测、系统化练琴、即兴伴奏、多轨录音、后期混音与出片于一体的纯本地离线工作站",
            styles["cover_sub"],
        )
    )
    story.append(Spacer(1, 6 * mm))
    story.append(
        make_styled_table(
            [
                ["<b>项目信息</b>", "<b>详细说明</b>"],
                ["适用版本", "HarpStudio v1.1.8（Windows 10 / 11 64 位 · Tauri 2 + Rust + WASAPI）"],
                ["v1.1.5–v1.1.8 新特性", "曲目专属伴奏自动配和声（大/小调、3/4 华尔兹、布鲁斯）、GS 真实音色节拍器、跟吹小节高亮与相位对齐、四主题对比度打磨"],
                ["运行与隐私", "100% 纯本地离线运行：录音、YIN 音高识别、打卡段位与海报渲染均在本地完成，不上传任何音频或个人数据"],
                ["工程默认目录", "文档\\HarpStudio\\Projects（若系统开启受控文件夹拦截，将自动安全回退至 AppData 本地目录）"],
                ["支持口琴类型", "10 孔布鲁斯口琴（Richter）、12 / 14 / 16 孔半音阶口琴、24 孔复音口琴（支持全部 12 个调性）"],
                ["发布与更新", "github.com/zmdwmq/harp-studio-releases（标准安装版支持应用内一键检查与自动更新）"],
            ],
            [38, 134],
            styles,
        )
    )
    story.append(Spacer(1, 10 * mm))
    story.append(
        make_callout(
            "手册章节导览",
            "<b>第 1 章</b> 安装、首次启动与界面定制 &nbsp;&nbsp;|&nbsp;&nbsp; <b>第 2 章</b> 三分钟快速上手（录出第一首作品）<br/>"
            "<b>第 3 章</b> 音频设备、WASAPI 低延迟与声卡通道详解 &nbsp;&nbsp;|&nbsp;&nbsp; <b>第 4 章</b> 孔位舞台、1–12 把位与调琴监测<br/>"
            "<b>第 5 章</b> 节拍器与伴奏播放工作流 &nbsp;&nbsp;|&nbsp;&nbsp; <b>第 6 章</b> 动态简谱跟吹、30 天双轨课程与进阶训练<br/>"
            "<b>第 7 章</b> 即兴伴奏引擎（Jam）与即兴教练 &nbsp;&nbsp;|&nbsp;&nbsp; <b>第 8 章</b> 练习动力、段位考核与成就海报<br/>"
            "<b>第 9 章</b> DSP 音色、多轨编辑、后期降噪与出片 &nbsp;&nbsp;|&nbsp;&nbsp; <b>第 10 章</b> 曲目与项目中心 &amp; 插件生态<br/>"
            "<b>附录 A</b> 全局快捷键完整速查表 &nbsp;&nbsp;|&nbsp;&nbsp; <b>附录 B</b> 常见问题排查（FAQ）与诊断包导出",
            styles,
        )
    )
    story.append(PageBreak())

    # ==================== 第 1 章 ====================
    story.append(Paragraph("第 1 章 · 安装、首次启动与界面定制", styles["h1"]))
    story.append(Paragraph("1.1 安装版与绿色版选择", styles["h2"]))
    story.append(
        Paragraph(
            "• <b>标准安装版（推荐）</b>：下载 <b>HarpStudio_1.0.0_x64-setup.exe</b> 双击安装，支持自动创建桌面与开始菜单快捷方式，并可在应用内点击右上角「帮助 (?) → 检查更新」在线自动升级。",
            styles["bullet"],
        )
    )
    story.append(
        Paragraph(
            "• <b>绿色解压版</b>：下载 <b>HarpStudio_1.0.0_x64-portable.zip</b>，解压到任意英文或中文路径后直接双击 <b>HarpStudio.exe</b> 运行，适合无管理员权限或 U 盘随身携带场景。",
            styles["bullet"],
        )
    )
    story.append(
        make_callout(
            "Windows SmartScreen 首次运行提示与完整性校验",
            "由于当前个人开发版尚未购买商业代码签名证书，首次运行安装包或绿色版时，Windows 可能弹出「Windows 已保护你的电脑」。"
            "请点击 <b>「更多信息」→「仍要运行」</b> 即可正常启动。<br/>"
            "如需核验安装包未被篡改，可在 PowerShell 中运行 <b>Get-FileHash 文件名 -Algorithm SHA256</b>，并与发布页附带的 <b>SHA256SUMS.txt</b> 比对一致。",
            styles,
            warn=True,
        )
    )
    story.append(Spacer(1, 2 * mm))
    story.append(Paragraph("1.2 主题配色、全局字号缩放与界面模式", styles["h2"]))
    story.append(
        Paragraph(
            "HarpStudio 将界面风格拆解为三个互不干扰的独立维度，全部设置会自动保存并在下次启动时恢复：",
            styles["body"],
        )
    )
    story.append(
        make_styled_table(
            [
                ["<b>维度</b>", "<b>可选项</b>", "<b>适用场景说明</b>"],
                ["主题配色", "深海夜色 / 浅色极简 / 暖纸护眼 / 复古木调（另可通过插件开启赛博霓虹 / 森林墨绿）", "夜间练琴推荐深海夜色；长时间看谱推荐「暖纸护眼」降低蓝光刺激；复古木调适合布鲁斯氛围"],
                ["全局字号缩放", "标准 (1.0x) / 大字 (1.15x) / 超大 (1.3x)", "高分辨率 2K/4K 屏或大字阅读需求可直接切换，弹出层会自动锚定视口边缘防遮挡"],
                ["界面模式", "简洁模式 / 高级模式 / 长辈一键舒适", "「简洁」隐藏多轨与扩展插件，专注单音与录音；「高级」开放全部训练、即兴与多轨机架；「长辈一键舒适」自动组合简洁 + 暖纸 + 大字"],
                ["视图聚焦", "全部 / 练琴 / 录音", "顶栏左侧快捷切换：练琴视图折叠右侧机架，录音视图收起练琴扩展区，减少视觉干扰"],
            ],
            [30, 68, 74],
            styles,
        )
    )
    add_screenshot(story, "01-workspace.png", "图 1-1 HarpStudio 16:9 双栏主工作台（左：舞台、伴奏与练琴扩展区 · 右：音色、多轨机架与录音导出）", styles)

    # ==================== 第 2 章 ====================
    story.append(PageBreak())
    story.append(Paragraph("第 2 章 · 三分钟快速上手（录出第一首作品）", styles["h1"]))
    story.append(
        Paragraph(
            "如果你是第一次使用 HarpStudio，按照以下 5 个标准步骤即可在 3 分钟内完成「测音准 → 跟伴奏 → 录音 → 加混响 → 导出成品」的完整闭环：",
            styles["body"],
        )
    )
    story.append(
        Paragraph(
            "<b>第 1 步 · 选定口琴与调性</b>：在顶栏中间的口琴选择器中，选择你手上的口琴类型（例如「十孔布鲁斯 (10孔)」）和调性（例如「C 调」），舞台孔位图会立即切换为对应排布。",
            styles["bullet"],
        )
    )
    story.append(
        Paragraph(
            "<b>第 2 步 · 开启麦克风并检查电平</b>：点击顶栏「开启麦克风」，对准话筒吹奏 4 孔吹音（1）。确认顶栏电平表跳动、舞台 4 孔亮起蓝色提示，且音高指针落在绿区（±10¢ 内）。若底噪偏大，可在右下角点击「采样降噪」安静采样 1.5 秒自动设定降噪门。",
            styles["bullet"],
        )
    )
    story.append(
        Paragraph(
            "<b>第 3 步 · 导入伴奏或开启节拍器</b>：在左侧「伴奏与波形」卡片点击「导入伴奏」（支持 MP3/WAV/FLAC），或直接开启下方节拍器。需要反复抠某一句时，在波形上拖拽即可框选 A-B 循环区间。",
            styles["bullet"],
        )
    )
    story.append(
        Paragraph(
            "<b>第 4 步 · 戴上有线耳机并开始录音</b>：戴上有线耳机防止伴奏漏音进入麦克风。点击右下角红色「开始录音」（或按快捷键 <b>R</b>），软件会在预备拍（可选 1 小节）后同步播放伴奏并录制你的干声；完成后再按 <b>R</b> 停止，新音轨会自动出现在「多轨叠录机架」中。",
            styles["bullet"],
        )
    )
    story.append(
        Paragraph(
            "<b>第 5 步 · 切换音色试听与混缩导出</b>：在右上角「口琴专属音色预设」点击「清亮独奏」或「芝加哥布鲁斯」，点击右下角「试听成品」即时听取伴奏 + 口琴湿声混音效果。满意后点击「导出成品」，选择 <b>WAV（无损母带）/ FLAC / 320kbps MP3</b> 或 <b>1080p 动态简谱视频</b> 一键出片。",
            styles["bullet"],
        )
    )

    # ==================== 第 3 章 ====================
    story.append(Paragraph("第 3 章 · 音频设备、WASAPI 低延迟与声卡通道详解", styles["h1"]))
    story.append(Paragraph("3.1 WebAudio 与原生 WASAPI 驱动对比", styles["h2"]))
    story.append(
        make_styled_table(
            [
                ["<b>音频引擎</b>", "<b>典型耳返延迟</b>", "<b>核心特性</b>", "<b>推荐人群</b>"],
                ["WebAudio（默认）", "约 20–40 ms", "零配置即插即用，兼容笔记本内置麦、普通 USB 麦与系统默认声卡", "日常练琴、简谱跟吹、非实时耳返录音"],
                ["原生 WASAPI（Rust）", "约 5–15 ms（64–512 帧可调）", "绕过系统混音器延迟，支持缓冲帧数调节与 XRun 丢帧计数器", "外接专业 USB 声卡、需要开启软件实时耳返、高节奏布鲁斯演奏"],
            ],
            [36, 36, 56, 44],
            styles,
        )
    )
    story.append(Spacer(1, 2 * mm))
    story.append(Paragraph("3.2 设置中的「声卡通道」有什么讲究？", styles["h2"]))
    story.append(
        Paragraph(
            "外接双接口或多通道声卡（如 Focusrite Scarlett 2i2、Steinberg UR22 等）时，Windows 默认会将第 1 路话筒放进立体声左声道、第 2 路放进右声道。右上角「全局设置 → 声卡输入通道」提供三档精确路由：",
            styles["body"],
        )
    )
    story.append(
        Paragraph(
            "• <b>通道 1（默认，单声道左）</b>：只抓取 Input 1。<b>笔记本内置麦、普通单口 USB 麦，或话筒插在声卡 1 口时，必须选通道 1</b>。",
            styles["bullet"],
        )
    )
    story.append(
        Paragraph(
            "• <b>通道 2（单声道右）</b>：只抓取 Input 2。当你的话筒插在双口声卡的 <b>2 口（Right）</b> 而 1 口接了吉他或闲置时，选通道 2 才能正常拾音。",
            styles["bullet"],
        )
    )
    story.append(
        Paragraph(
            "• <b>立体声混合（双麦平均）</b>：将 1 口与 2 口信号按 (L+R)/2 混合。<b>仅当两只麦克风同时录制立体声时使用</b>；如果只插了一只麦却误选「立体声混合」，不仅会把空载通道的底噪混进来，还会导致有效音量直接减半（-6 dB）。",
            styles["bullet"],
        )
    )
    story.append(Paragraph("3.3 硬件监听防回声、热插拔兜底与蓝牙提示", styles["h2"]))
    story.append(
        Paragraph(
            "• <b>防双重回声</b>：若你的外置声卡开启了自带的「Direct Monitor（硬件零延迟直通监听）」，请务必关闭底栏「耳返」按钮，否则耳机里会同时听到硬件干声与软件延迟湿声导致回声。",
            styles["bullet"],
        )
    )
    story.append(
        Paragraph(
            "• <b>USB 热插拔自动兜底</b>：练琴或录音过程中若麦克风意外拔出或掉线，HarpStudio 会自动切换回系统默认可用设备并弹出提示，不会卡死或闪退。",
            styles["bullet"],
        )
    )
    story.append(
        Paragraph(
            "• <b>声学与戴耳机对拍延迟校准向导</b>：点击录音卡片上的「校准 Xms」胶囊即可打开向导，支持<b>外放声学回环</b>与<b>戴耳机 8 拍 100 BPM 对拍校准</b>（通过起音中位数测算延迟，解决戴耳机叠录无法回环痛点），补偿值按 WebAudio 与 WASAPI 分别记忆。",
            styles["bullet"],
        )
    )
    story.append(
        Paragraph(
            "• <b>蓝牙耳机提示</b>：蓝牙音频协议固有 120–250 ms 无线传输延迟，会严重影响音准听感与叠录对齐。日常练琴与录音请优先使用 3.5mm / Type-C / 声卡直连<b>有线耳机</b>。",
            styles["bullet"],
        )
    )

    # ==================== 第 4 章 ====================
    story.append(PageBreak())
    story.append(Paragraph("第 4 章 · 孔位舞台、1–12 把位与调琴监测", styles["h1"]))
    story.append(Paragraph("4.1 琴型排布与半音阶倍低音标识", styles["h2"]))
    story.append(
        Paragraph(
            "• <b>十孔布鲁斯口琴</b>：显示 1–10 孔吹音（蓝）/ 吸音（橙）标准 Richter 排布，以及 1–4、6 孔吸音压音和 8–10 孔吹音压音音位。",
            styles["bullet"],
        )
    )
    story.append(
        Paragraph(
            "• <b>12 / 14 / 16 孔半音阶口琴</b>：支持推杆状态识别。推杆按下升半音的音符在舞台上以<b>青色（Teal）</b>高亮区分；14 孔与 16 孔低音扩展孔的倍低音区（如低八度 1–4 孔）在简谱中以左侧双点或下方点规范标识（•1 ~ •4）。",
            styles["bullet"],
        )
    )
    story.append(
        Paragraph(
            "• <b>24 孔复音口琴</b>：支持标准中音 24 孔排布与实时单音/八度音定位。",
            styles["bullet"],
        )
    )
    story.append(Paragraph("4.2 简谱/音名、口琴音高（-8va）与把位高亮", styles["h2"]))
    story.append(
        Paragraph(
            "• <b>显示模式切换</b>：舞台上方可随时切换「简谱 / 音名」以及「标准音高 / 口琴音高（-8va）」（方便习惯以低八度记谱的半音阶或十孔乐手对照）。",
            styles["bullet"],
        )
    )
    story.append(
        Paragraph(
            "• <b>曲目调性与 1–12 把位计算</b>：在舞台右侧选定「曲目调性」（例如用 C 调十孔吹奏 G 调曲目 = 二把位 Cross Harp），舞台会自动计算当前把位，为音阶内音标注主音圆点与压音徽标，帮助你快速建立跨调演奏思维。",
            styles["bullet"],
        )
    )
    story.append(Paragraph("4.3 实时音高轨迹与「调琴频率监测」", styles["h2"]))
    story.append(
        Paragraph(
            "舞台下方的「实时音高轨迹」可切换<b>音高轨迹 / 实时声波 / 呼吸力度</b>三种视图，绿区（±10¢）直观反映长音稳定性，非常适合练习 3 孔、4 孔压音控制与喉颤音（Vibrato）。"
            "点击舞台顶部的「调琴频率监测」，即可进入专业修琴/调音视图：支持 <b>A4 = 440–444 Hz</b> 基准微调，并以 <b>±3¢ 精密绿区</b> 实时显示目标音名、实测 Hz 与音分偏差。",
            styles["body"],
        )
    )

    # ==================== 第 5 章 ====================
    story.append(Paragraph("第 5 章 · 节拍器与伴奏播放工作流", styles["h1"]))
    story.append(Paragraph("5.1 专业节拍器与口琴节奏预设", styles["h2"]))
    story.append(
        Paragraph(
            "• <b>6 种节拍音色</b>：电子滴答、木鱼（Woodblock）、架子鼓（Drumkit）、牛铃（Cowbell）、沙锤（Shaker）、人声数拍（One-Two-Three-Four）。",
            styles["bullet"],
        )
    )
    story.append(
        Paragraph(
            "• <b>拍号与细分律动</b>：支持 2/4、3/4、4/4、6/8、12/8 等拍号与四分、八分、三连音、十六分、Swing 摇摆细分；支持 <b>Tap 测速</b>（连续点击 4 下自动算出曲速）与「节奏预设 (6)」一键套用（如 12/8 布鲁斯 Shuffle、6/8 民谣摇曳、3/4 华尔兹等）。",
            styles["bullet"],
        )
    )
    story.append(Paragraph("5.2 伴奏波形、人声消除与变速不变调", styles["h2"]))
    story.append(
        Paragraph(
            "导入外部伴奏（MP3/WAV/FLAC）后，系统会自动分析 BPM 与拍点网格。按下快捷键 <b>G</b> 可开启「拍点网格吸附」，让鼠标拖拽的 A-B 循环区间精确对齐小节线。"
            "若伴奏带有原唱，可开启「人声消除（Vocal Cut）」削弱中置人声；需要慢练或换调时，支持 <b>0.5x–1.5x 变速不变调</b> 与 <b>±12 半音升降调</b>。",
            styles["body"],
        )
    )

    # ==================== 第 6 章 ====================
    story.append(PageBreak())
    story.append(Paragraph("第 6 章 · 动态简谱跟吹、30 天课程与进阶训练", styles["h1"]))
    story.append(Paragraph("6.1 动态简谱跟吹与练后复盘", styles["h2"]))
    story.append(
        Paragraph(
            "在高级模式工作台展开「动态简谱跟吹 &amp; 孔位映射」，支持以下核心功能：",
            styles["body"],
        )
    )
    story.append(
        Paragraph(
            "• <b>多格式曲谱导入</b>：内置分级练习曲与经典曲目，同时支持导入本地 <b>.txt 文本简谱、.json 工程谱、.mid MIDI 文件</b>（自动识别主旋律并映射为口琴孔位）。",
            styles["bullet"],
        )
    )
    story.append(
        Paragraph(
            "• <b>卡点等音与固定调/首调</b>：零基础可开启「等音模式」（吹对当前音符才推进下一拍）；支持固定调 / 首调切换与 ±24 半音移调。",
            styles["bullet"],
        )
    )
    story.append(
        Paragraph(
            "• <b>小节 A-B 循环与自动提速</b>：点击任意小节即可设为循环起点/终点；开启自动提速后，<b>连续 2 遍得分 ≥ 90 分会自动提速 +5 BPM</b>，循序渐进突破速度瓶颈。",
            styles["bullet"],
        )
    )
    story.append(
        Paragraph(
            "• <b>练后复盘时间轴</b>：每次跟吹结束后，系统生成全曲音准、抢拍/拖拍（ms 偏差）与错音孔位明细，支持一键生成「薄弱孔位专项练习」。",
            styles["bullet"],
        )
    )
    add_screenshot(story, "02-follow-along.png", "图 6-1 动态简谱跟吹、实时卡拉 OK 扫光与孔位映射（高级模式扩展区）", styles)

    story.append(Paragraph("6.2 十孔 & 半音阶双轨 30 天系统课程", styles["h2"]))
    story.append(
        Paragraph(
            "• <b>十孔布鲁斯 30 天路线</b>：从单孔吐音、长音气息控制逐步过渡到 4 孔/3 孔压音、布鲁斯音阶与民谣独奏。",
            styles["bullet"],
        )
    )
    story.append(
        Paragraph(
            "• <b>半音阶 30 天路线与 18 首分级曲库</b>：内置 18 首分级半音阶曲目，跟吹时实时显示 <b>「推杆：松开 / Tab 按下」</b> 提示；配套「半音阶 12 调」模块提供 <b>27 种音阶/布鲁斯/爵士模式</b> 与四维技巧诊断雷达。",
            styles["bullet"],
        )
    )
    story.append(
        Paragraph(
            "• <b>布鲁斯 Cross Harp（二把位）专题</b>：专为 C 调十孔吹奏 1=G 设计的 6 课渐进课程，系统训练根音律动、4 孔与 3 孔压音、喉颤音、芝加哥 Riff 与 12 小节完整独奏。",
            styles["bullet"],
        )
    )
    story.append(Paragraph("6.3 听音找孔训练 & 复盘简谱轨", styles["h2"]))
    story.append(
        Paragraph(
            "• <b>听音找孔 &amp; 压音肌肉记忆训练</b>：随机播放目标单音或二音短句，由你盲吹响应，实时记录命中率并生成各孔位准确率热力图。<br/>"
            "• <b>复盘简谱轨（边录边记）</b>：吹奏即兴或练琴时同步将实测音高实时转写为简谱 + 口琴孔位，录完即可回看刚才吹出了什么乐句，并可一键保存为可跟吹曲谱。",
            styles["body"],
        )
    )

    # ==================== 第 7 章 ====================
    story.append(PageBreak())
    story.append(Paragraph("第 7 章 · 即兴伴奏引擎（Jam）与即兴教练", styles["h1"]))
    story.append(Paragraph("7.1 无需外部音频的实时乐队合成", styles["h2"]))
    story.append(
        Paragraph(
            "在工作台扩展区切换到「即兴伴奏」标签页（支持折叠收起），内置纯 WebAudio 实时合成的鼓组、贝斯与键盘和弦乐队，零外部素材即可随时开练即兴：",
            styles["body"],
        )
    )
    story.append(
        make_styled_table(
            [
                ["<b>类别</b>", "<b>内置选项</b>"],
                ["6 种伴奏风格", "布鲁斯 Shuffle、慢布鲁斯（12/8）、布鲁斯摇滚、放克（Funk）、爵士摇摆（Swing）、流行抒情"],
                ["7 套标准和弦进行", "12 小节布鲁斯、快速 IV 级 12 小节布鲁斯、小调布鲁斯、爵士 II-V-I、Rhythm Turnaround、流行 1-5-6-4、卡农进行（支持自定义输入和弦）"],
                ["独立混音与循环", "鼓组 / 贝斯 / 和弦三路独立音量推子，支持无限循环或指定 1–4 遍自动停止，支持「按口琴推荐」一键匹配二把位调性"],
            ],
            [38, 134],
            styles,
        )
    )
    story.append(Spacer(1, 2 * mm))
    story.append(Paragraph("7.2 即兴教练（孔位实时指引）与一键出片", styles["h2"]))
    story.append(
        Paragraph(
            "• <b>孔位实时指引</b>：开启「孔位实时指引」并选择一把位 / 二把位 Cross / 三把位后，口琴舞台会随当前小节和弦实时刷新<b>和弦内音（强提示）/ 音阶可用音 / 避开音</b>，并在演奏结束后给出即兴和弦贴合度评分。<br/>"
            "• <b>渲染为录音底轨 &amp; 一键导出</b>：点击「渲染为录音底轨」可将当前伴奏（上限 300 秒）直接渲染进左侧伴奏区，随后即可像普通伴奏一样叠录口琴并一键混缩导出为音频或视频。",
            styles["body"],
        )
    )
    add_screenshot(story, "03-jam-coach.png", "图 7-1 即兴伴奏引擎、12 小节和弦进行格与即兴教练面板", styles)

    # ==================== 第 8 章 ====================
    story.append(PageBreak())
    story.append(Paragraph("第 8 章 · 练习动力、段位考核与成就海报", styles["h1"]))
    story.append(Paragraph("8.1 每日目标、严格连续打卡与曲库星级", styles["h2"]))
    story.append(
        Paragraph(
            "点击顶栏右上角的「今日目标环」（例如 0/15m）即可打开练习动力与音准仪表盘：",
            styles["body"],
        )
    )
    story.append(
        Paragraph(
            "• <b>严格打卡规则</b>：每日有效吹奏或跟吹累计满 <b>1 分钟</b> 即可点亮当日打卡并延续连续天数（Streak）。<b>系统严格记录真实练习轨迹，不支持补签</b>；今日目标可在 5–60 分钟间自由调整。",
            styles["bullet"],
        )
    )
    story.append(
        Paragraph(
            "• <b>曲库星级（1–3★）</b>：跟吹曲目按「历史最高分 + 完成次数」综合解锁 1★（≥60 分）、2★（≥80 分且完成 ≥2 次）、3★（≥90 分且完成 ≥3 次）。",
            styles["bullet"],
        )
    )
    story.append(Paragraph("8.2 十项内置成就徽章与双轨 3 阶段位考核", styles["h2"]))
    story.append(
        make_styled_table(
            [
                ["<b>体系</b>", "<b>内容明细</b>"],
                ["10 项成就徽章", "初试啼声（首次有效练习）、三日养成、七日连击、月度坚持（30 天）、曲库新星（累计 5★）、三星大师（首曲 3★）、课程行者（完成 30 天课程打卡）、即兴乐手（完成即兴伴奏练习）、技巧 S 级（四维技巧诊断获 S）、五小时里程碑"],
                ["十孔 3 阶段位", "一阶·初识单音（≥60% 获「单音入门」）→ 二阶·民谣律动（≥80% 获「民谣乐手」）→ 三阶·布鲁斯进阶（≥92% 获「布鲁斯达人」）"],
                ["半音阶 3 阶段位", "一阶·中音入门（≥60% 获「半音初阶」）→ 二阶·半音跨越（≥80% 获「半音行者」）→ 三阶·独奏精进（≥92% 获「半音大师」）"],
            ],
            [36, 136],
            styles,
        )
    )
    story.append(Spacer(1, 2 * mm))
    story.append(Paragraph("8.3 纯本地高清成就海报导出", styles["h2"]))
    story.append(
        Paragraph(
            "在仪表盘内点击「生成分享海报」，可纯本地渲染 <b>1080×1350</b> 竖版高清成就海报（内置 <b>深海夜色 / 浅色极简 / 暖纸护眼 / 复古木调</b> 4 套配色），支持一键保存 PNG 或直接复制到系统剪贴板。",
            styles["body"],
        )
    )
    add_screenshot(story, "04-tracker-poster.png", "图 8-1 练习动力仪表盘、7 日打卡条、成就徽章墙与段位概览", styles)

    # ==================== 第 9 章 ====================
    story.append(PageBreak())
    story.append(Paragraph("第 9 章 · DSP 音色、多轨编辑、后期降噪与出片", styles["h1"]))
    story.append(Paragraph("9.1 口琴专属 DSP 音色预设与声学空间", styles["h2"]))
    story.append(
        make_styled_table(
            [
                ["<b>音色预设</b>", "<b>声音风格特点</b>", "<b>适用曲风</b>"],
                ["干声无损", "旁路直出，仅保留基础低切防喷麦", "音准检查、后期自行接 DAW 混音"],
                ["清亮独奏", "木质棚录空间 + 适度高频空气感与压缩", "流行翻奏、民谣独奏、视频出片首选"],
                ["温暖半音阶", "大音乐厅宽声场 + 柔和中频润色，抑制高音刺耳", "半音阶抒情曲、古典/动漫配乐"],
                ["芝加哥布鲁斯", "电子管音箱箱体谐振 + 过载饱和 + 短延迟", "十孔布鲁斯二把位 Riff、摇滚独奏"],
                ["插件扩展音色", "「午夜爵士大厅」与「复古 Lo-Fi 唱片」", "爵士标准曲、复古胶片感小品"],
            ],
            [36, 78, 58],
            styles,
        )
    )
    story.append(
        Paragraph(
            "此外支持 <b>A/B 对比试听</b>、<b>自定义音色参数</b>（高/低通、三段 EQ、压缩阈值/比、过载、混响湿声/衰减）与 <b>8 种声学空间</b>（木质棚录、大音乐厅、爵士酒馆、音箱箱体、板式、厅堂、弹簧及本地 <b>.wav 脉冲响应 IR 导入</b>）。",
            styles["body"],
        )
    )
    story.append(Paragraph("9.2 多轨叠录机架、精细修音与出片格式", styles["h2"]))
    story.append(
        Paragraph(
            "• <b>多轨叠录与声像</b>：支持不限轨数叠录或导入本地音轨文件，每轨支持独立音量、声像（Pan）、静音（M）/独奏（S）与 Take 切片切换；支持 <b>15 步撤销/重做（Ctrl+Z / Ctrl+Y）</b>。<br/>"
            "• <b>精细修音工具</b>：框选任意波形片段即可执行静音、裁剪、淡入淡出，以及针对口琴录音痛点的 <b>消咔哒（De-Click）/ 压呼吸声（De-Breath）/ 防喷麦（De-Pop）</b> 和 <b>FFT 频谱降噪</b>。<br/>"
            "• <b>智能混音与多平台响度</b>：一键开启「伴奏让位」自动为口琴中频让出空间；支持 <b>B站 (-14 LUFS) / 抖音 (-16 LUFS) / 音乐平台 (-12 LUFS) / 原动态</b> 四档响度自检与导出；视频导出支持 <b>1080p 横屏/竖屏动态简谱视频</b>。",
            styles["body"],
        )
    )

    # ==================== 第 10 章 ====================
    story.append(Paragraph("第 10 章 · 曲目与项目中心 & 插件扩展生态", styles["h1"]))
    story.append(Paragraph("10.1 曲目与项目中心（Ctrl+Shift+P）", styles["h2"]))
    story.append(
        Paragraph(
            "「曲目与项目中心」采用「一首歌一个独立工程」理念，将某首曲目的伴奏、多轨录音、波形段落标记、当前调性、音色预设与关联简谱集中打包管理。支持收藏星标、按最近更新/名称排序、在全局设置中自定义或迁移工程存储目录，以及导出轻量（仅工程参数）或完整（含音频）<b>.harppack 分享包</b>。此外，在顶栏「设置 → 个人数据备份 / 恢复」或动力仪表盘中，所有用户均可<b>免费导出/导入 <code>.harpbackup.json</code></b>，一键迁移打卡记录、星级、段位、自定义曲谱与 DSP 预设（不影响 Pro 离线授权）；若录音未保存时误触关闭窗口，软件会弹出离开确认防止丢轨。",
            styles["body"],
        )
    )
    story.append(
        Paragraph(
            "• <b>GeneralUser GS 真实采样音色 &amp; 孔位谱纸导出（Pro 专享）</b>：Pro 用户可开启内置 GeneralUser GS 真实音色库（支持钢琴 / 电钢琴 / 口琴 / 尼龙吉他示范切换、节拍器真实打击乐与 Jam 离线混缩），并可在动态简谱工具栏一键导出高清 PNG 谱图、A4 可打印 PDF 或纯文本孔位谱。",
            styles["bullet"],
        )
    )
    add_screenshot(story, "06-project-hub.png", "图 10-1 曲目与项目中心（支持新建、加载、收藏、备份与 .harppack 分享）", styles)

    story.append(Paragraph("10.2 插件中心（一切皆插件 · 能力扩展）", styles["h2"]))
    story.append(
        Paragraph(
            "点击顶栏拼图图标打开「插件中心」，可按需启用或禁用内置插件（音色包、主题包、动态简谱跟吹、节拍器预设、多轨机架、听音找孔、半音阶 12 调、复盘简谱轨、即兴伴奏），也可导入社区 JSON 曲谱/音色/主题扩展包或自定义 JS 插件，并支持一键导出标准插件模板。",
            styles["body"],
        )
    )
    add_screenshot(story, "05-plugins.png", "图 10-2 插件中心（内置插件管理、JSON/JS 导入与模板导出）", styles)

    # ==================== 附录 A & B ====================
    story.append(PageBreak())
    story.append(Paragraph("附录 A · 全局快捷键完整速查表", styles["h1"]))
    story.append(
        make_styled_table(
            [
                ["<b>快捷键</b>", "<b>功能说明</b>", "<b>适用范围</b>"],
                ["Space", "播放 / 暂停伴奏与动态简谱跟吹", "全局"],
                ["R", "开始 / 停止录音", "录音"],
                ["M", "开启 / 关闭节拍器", "全局"],
                ["Shift + M", "静音 / 取消静音节拍器", "节拍器"],
                ["[ / ]", "节拍器速度 -2 / +2 BPM", "节拍器"],
                ["F", "切换专注舞台模式", "全局"],
                ["G", "切换 A-B 循环按拍点网格吸附", "全局"],
                ["Ctrl + Z / Ctrl + Y", "多轨编辑撤销 / 重做（最多 15 步）", "工程编辑"],
                ["Ctrl + Shift + P", "打开曲目与项目中心", "工程管理"],
                ["?", "打开应用内快捷键速查弹窗", "全局"],
                ["Esc", "关闭当前弹窗或退出沉浸/专注模式", "弹窗/模式"],
            ],
            [42, 92, 38],
            styles,
        )
    )
    story.append(Spacer(1, 5 * mm))
    story.append(Paragraph("附录 B · 常见问题排查（FAQ）与诊断包导出", styles["h1"]))
    story.append(
        make_styled_table(
            [
                ["<b>常见现象</b>", "<b>原因与快速解决方法</b>"],
                ["开启麦克风后无信号 / 电平不动", "1) 检查 Windows 隐私设置是否允许桌面应用访问麦克风；2) 若使用双口外置声卡且麦插在 2 口，请将全局设置「声卡输入通道」改为「通道 2」；3) 检查降噪门阈值是否设得过高。"],
                ["耳机里听到自己声音有延迟或回声", "1) 外置声卡若开了硬件直通监听，请关闭软件底栏「耳返」；2) 使用软件耳返时，请在全局设置切到原生 WASAPI 并调低缓冲（128–256 帧），且避免使用蓝牙耳机。"],
                ["工程目录提示权限受限或无法写入", "若 Windows Defender 开启了「受控文件夹访问权限」拦截了文档目录，软件会自动安全回退至 AppData；你也可在全局设置中手动指定一个非受控的本地文件夹。"],
                ["遇到界面异常或需要反馈 Bug", "1) 若触发错误兜底页，直接点击「导出诊断报告 (JSON)」或「重新加载应用」；2) 正常状态下打开右上角「帮助 (?)」点击左下角「导出诊断包 (.json)」，即可打包设备信息、Schema 版本与运行日志。"],
            ],
            [48, 124],
            styles,
        )
    )

    doc.build(story, onFirstPage=draw_header_footer, onLaterPages=draw_header_footer)
    return output_path


if __name__ == "__main__":
    out = build_pdf()
    print(f"Generated: {out} ({out.stat().st_size} bytes)")
