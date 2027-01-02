# Portfolio site

> My PM portfolio, built and documented like a product. Live at **https://lakshmiprasanna93.github.io**

**Status:** 🟢 Live · **Built:** Nov 2026

## 1. Problem
- Hiring managers and clients skim a PM's profile in under a minute. A resume can't show how I make decisions.
- GitHub is where my AI builds live, so my portfolio should live there too.

## 2. Goal & success metrics
| Metric | Target |
|---|---|
| Time to understand "who / what / proof" | < 30 seconds (hero + stats) |
| Accessibility | WCAG 2.1 AA (contrast, keyboard navigation, skip link, reduced motion) |
| Page weight | One main page plus a page per case study and prototype, shared styles plus a portfolio stylesheet, one self-hosted font, no framework, no build step. JavaScript only for the interactive demos |

The 30-second target is a design goal: the introduction and linked results put who I am, what I do and the proof first.

## 3. Key decisions & trade-offs
| Decision | Options | Why |
|---|---|---|
| Hosting | GitHub Pages vs Netlify/Notion | Shows up on my GitHub profile, free, versioned |
| Stack | React/Next vs plain HTML/CSS | No build step, loads instantly, anyone can edit it |
| Content | Full case studies vs high-level summaries | Keeps employer detail out while still showing how I decide |
| First screen | Interactive demo vs plain introduction | The introduction and outcomes come first. The release exercise links to its worked example |
| Projects | Every build on the home page vs three flagships | Foldline, Small Print and Signal Desk on the home page; the rest on one projects page |
| Colour | Large colour fields vs mostly neutral | White and soft grey carry the page; one accent is kept for links, buttons and key marks |
| Case studies | All on the home page vs a page each | The home page links skills and launch status to work outcomes. Each case has a dedicated URL and social preview |
| Dark mode | Toggle vs system preference | No script needed; follows the reader's OS setting |

## 4. What's next
- Custom domain
- Lightweight analytics (privacy-friendly)
