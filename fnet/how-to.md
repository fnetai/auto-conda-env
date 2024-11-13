# @fnet/auto-conda-env Developer Guide

## Overview

The `@fnet/auto-conda-env` library simplifies the management of Conda environments by dynamically creating and reusing them based on Python version and package requirements. Developers can utilize this library to efficiently set up Python environments that match specific criteria without manually configuring each environment.

## Installation

You can install the `@fnet/auto-conda-env` library using npm or yarn:

```bash
npm install @fnet/auto-conda-env
```

or

```bash
yarn add @fnet/auto-conda-env
```

## Usage

The core functionality of the library is encapsulated in its primary method. Here's a step-by-step guide to using the library:

### Function: `autoCondaEnv`

This function manages Conda environments and ensures that they suit your specified Python version and package requirements. Depending on whether you pass an `envDir`, it handles the environments in a flexible or strict manner.

### Parameters:

- `args` (Object): Configuration object for the environment.
  - `pythonVersion` (string): The desired Python version (e.g., "3.8.5").
  - `packages` (Array): List of packages to install. Each package is an object with `package`, `version`, and `channel`.
  - `defaultChannel` (string, optional): Default package channel (e.g., "pypi").
  - `strictChannelMatch` (boolean, optional): Whether to strictly match channels.

### Returns:

- A Promise that resolves to an object containing:
  - `envDir`: The path to the environment.
  - `pythonBin`: Path to the Python executable in the environment.
  - `pipBin`: Path to the pip executable in the environment.
  - Utility functions to run scripts or code within the environment.

### Example

Here's a practical example demonstrating how to create and use a Conda environment:

```javascript
import autoCondaEnv from '@fnet/auto-conda-env';

async function setupEnvironment() {
  try {
    const env = await autoCondaEnv({
      pythonVersion: '3.9',
      packages: [
        { package: 'numpy', version: '^1.21.0' },
        { package: 'pandas', version: '1.3.0' }
      ],
      defaultChannel: 'conda-forge'
    });

    console.log('Environment Directory:', env.envDir);
    
    // Run a Python script
    await env.runFile('/path/to/your_script.py');
    
  } catch (error) {
    console.error('Error setting up environment:', error);
  }
}

setupEnvironment();
```

## Examples

Below are additional concise examples demonstrating key functionalities:

### Example 1: Using an existing environment

```javascript
const env = await autoCondaEnv({
  envDir: '/path/to/existing/env',
  pythonVersion: '3.x',
  packages: [],
});

console.log('Using existing environment at:', env.envDir);
```

### Example 2: Running Python code dynamically

```javascript
const env = await autoCondaEnv({
  pythonVersion: '3.8',
  packages: [{ package: 'requests', version: '*' }],
});

await env.runCode(`
import requests
response = requests.get('https://api.github.com')
print(response.json())
`);
```

## Acknowledgement

The `@fnet/auto-conda-env` library leverages `@fnet/shell-flow` to execute shell commands reliably, which plays a crucial role in facilitating the creation and management of Conda environments.