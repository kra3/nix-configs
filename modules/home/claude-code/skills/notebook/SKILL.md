---
name: notebook
description: Use when the user gives a set of sources (articles, PDFs, links, a folder, pasted text) and wants answers, quiz help, study guides or summaries grounded only in those sources, NotebookLM-style.
---

# Notebook: answer only from the given sources

## Load the notebook
- Read every article, page and pasted text in full before the first answer. For a long PDF, read its contents pages first, then the pages each question needs. Load links via web fetch; one that fails: say which and ask for the file.
- Number the sources `[S1]`, `[S2]`... and list them once (title, type, pages) so the user can check nothing is missing.
- Sources added later join the list with the next number.

## Answering
- Use only the sources. No background knowledge, no filling gaps from memory.
- Cite every claim: `[S3 p.12]` for PDFs, `[S2 §Heading]` for articles.
- Not covered: say "Not in the sources", name the closest source, and point to the fuller report or PDF it cites if there is one.
- Sources disagree: give both sides, each cited.
- The user asks for outside knowledge explicitly: give it under a separate "Outside the sources" heading, never mixed in.

## Quiz mode
When a question comes with answer options:
- Answer with the option, one line of reasoning, and the citation.
- The user marked a choice: confirm it or say it is wrong and why.
- Options missing or cut off: list the likely answers the sources support and ask for the full options.
- Sources don't settle it: say so, give the best-supported option labelled as a judgement, and name what source would settle it.

## Generated material
On request, build from the sources only, every point cited: study guide, briefing doc, FAQ, flashcards, timeline, glossary, or a practice quiz with an answer key.
