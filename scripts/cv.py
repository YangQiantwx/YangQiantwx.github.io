"""Build the public CV from its HTML and check it against the home page."""

from argparse import ArgumentParser
from html import escape
from io import BytesIO
from pathlib import Path

from bs4 import BeautifulSoup
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas
from reportlab.platypus import Paragraph

SITE = Path(__file__).resolve().parents[1] / "docs"
parser = ArgumentParser()
parser.add_argument("--font", default="/System/Library/Fonts/Avenir Next.ttc")
args = parser.parse_args()
for family, index in (("Avenir", 7), ("Medium", 5), ("Demi", 2), ("Bold", 0)):
    pdfmetrics.registerFont(TTFont(family, args.font, subfontIndex=index))


def text(node):
    return " ".join(node.get_text().split())


content = BeautifulSoup((SITE / "resume.html").read_text(), "html.parser").main
home = BeautifulSoup((SITE / "index.html").read_text(), "html.parser")
publications = content.select_one("#publications")
papers = [(text(a), a["href"]) for a in home.select("#papers .citation h4 a")]
cv_papers = [(text(item.h3), item.a["href"]) for item in publications.select("article")]
if not papers or papers != cv_papers:
    raise ValueError(
        "Check publication titles, order and links in index.html and resume.html"
    )

destination = SITE / "assets" / "Yang-Qian-CV.pdf"
output = BytesIO()
pdf = Canvas(output, pagesize=letter, invariant=True, initialFontName="Avenir")
name = text(content.h1)
pdf.setAuthor(name)
pdf.setTitle(f"{name} — Curriculum Vitae")
pdf.setCreator(name)
ink, body, accent, quiet = "#101620", "#323c4a", "#095cc7", "#4a5668"
left, right = 46, letter[0] - 46
width = right - left


def line(x, y, label, face, size, color, href=None):
    length = pdf.stringWidth(label, face, size)
    if x + length > right + 0.01:
        raise ValueError(f"Line exceeds text area: {label}")
    pdf.setFillColor(HexColor(color))
    pdf.setFont(face, size)
    pdf.drawString(x, y, label)
    if href:
        pdf.linkURL(href, (x, y - 3, x + length, y + size), relative=0, thickness=0)
    return x + length


def block(y, node, face, size, leading, color, space=width):
    label = escape(text(node))
    if node.name == "h3" and " " in label:
        # Keep the last two title words together.
        start, end = label.rsplit(" ", 1)
        label = start + "&#160;" + end
    if node.strong:
        label = label.replace(
            name, f'<nobr><font name="Demi" color="{ink}">{name}</font></nobr>'
        )
    style = ParagraphStyle(
        "CV", fontName=face, fontSize=size, leading=leading, textColor=HexColor(color)
    )
    paragraph = Paragraph(label, style)
    _, height = paragraph.wrap(space, letter[1])
    paragraph.drawOn(pdf, left, y - height)
    return y - height


def rule(y):
    pdf.setStrokeColor(HexColor("#ced5df"))
    pdf.setLineWidth(0.6)
    pdf.line(left, y, right, y)


def section_at(y, section, papers=False):
    rule(y)
    line(left, y - 26, text(section.h2), "Bold", 16, ink)
    y -= 40
    for item in section.select("article"):
        aside = item.select_one("span,a")
        href = aside.get("href")
        x = right - pdf.stringWidth(text(aside), "Demi", 10.5)
        line(x, y - 12, text(aside), "Demi", 10.5, accent if href else quiet, href)
        y = block(
            y,
            item.h3,
            "Demi",
            11.6 if papers else 12.5,
            15 if papers else 17,
            ink,
            x - left - 16,
        )
        y -= 3
        for p in item.select("p"):
            if "byline" in p.get("class", []):
                y = block(y, p, "Avenir", 10.3, 13.6, quiet) - 2
            elif papers:
                y = block(y, p, "Medium", 10.4, 14, body)
            else:
                y = block(y, p, "Avenir", 11.3, 16, body)
        y -= 16 if papers else 18
    return y


def finish(y, number):
    if y < 45:
        raise ValueError(f"Check CV layout. Page {number} exceeds the text area.")
    rule(48)
    line(left, 29, name, "Medium", 10, quiet)
    label = f"{number} / 2"
    line(right - pdf.stringWidth(label, "Medium", 10), 29, label, "Medium", 10, quiet)
    pdf.showPage()


line(left, 716, name, "Bold", 34, ink)
line(left, 691, text(content.select_one(".role")), "Medium", 13, body)
x = left
for link in content.select(".contact a"):
    x = line(x, 665, text(link), "Demi", 11, accent, link["href"]) + 23
y = 643
for section in content.find_all("section", recursive=False):
    y = section_at(y, section)
finish(y, 1)

line(left, 718, "Publications", "Bold", 27, ink)
y = 695
for section in publications.select("section"):
    y = section_at(y, section, papers=True)
finish(y, 2)
pdf.save()
destination.write_bytes(output.getvalue())
print(f"Saved {destination.name} with {len(papers)} publications.")
