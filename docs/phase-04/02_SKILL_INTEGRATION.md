# Impeccable integration

The project-scoped Codex skill is in `.agents/skills/impeccable/`. It is based on the official universal release **4.13.6**, upstream commit `cfbddd632568e4d04a591ed7d5aec543c71cc32e`, under Apache-2.0. The archive SHA-256 matched the release metadata `bbb211eb46ec6148ed091a1293596226258c5136ecab3c5215dde194d1d3026f`. [Official skill release](https://github.com/pbakaus/impeccable/releases/tag/skill-v4.13.6)

The project uses the Codex Markdown package and reference playbooks with a local-only setup block. The archive also includes launchers, browser helpers and agent-specific hook configurations. The Windows launcher can obtain a separate executable. The project configuration omits these pieces. The current session discovered the skill, and its reviewed guidance was applied manually, with local screenshot and audit tools run separately. No upstream CLI command, detector, hook, remote render or delegated critique ran.

| Upstream workflow | Applied in this project |
|---|---|
| Shape and Operate | Organized the interface around lookup, kitchen references and document review |
| Typeset and Layout | Reworked Golos Text hierarchy, quantities, photo cards, spacing and structural grouping |
| Adapt and Harden | Reviewed narrow and enlarged layouts, source ambiguity, missing photos and PDF fallbacks |
| Critique, Audit and Polish | Compared rendered screens, exercised navigation and reviewed contrast, naming and wrapping through Playwright and axe |
| Document | Recorded the implemented tokens and component behavior in DESIGN.md |

Secondary references provided guidance on recognizable navigation, typography hierarchy and data-first layouts. [Awesome DESIGN.md](https://github.com/VoltAgent/awesome-design-md) · [Anthropic frontend design](https://github.com/anthropics/skills/tree/main/skills/frontend-design) · [Stitch skills](https://github.com/google-labs-code/stitch-skills)
