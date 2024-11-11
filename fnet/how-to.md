# @fnet/auto-conda-env Developer Guide

## Overview

The `@fnet/auto-conda-env` library offers developers a streamlined way to manage Conda environments dynamically within their applications. It simplifies the creation and reuse of environments by automatically managing package dependencies and Python versions. Developers can specify desired packages and Python versions, and the library will either create a new environment or reuse an existing one that matches the requirements, optimizing resource usage and reducing setup time.

## Installation

To install the `@fnet/auto-conda-env` library, you can use npm or yarn. Here are the installation commands:

```bash
npm install @fnet/auto-conda-env
```
or
```bash
yarn add @fnet/auto-conda-env
```

## Usage

To begin using this library, import the default function and provide the required parameters. Here’s a straightforward example:

```javascript
import autoCondaEnv from '@fnet/auto-conda-env';

async function setupEnvironment() {
  try {
    const envDetails = await autoCondaEnv({
      pythonVersion: "3.9",
      packages: [
        { name: 'numpy', version: '^1.21' },
        { name: 'pandas', version: '^1.3' }
      ],
      defaultChannel: 'conda-forge',
      strictChannelMatch: false,
    });

    console.log(`Environment directory: ${envDetails.envDir}`);
    // Use the environment's Python interpreter
    const output = await envDetails.runCode('print("Hello from Conda!")');
    console.log(output);
  } catch (error) {
    console.error('Failed to setup environment:', error.message);
  }
}

setupEnvironment();
```

## Examples

### Basic Example

Create and use an environment with specified Python version and packages:

```javascript
import autoCondaEnv from '@fnet/auto-conda-env';

async function basicUsage() {
  const environment = await autoCondaEnv({
    pythonVersion: "3.7",
    packages: [{ name: 'flask', version: '^2.0' }]
  });

  console.log(`Environment is set up at: ${environment.envDir}`);
  const result = await environment.runCode('import flask; print(flask.__version__)');
  console.log(`Flask version: ${result}`);
}

basicUsage();
```

### Running a Python Script

Execute a Python script using the Conda environment:

```javascript
import autoCondaEnv from '@fnet/auto-conda-env';
import { writeFileSync } from 'fs';
import { join } from 'path';

async function runPythonScript() {
  const environment = await autoCondaEnv({
    pythonVersion: "3.8",
    packages: [{ name: 'matplotlib' }]
  });

  const scriptPath = join(environment.envDir, 'script.py');
  writeFileSync(scriptPath, 'import matplotlib; print("Matplotlib installed")');

  const output = await environment.runFile(scriptPath);
  console.log(output);
}

runPythonScript();
```

## Acknowledgement

The `@fnet/auto-conda-env` library leverages `node:child_process` and `node:crypto` modules for process and cryptographic operations. Additionally, `semver` is used for semantic versioning, ensuring flexible package management.