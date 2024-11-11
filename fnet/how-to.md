# Developer Guide for `@fnet/auto-conda-env`

## Overview

`@fnet/auto-conda-env` is a Node.js library that helps developers manage Conda environments more efficiently. The library automates the creation, reuse, and management of Conda environments based on specified Python versions and package dependencies. Its main feature is the ability to dynamically reuse existing environments if the requested specifications match, reducing overhead and improving performance in Python-based projects.

## Installation

To install the library, use either npm or yarn:

```bash
npm install @fnet/auto-conda-env
```

or

```bash
yarn add @fnet/auto-conda-env
```

## Usage

Below is a practical guide on how you can use `@fnet/auto-conda-env` to manage Conda environments in your Node.js application.

### Creating or Reusing a Conda Environment

The main functionality is exposed through a function that you call with your desired specifications for a Conda environment. Here is how you can use it to either create a new environment or reuse an existing one.

```javascript
import autoCondaEnv from '@fnet/auto-conda-env';

async function manageEnvironment() {
  const pythonVersion = "3.9";
  const packages = [
    {name: "numpy", version: "1.21.2"},
    {name: "pandas", version: "1.3.3"}
  ];

  try {
    const env = await autoCondaEnv({
      pythonVersion,
      packages,
      defaultChannel: "conda-forge",
      strictChannelMatch: false
    });

    // Use the environment's Python and Pip binaries
    console.log(`Python binary located at: ${env.pythonBin}`);
    console.log(`Pip binary located at: ${env.pipBin}`);

    // Run a Python script
    await env.runFile('path/to/script.py');
  } catch (error) {
    console.error("Error managing Conda environment:", error);
  }
}

manageEnvironment();
```

## Examples

### Running Inline Python Code

You can execute Python code directly using the environment:

```javascript
async function executePythonCode(env) {
  const code = `
print("Hello from Python!")
import numpy as np
print(np.__version__)
`;

  try {
    const output = await env.runCode(code);
    console.log("Python Code Output:", output);
  } catch (error) {
    console.error("Error executing Python code:", error);
  }
}

// Assume 'env' is an environment object obtained from autoCondaEnv
executePythonCode(env);
```

### Managing Environment Metadata and Cleanup

The library automatically handles metadata and environment cleanup tasks:

- **Metadata**: After creating or reusing an environment, metadata about the installed packages is stored, allowing for efficient reuse.
- **Cleanup**: Environments with incomplete installations or errors during creation are automatically removed.

## Acknowledgement

While no specific contributors or external libraries need special mention for using this library, it is built on top of the robust Conda package manager, which handles the actual environment and package management tasks internally.