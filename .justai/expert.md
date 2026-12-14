---
tags:
  - auto-conda-env
  - flownet
  - index
  - node
  - python
  - conda
  - venv

summary: |
  The index for `fnetai/auto-conda-env` (`@fnet/auto-conda-env`): a Flownet node that creates
  or reuses a Python environment, conda or venv, for a Python version and a set of packages,
  and runs Python in it. The Flownet CLI uses it for its Python runtime and as the
  `auto-conda-env:` step of a flow.

queries:
  # Questions
  - "What is @fnet/auto-conda-env?"
  - "How does Flownet create a Python environment?"
  - "Why does the Python runtime of Flownet need conda?"

  # Noun/keyword phrases
  - "auto-conda-env"
  - "auto conda environment"
  - "reuse a conda environment"

  # Imperative/task forms
  - "Create a Python environment with packages from a Flownet node or flow"
---

# `@fnet/auto-conda-env`

A Flownet node that gives you a Python environment with what you asked for: a Python
version and a set of packages. It reuses an environment that already has them, and creates
one only when none does. What it gives back runs Python, pip or a program of that
environment.

| Document | What it answers |
|---|---|
| [reference/auto-conda-env.md](expert/reference/auto-conda-env.md) | What it is for, the shared and the dedicated environment, the input, what it returns, where the Flownet CLI uses it, and its limits. |

Sources synced with it: `src/` (the node and its Python twin) and `fnet/` (the input schema
and the how-to).
