---
tags:
  - auto-conda-env
  - reference
  - python
  - conda
  - venv
  - node

summary: |
  The reference for `@fnet/auto-conda-env`: a Flownet node that creates or reuses a Python
  environment (conda or venv) for a Python version and a set of packages, and runs Python,
  pip or a program in it. Covers the shared environments (no envDir) and the dedicated one
  (envDir), the input, what it returns, where the Flownet CLI uses it (the Python runtime,
  the auto-conda-env: step of a flow), the Python twin, and its limits.

queries:
  # Questions
  - "How do I get a Python environment with packages from a Flownet node?"
  - "Does auto-conda-env reuse an environment that already has the packages?"
  - "Where does auto-conda-env keep its environments?"
  - "What is the difference between envDir and no envDir in auto-conda-env?"
  - "Can auto-conda-env make a venv instead of a conda environment?"
  - "How does the Flownet CLI build a Python node?"

  # Noun/keyword phrases
  - "auto-conda-env envDir envType venv"
  - "~/.auto_conda_envs"
  - "runCode runFile runPip runBin"
  - "CONDA_BIN PYTHON_BIN"

  # Imperative/task forms
  - "Run Python code with given packages from JavaScript"
---

# `@fnet/auto-conda-env`

## What it is for

A JavaScript program, or a flow, that needs Python with some packages should not have to
create an environment every time, nor share one that has the wrong versions. This node is
asked for a Python version and a set of packages. It gives back an environment that has them:
one that already exists when one does, a new one otherwise. What it gives back runs Python
code, a Python file, pip or a program installed in that environment.

The Flownet CLI depends on it. Its Python runtime runs the import parser in an environment
made by this node, and a flow can take one with an `auto-conda-env:` step.

## Two ways to find an environment

| Called with | What it does |
|---|---|
| no `envDir` (shared) | It looks through every environment in `~/.auto_conda_envs/`. The first one with a matching Python version (`semver.satisfies`) and every requested package (name, version range, and channel when `strictChannelMatch`) is reused. Otherwise it creates one in `~/.auto_conda_envs/<hash>`, a hash of the version and the packages, so the same request lands in the same place. |
| `envDir` (dedicated) | The environment is that folder, resolved against the working directory (the Flownet CLI uses `.workspace/.conda`). It is reused when its Python and packages match. Otherwise it is created or completed there. |

With no packages, the Python version alone decides. After creating or completing one, it
writes `metadata.json` in the environment: what was asked, what is installed, and the
`envType`. Reuse reads that file.

## Input

| Field | | |
|---|---|---|
| `pythonVersion` | required | a semver range, e.g. `"3.12"`, `">=3.8"` |
| `packages` | required | `[{ package, version?, channel? }]`; `version` is a semver range, given to pip in its own form (`^1.2` → `>=1.2.0,<2.0.0-0`) |
| `envType` | `conda` | `conda`, or `venv` to make a venv with a Python found on the machine |
| `envDir` | none | a dedicated environment (above) |
| `name` | none | the name of a conda environment it creates |
| `defaultChannel` | `pypi` | the channel of a package that names none |
| `strictChannelMatch` | `false` | reuse only when the channels match too |

Packages are installed with the pip of the environment.

- **Conda:** found as `conda`, else `mamba`, or named by `CONDA_BIN`.
- **Python for a venv:** found among the usual names for the version, or named by `PYTHON_BIN`.

## What it returns

```js
import autoCondaEnv from '@fnet/auto-conda-env';

const env = await autoCondaEnv({ envDir: './.venv', envType: 'venv', pythonVersion: '>=3.8',
  packages: [{ package: 'six' }] });

env.envDir;      // the folder
env.pythonBin;   // its python (bin/python, or Scripts\python.exe on Windows)
env.pipBin;      // its pip
await env.runCode('import six; print(six.__version__)');
await env.runFile('script.py', ['--flag']);
await env.runPip(['list']);
await env.runBin('some-tool', ['--help']);
```

The run functions run through `@fnet/shell-flow`. Their third argument is passed to it, so
`{ captureName: 'result' }` captures what the command printed. The CLI reads the import
parser's answer that way.

## Where the Flownet CLI uses it

- **The Python runtime** (`runtime.type: python`): the build asks for a shared environment
  with Python 3.12 and `fnet-import-parser` (no `envDir`, so `conda`). It runs the parser on
  the node's entry file to find its third-party imports, then makes the project's own
  environment from them and the project's `dependencies:`. This is why building a Python node
  needs conda on the machine (or `CONDA_BIN`), in CI too.
- **A flow:** `auto-conda-env:` is a step of a flow, the node called with its input (`envDir`
  is the field the short form fills). See the CLI's `reference/flows.md`.

## The Python twin

`src/index.py` is the same node for the Python runtime (`--ftag py`, published as
`fnet_auto_conda_env`): the same two ways and `metadata.json`, conda only.

## Tests

`test/venv.test.js` builds the library as it is published and creates a venv with `six` in a
folder of its own, imports it with the environment's Python, then asks again and gets the
same environment back. CI runs it on every pull request (`.github/workflows/test.yml`).

## Limits

- **Shared environments are matched in folder order.** The first match wins, whatever its
  `envType`: a request for a venv can get an existing conda environment, and the other way
  round.
- **Shared creation calls `conda` by that name.** It does not use the `CONDA_BIN` /`mamba`
  lookup the dedicated path uses.
- **Nothing is ever removed.** Environments in `~/.auto_conda_envs/` stay until deleted by
  hand.
- **Arguments are joined into a command line** (`runFile`, `runCode`, `runPip`, `runBin`):
  pass arguments that need no quoting, or quote them yourself.
