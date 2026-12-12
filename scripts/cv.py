"""Typeset the public, one-page CV from its accessible HTML counterpart."""

from argparse import ArgumentParser
from pathlib import Path
import re

from bs4 import BeautifulSoup
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import letter
from reportlab.lib.utils import simpleSplit
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas

SITE = Path(__file__).resolve().parents[1] / "docs"
parser = ArgumentParser()
parser.add_argument("--font", default="/System/Library/Fonts/Avenir Next.ttc")
args = parser.parse_args()
for family, index in (("Avenir", 7), ("Medium", 5), ("Demi", 2), ("Bold", 0)):
    pdfmetrics.registerFont(TTFont(family, args.font, subfontIndex=index))

content = BeautifulSoup((SITE / "resume.html").read_text(), "html.parser").main
for text in list(content.find_all(string=True)):
    text.replace_with(re.sub(r"\s+", " ", text).strip())
destination = SITE / "assets" / "Yang-Qian-CV.pdf"
pdf = Canvas(str(destination), pagesize=letter, invariant=True, initialFontName="Avenir")
pdf.setAuthor(content.h1.text)
pdf.setTitle(f"{content.h1.text} — Selected CV")
pdf.setCreator("Yang Qian")
ink, body, accent = "#101620", "#323c4a", "#095cc7"
left, right = 46, letter[0] - 46
width = right - left


def line(x, y, text, face="Avenir", size=10.6, color=body, href=None):
    length = pdf.stringWidth(text, face, size)
    if x + length > right + 0.01:
        raise ValueError(f"Line exceeds text area: {text}")
    pdf.setFillColor(HexColor(color))
    pdf.setFont(face, size)
    pdf.drawString(x, y, text)
    if href:
        pdf.linkURL(href, (x, y - 3, x + length, y + size), relative=0, thickness=0)
    return x + length


y = 728
line(left, y, content.h1.text, "Bold", 32, ink)
line(left, y - 22, content.select_one(".role").text, "Medium", 12.5)
x = left
for link in content.select(".contact a"):
    x = line(x, y - 43, link.text, "Demi", 10.5, accent, link["href"]) + 22
y -= 59
for section in content.select("section"):
    pdf.setStrokeColor(HexColor("#ced5df"))
    pdf.setLineWidth(0.6)
    pdf.line(left, y, right, y)
    y -= 23
    line(left, y, section.h2.text, "Bold", 15, ink)
    y -= 21
    for item in section.select("article"):
        if item.h3:
            aside = item.select_one("span,a")
            x = right - pdf.stringWidth(aside.text, "Demi", 10.2)
            link = aside.get("href")
            line(x, y, aside.text, "Demi", 10.2, accent if link else body, link)
            for row in simpleSplit(item.h3.text, "Demi", 11.3, x-left-20):
                line(left, y, row, "Demi", 11.3, ink)
                y -= 15
        for paragraph in item.select("p"):
            for row in simpleSplit(paragraph.text, "Avenir", 10.6, width):
                line(left, y, row)
                y -= 14
        y -= 10

if y + 24 < 35:
    raise ValueError("Content exceeds one page")
pdf.showPage()
pdf.save()
print(f"Last baseline at {y+24:.0f} pt. Saved {destination.name}.")
